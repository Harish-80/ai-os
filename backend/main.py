import os
import re
from datetime import datetime
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from google import genai

from database import SessionLocal, Approval, AuditLog, ChatMessage, init_db
from github_service import fetch_github_repos, fetch_repo_issues, create_github_issue

load_dotenv()
init_db()

app = FastAPI(title="AI OS Backend", version="0.6.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

SYSTEM_PROMPT = (
    "You are AI OS, Harish's intelligent personal operating system assistant. "
    "Be concise, helpful, and structured. Avoid excessive markdown asterisks. "
    "You help manage Gmail, Google Calendar, and GitHub workflows. "
    "Remember the conversation history provided below when answering. "
    "If live GitHub data is provided below, use it to answer Harish accurately. "
    "If the user asks to send an email, schedule a meeting, or create/modify something on GitHub, "
    "clearly outline the proposed action and tell Harish he can reply 'yes' or 'no' "
    "in chat, or click Approve/Reject in the Pending Approvals panel."
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def seed_initial_data():
    db = SessionLocal()
    if db.query(Approval).count() == 0:
        db.add(
            Approval(
                app="Gmail",
                title="Send Follow-up Email",
                description="Draft reply to HR regarding interview schedule for Friday 10:00 AM.",
                status="Pending",
                timestamp=datetime.now().strftime("%I:%M %p"),
            )
        )
    if db.query(AuditLog).count() == 0:
        db.add(
            AuditLog(
                action="Database Initialized (SQLite)",
                app="AI OS Core",
                status="Success",
                timestamp=datetime.now().strftime("%I:%M %p"),
            )
        )
    db.commit()
    db.close()


seed_initial_data()


class ChatRequest(BaseModel):
    message: str


class GitHubIssueProposal(BaseModel):
    repo_name: str
    title: str
    body: str = ""


def has_keyword(text: str, keywords: list[str]) -> bool:
    return any(re.search(rf"\b{re.escape(k)}\b", text) for k in keywords)


def detect_hitl_action(user_msg: str):
    lower = user_msg.lower()
    if has_keyword(lower, ["send email", "send an email", "draft email", "draft an email", "mail to", "email to"]):
        return ("Gmail", "Send / Draft Email", user_msg)
    if has_keyword(lower, ["schedule", "book a meeting", "set up a meeting", "calendar invite", "calendar meeting"]):
        return ("Calendar", "Schedule Calendar Event", user_msg)
    if has_keyword(lower, ["create issue", "open issue", "create pr", "open pr", "merge pr", "delete repo", "push to github"]):
        return ("GitHub", "GitHub Workflow Action", user_msg)
    return None


def _execute_github_issue_if_applicable(approval: Approval, db: Session, timestamp: str):
    if approval.app == "GitHub" and approval.title.startswith("Create Issue on "):
        rest = approval.title.replace("Create Issue on ", "", 1)
        if ": " in rest:
            repo_name, issue_title = rest.split(": ", 1)
            result = create_github_issue(
                repo_name.strip(),
                issue_title.strip(),
                approval.description or "",
            )
            log_action = (
                f"Executed GitHub Issue #{result['number']} on {repo_name.strip()}"
                if result.get("ok")
                else f"GitHub Issue failed: {result.get('error')}"
            )
            db.add(
                AuditLog(
                    action=log_action,
                    app="GitHub",
                    status="Executed" if result.get("ok") else "Failed",
                    timestamp=timestamp,
                )
            )
            db.commit()


@app.get("/")
def root():
    return {"message": "AI OS Backend v0.6.0 (SQLite + Memory + Live GitHub)"}


@app.get("/health")
def health_check():
    return {"status": "ok", "version": "0.6.0"}


@app.get("/api/github/repos")
def get_github_repos():
    return fetch_github_repos(limit=12)


@app.get("/api/github/issues/{repo_name}")
def get_github_issues(repo_name: str):
    return fetch_repo_issues(repo_name=repo_name)


@app.post("/api/github/issues/propose")
def propose_github_issue(req: GitHubIssueProposal, db: Session = Depends(get_db)):
    now_str = datetime.now().strftime("%I:%M %p")
    approval = Approval(
        app="GitHub",
        title=f"Create Issue on {req.repo_name}: {req.title}",
        description=req.body or f"Create open issue '{req.title}' in Harish-80/{req.repo_name}",
        status="Pending",
        timestamp=now_str,
    )
    db.add(approval)
    db.commit()
    db.refresh(approval)

    db.add(
        AuditLog(
            action=f"Proposed GitHub Issue: {req.repo_name} — {req.title}",
            app="GitHub",
            status="Pending",
            timestamp=now_str,
        )
    )
    db.commit()
    return {"ok": True, "approval_id": approval.id}


@app.get("/api/chat/history")
def get_chat_history(db: Session = Depends(get_db)):
    rows = db.query(ChatMessage).order_by(ChatMessage.id.asc()).all()
    return {
        "messages": [
            {"id": m.id, "role": m.role, "text": m.text, "time": m.time}
            for m in rows
        ]
    }


@app.delete("/api/chat/history")
def clear_chat_history(db: Session = Depends(get_db)):
    db.query(ChatMessage).delete()
    db.commit()
    return {"status": "cleared"}


@app.delete("/api/chat/from/{msg_id}")
def delete_chat_from(msg_id: int, db: Session = Depends(get_db)):
    db.query(ChatMessage).filter(ChatMessage.id >= msg_id).delete()
    db.commit()
    return {"status": "truncated", "from_id": msg_id}


@app.post("/api/chat")
def chat(req: ChatRequest, db: Session = Depends(get_db)):
    user_msg = req.message.strip()
    if not user_msg:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    now_str = datetime.now().strftime("%I:%M %p")
    db.add(ChatMessage(role="user", text=user_msg, time=now_str))
    db.commit()

    normalized = user_msg.lower().strip(" .!?")
    yes_words = {"yes", "y", "approve", "approved", "confirm", "ok", "okay", "proceed"}
    no_words = {"no", "n", "reject", "rejected", "cancel", "deny", "stop"}

    latest_pending = (
        db.query(Approval)
        .filter(Approval.status == "Pending")
        .order_by(Approval.id.desc())
        .first()
    )

    if latest_pending and normalized in yes_words:
        latest_pending.status = "Approved"
        db.add(
            AuditLog(
                action=f"Approved: {latest_pending.title}",
                app=latest_pending.app,
                status="Approved",
                timestamp=now_str,
            )
        )
        db.commit()
        _execute_github_issue_if_applicable(latest_pending, db, now_str)
        reply_text = (
            f"Approved! '{latest_pending.title}' ({latest_pending.app}) has been confirmed "
            f"and recorded in your Audit Log."
        )
        db.add(ChatMessage(role="assistant", text=reply_text, time=now_str))
        db.commit()
        db.refresh(latest_pending)
        return {"reply": reply_text, "approval": latest_pending}

    if latest_pending and normalized in no_words:
        latest_pending.status = "Rejected"
        db.add(
            AuditLog(
                action=f"Rejected: {latest_pending.title}",
                app=latest_pending.app,
                status="Rejected",
                timestamp=now_str,
            )
        )
        reply_text = (
            f"Rejected! '{latest_pending.title}' ({latest_pending.app}) was cancelled "
            f"and logged in your Audit Log."
        )
        db.add(ChatMessage(role="assistant", text=reply_text, time=now_str))
        db.commit()
        db.refresh(latest_pending)
        return {"reply": reply_text, "approval": latest_pending}

    github_context = ""
    if has_keyword(user_msg.lower(), ["github", "repo", "repos", "repositories", "issues"]):
        gh = fetch_github_repos(limit=8)
        if gh.get("connected") and gh.get("repos"):
            repo_lines = "\n".join(
                f"- {r['name']} ({r['language']}, {r['stars']} stars, {r['open_issues']} open issues): {r['description']}"
                for r in gh["repos"]
            )
            github_context = f"\n\nLive GitHub Repositories for {gh['username']}:\n{repo_lines}"

    recent_msgs = (
        db.query(ChatMessage).order_by(ChatMessage.id.desc()).limit(10).all()
    )
    recent_msgs.reverse()

    history_text = "\n".join(
        f"{'Harish' if m.role == 'user' else 'AI OS'}: {m.text}"
        for m in recent_msgs
    )

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=f"{SYSTEM_PROMPT}{github_context}\n\nConversation History:\n{history_text}\n\nAI OS:",
        )
        reply_text = response.text or "No response generated."

        hitl = detect_hitl_action(user_msg)
        approval_dict = None
        if hitl:
            app_name, title, desc = hitl
            created_approval = Approval(
                app=app_name,
                title=title,
                description=desc,
                status="Pending",
                timestamp=now_str,
            )
            db.add(created_approval)
            db.add(
                AuditLog(
                    action=f"Proposed: {title}",
                    app=app_name,
                    status="Pending Approval",
                    timestamp=now_str,
                )
            )
            db.commit()
            db.refresh(created_approval)
            approval_dict = {
                "id": created_approval.id,
                "app": created_approval.app,
                "title": created_approval.title,
                "description": created_approval.description,
                "status": created_approval.status,
                "timestamp": created_approval.timestamp,
            }

        reply_time = datetime.now().strftime("%I:%M %p")
        db.add(ChatMessage(role="assistant", text=reply_text, time=reply_time))
        db.commit()

        return {"reply": reply_text, "approval": approval_dict}
    except Exception as e:
        return {"reply": f"AI Error: {str(e)}", "approval": None}


@app.get("/api/approvals")
def get_approvals(db: Session = Depends(get_db)):
    items = db.query(Approval).order_by(Approval.id.desc()).all()
    return {"approvals": items}


@app.post("/api/approvals/{approval_id}/{decision}")
def decide_approval(approval_id: int, decision: str, db: Session = Depends(get_db)):
    if decision not in ["approve", "reject"]:
        raise HTTPException(status_code=400, detail="Invalid decision")

    item = db.query(Approval).filter(Approval.id == approval_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Approval not found")

    now_str = datetime.now().strftime("%I:%M %p")
    item.status = "Approved" if decision == "approve" else "Rejected"
    db.add(
        AuditLog(
            action=f"{item.status}: {item.title}",
            app=item.app,
            status=item.status,
            timestamp=now_str,
        )
    )
    db.commit()

    if decision == "approve":
        _execute_github_issue_if_applicable(item, db, now_str)

    db.refresh(item)
    return {"approval": item}


@app.get("/api/audit-logs")
def get_audit_logs(db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.id.desc()).all()
    return {"logs": logs}