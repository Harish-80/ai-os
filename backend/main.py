from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="AI OS Backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
    user_msg = req.message.lower()

    if "mail" in user_msg or "gmail" in user_msg:
        reply = "Gmail intent detected! Once OAuth is connected, I'll fetch or draft emails for you."
    elif "calendar" in user_msg or "meeting" in user_msg:
        reply = "Calendar intent detected! I'll check your schedule or create an event after approval."
    elif "github" in user_msg or "pr" in user_msg:
        reply = "GitHub intent detected! I'll inspect your repositories or summarize pull requests."
    else:
        reply = f"Backend received: '{req.message}'. Next we'll plug in an LLM (Gemini/Groq) + MCP tools here!"

    return {"reply": reply}