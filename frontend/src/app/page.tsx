"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  XCircle,
  Send,
  Mail,
  Calendar,
  GitBranch,
  ShieldCheck,
  Activity,
  Plug,
  MessageSquare,
} from "lucide-react";

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
};

export default function Home() {
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "offline">("checking");
  const [activeTab, setActiveTab] = useState("chat");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: "assistant",
      content:
        "Vanakkam Harish! I'm your AI OS assistant. Once connected, I can manage your Gmail, Google Calendar, and GitHub workflows from right here.",
    },
  ]);

  const [pendingApproval, setPendingApproval] = useState({
    id: "act_001",
    app: "Gmail",
    action: "Send Follow-up Email",
    detail: "Draft reply to HR regarding interview schedule for Friday 10:00 AM.",
    status: "pending" as "pending" | "approved" | "rejected",
  });

  useEffect(() => {
    fetch("http://127.0.0.1:8000/health")
      .then((res) => (res.ok ? setBackendStatus("online") : setBackendStatus("offline")))
      .catch(() => setBackendStatus("offline"));
  }, []);

  const handleSend = async () => {
    if (!input.trim()) return;
    const text = input;
    const userMsg: Message = { id: Date.now(), role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    try {
      const res = await fetch("http://127.0.0.1:8000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, role: "assistant", content: data.reply },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: "Error: Could not reach FastAPI backend.",
        },
      ]);
    }
  };

  return (
    <div className="flex h-screen bg-[#09090b] text-zinc-100 font-sans">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-800 bg-[#0d0d12] flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center gap-2.5 px-2 mb-8">
            <div className="h-8 w-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
              <Bot className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <h1 className="font-semibold text-sm tracking-wide">AI OS</h1>
              <p className="text-[11px] text-zinc-400">Personal Operating System</p>
            </div>
          </div>

          <nav className="space-y-1">
            {[
              { id: "chat", label: "Assistant", icon: MessageSquare },
              { id: "approvals", label: "Approvals", icon: ShieldCheck },
              { id: "integrations", label: "Integrations", icon: Plug },
              { id: "audit", label: "Audit Log", icon: Activity },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition ${
                    activeTab === item.id
                      ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                      : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-100"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Connected Apps Preview */}
          <div className="mt-8 px-2">
            <p className="text-[11px] uppercase tracking-wider text-zinc-500 mb-3">MVP Apps</p>
            <div className="space-y-2.5 text-xs text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-blue-400" /> Gmail
                </span>
                <span className="text-zinc-500">Soon</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-purple-400" /> Calendar
                </span>
                <span className="text-zinc-500">Soon</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <GitBranch className="w-3.5 h-3.5 text-zinc-300" /> GitHub
                </span>
                <span className="text-zinc-500">Soon</span>
              </div>
            </div>
          </div>
        </div>

        {/* Backend Health Indicator */}
        <div className="p-3 rounded-lg bg-zinc-900/80 border border-zinc-800 flex items-center justify-between text-xs">
          <span className="text-zinc-400">FastAPI Backend</span>
          <span
            className={`flex items-center gap-1.5 font-medium ${
              backendStatus === "online"
                ? "text-emerald-400"
                : backendStatus === "offline"
                ? "text-rose-400"
                : "text-amber-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                backendStatus === "online"
                  ? "bg-emerald-400"
                  : backendStatus === "offline"
                  ? "bg-rose-400"
                  : "bg-amber-400"
              }`}
            />
            {backendStatus}
          </span>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {/* Top Bar */}
        <header className="h-14 border-b border-zinc-800 px-6 flex items-center justify-between">
          <h2 className="text-sm font-medium capitalize">{activeTab}</h2>
          <span className="text-xs text-zinc-500">v0.1.0 • Dark Obsidian Workspace</span>
        </header>

        {/* Chat View */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 max-w-4xl w-full mx-auto">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-cyan-600 text-white"
                    : "bg-zinc-900 border border-zinc-800 text-zinc-200"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}

          {/* Sample HITL Approval Card */}
          <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-medium text-amber-300">
                  Approval Required • {pendingApproval.app}
                </span>
              </div>
              <span className="text-[11px] text-zinc-500 capitalize">
                Status: {pendingApproval.status}
              </span>
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-100">{pendingApproval.action}</p>
              <p className="text-xs text-zinc-400 mt-0.5">{pendingApproval.detail}</p>
            </div>
            {pendingApproval.status === "pending" && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => setPendingApproval((p) => ({ ...p, status: "approved" }))}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium transition"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  onClick={() => setPendingApproval((p) => ({ ...p, status: "rejected" }))}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-rose-600/80 text-xs font-medium transition"
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Input Box */}
        <div className="p-4 border-t border-zinc-800 bg-[#0d0d12]">
          <div className="max-w-4xl mx-auto flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Ask AI OS to check emails, schedule a meeting, or summarize GitHub PRs..."
              className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-cyan-500"
            />
            <button
              onClick={handleSend}
              className="px-4 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 transition flex items-center gap-2 text-sm font-medium"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}