import os
from datetime import datetime
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from google import genai

from database import SessionLocal, Approval, AuditLog, init_db

load_dotenv()
init_db()

app = FastAPI(title="AI OS Backend", version="0.4.0")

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
    "If the user asks to send an email, schedule a meeting, or modify a repo, "
    "clearly outline the proposed action for Human-in-the-Loop approval."
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Seed initial data if DB is empty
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


@app.get("/")
def root():
    return {"message": "AI OS Backend v0.4.0 (SQLite DB Connected)"}


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/api/chat")
def chat(req: ChatRequest, db: Session = Depends(get_db)):
    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=f"{SYSTEM_PROMPT}\n\nUser: {req.message}",
        )
        reply_text = response.text

        msg_lower = req.message.lower()
        created_approval = None
        now_str = datetime.now().strftime("%I:%M %p")

        if any(k in msg_lower for k in ["email", "mail", "gmail"]):
            created_approval = Approval(
                app="Gmail",
                title="Send / Draft Email",
                description=req.message,
                status="Pending",
                timestamp=now_str,
            )
        elif any(k in msg_lower for k in ["meeting", "calendar", "schedule"]):
            created_approval = Approval(
                app="Calendar",
                title="Schedule Calendar Event",
                description=req.message,
                status="Pending",
                timestamp=now_str,
            )
        elif any(k in msg_lower for k in ["github", "pr", "issue", "repo"]):
            created_approval = Approval(
                app="GitHub",
                title="GitHub Workflow Action",
                description=req.message,
                status="Pending",
                timestamp=now_str,
            )

        approval_dict = None
        if created_approval:
            db.add(created_approval)
            db.add(
                AuditLog(
                    action=f"Proposed: {created_approval.title}",
                    app=created_approval.app,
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

    item.status = "Approved" if decision == "approve" else "Rejected"
    db.add(
        AuditLog(
            action=f"{item.status}: {item.title}",
            app=item.app,
            status=item.status,
            timestamp=datetime.now().strftime("%I:%M %p"),
        )
    )
    db.commit()
    db.refresh(item)
    return {"approval": item}


@app.get("/api/audit-logs")
def get_audit_logs(db: Session = Depends(get_db)):
    logs = db.query(AuditLog).order_by(AuditLog.id.desc()).all()
    return {"logs": logs}