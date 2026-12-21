import os
from datetime import datetime
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from google import genai

load_dotenv()

app = FastAPI(title="AI OS Backend", version="0.3.0")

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

# In-memory store (next module-la PostgreSQL-ku move pannuvom)
approvals_db = [
    {
        "id": 1,
        "app": "Gmail",
        "title": "Send Follow-up Email",
        "description": "Draft reply to HR regarding interview schedule for Friday 10:00 AM.",
        "status": "Pending",
        "timestamp": datetime.now().strftime("%I:%M %p"),
    }
]

audit_logs_db = [
    {
        "id": 1,
        "action": "System Initialized",
        "app": "AI OS Core",
        "status": "Success",
        "timestamp": datetime.now().strftime("%I:%M %p"),
    }
]


class ChatRequest(BaseModel):
    message: str


@app.get("/")
def root():
    return {"message": "AI OS Backend is running!"}


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/api/chat")
def chat(req: ChatRequest):
    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=f"{SYSTEM_PROMPT}\n\nUser: {req.message}",
        )
        reply_text = response.text

        # Auto-create an Approval Card if an action is detected
        msg_lower = req.message.lower()
        created_approval = None
        if any(k in msg_lower for k in ["email", "mail", "gmail"]):
            created_approval = {
                "id": len(approvals_db) + 1,
                "app": "Gmail",
                "title": "Send / Draft Email",
                "description": req.message,
                "status": "Pending",
                "timestamp": datetime.now().strftime("%I:%M %p"),
            }
        elif any(k in msg_lower for k in ["meeting", "calendar", "schedule"]):
            created_approval = {
                "id": len(approvals_db) + 1,
                "app": "Calendar",
                "title": "Schedule Calendar Event",
                "description": req.message,
                "status": "Pending",
                "timestamp": datetime.now().strftime("%I:%M %p"),
            }
        elif any(k in msg_lower for k in ["github", "pr", "issue", "repo"]):
            created_approval = {
                "id": len(approvals_db) + 1,
                "app": "GitHub",
                "title": "GitHub Workflow Action",
                "description": req.message,
                "status": "Pending",
                "timestamp": datetime.now().strftime("%I:%M %p"),
            }

        if created_approval:
            approvals_db.insert(0, created_approval)
            audit_logs_db.insert(
                0,
                {
                    "id": len(audit_logs_db) + 1,
                    "action": f"Proposed: {created_approval['title']}",
                    "app": created_approval["app"],
                    "status": "Pending Approval",
                    "timestamp": datetime.now().strftime("%I:%M %p"),
                },
            )

        return {"reply": reply_text, "approval": created_approval}
    except Exception as e:
        return {"reply": f"AI Error: {str(e)}", "approval": None}


@app.get("/api/approvals")
def get_approvals():
    return {"approvals": approvals_db}


@app.post("/api/approvals/{approval_id}/{decision}")
def decide_approval(approval_id: int, decision: str):
    if decision not in ["approve", "reject"]:
        raise HTTPException(status_code=400, detail="Invalid decision")

    for item in approvals_db:
        if item["id"] == approval_id:
            item["status"] = "Approved" if decision == "approve" else "Rejected"
            audit_logs_db.insert(
                0,
                {
                    "id": len(audit_logs_db) + 1,
                    "action": f"{item['status']}: {item['title']}",
                    "app": item["app"],
                    "status": item["status"],
                    "timestamp": datetime.now().strftime("%I:%M %p"),
                },
            )
            return {"approval": item}

    raise HTTPException(status_code=404, detail="Approval not found")


@app.get("/api/audit-logs")
def get_audit_logs():
    return {"logs": audit_logs_db}