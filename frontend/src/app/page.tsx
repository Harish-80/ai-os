"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  MessageSquare,
  ShieldCheck,
  Plug,
  Activity,
  Mail,
  Calendar,
  GitBranch,
  Send,
  CheckCircle2,
  XCircle,
} from "lucide-react";

type Tab = "Assistant" | "Approvals" | "Integrations" | "Audit Log";

interface Message {
  id: number;
  role: "user" | "assistant";
  content: string;
}

interface ApprovalItem {
  id: number;
  app: string;
  title: string;
  description: string;
  status: "Pending" | "Approved" | "Rejected";
  timestamp: string;
}

interface AuditLogItem {
  id: number;
  action: string;
  app: string;
  status: string;
  timestamp: string;
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>("Assistant");
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "offline">("checking");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: "assistant",
      content:
        "Vanakkam Harish! I'm your AI OS assistant. Once connected, I can manage your Gmail, Google Calendar, and GitHub workflows from right here.",
    },
  ]);

  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const fetchDashboardData = async () => {
    try {
      const [appRes, logRes] = await Promise.all([
        fetch("http://127.0.0.1:8000/api/approvals"),
        fetch("http://127.0.0.1:8000/api/audit-logs"),
      ]);
      const appData = await appRes.json();
      const logData = await logRes.json();
      setApprovals(appData.approvals || []);
      setAuditLogs(logData.logs || []);
    } catch {
      // Backend offline
    }
  };

  useEffect(() => {
    fetch("http://127.0.0.1:8000/health")
      .then((res) => (res.ok ? setBackendStatus("online") : setBackendStatus("offline")))
      .catch(() => setBackendStatus("offline"));

    fetchDashboardData();
  }, []);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const text = input;
    const userMsg: Message = { id: Date.now(), role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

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
      if (data.approval) {
        fetchDashboardData();
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: "Error: Could not reach FastAPI backend.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (id: number, decision: "approve" | "reject") => {
    try {
      await fetch(`http://127.0.0.1:8000/api/approvals/${id}/${decision}`, {
        method: "POST",
      });
      fetchDashboardData();
    } catch {
      // ignore
    }
  };

  const pendingCount = approvals.filter((a) => a.status === "Pending").length;

  return (
    <div className="flex h-screen bg-[#0a0a0c] text-zinc-100 font-sans">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-800/80 bg-[#0d0d10] flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center gap-3 px-2 py-3 mb-6">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-semibold text-sm tracking-wide text-white">AI OS</h1>
              <p className="text-[11px] text-zinc-400">Personal Operating System</p>
            </div>
          </div>

          <nav className="space-y-1">
            {(
              [
                { name: "Assistant", icon: MessageSquare },
                { name: "Approvals", icon: ShieldCheck, badge: pendingCount },
                { name: "Integrations", icon: Plug },
                { name: "Audit Log", icon: Activity },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.name;
              return (
                <button
                  key={item.name}
                  onClick={() => setActiveTab(item.name)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition ${
                    isActive
                      ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                      : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    {item.name}
                  </span>
                  {"badge" in item && item.badge > 0 && (
                    <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-500/20 text-amber-400">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-8 px-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-3">
              MVP Apps
            </p>
            <div className="space-y-2.5 text-sm text-zinc-400">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-blue-400" /> Gmail
                </span>
                <span className="text-xs text-zinc-500">Soon</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-purple-400" /> Calendar
                </span>
                <span className="text-xs text-zinc-500">Soon</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2.5">
                  <GitBranch className="w-4 h-4 text-zinc-200" /> GitHub
                </span>
                <span className="text-xs text-zinc-500">Soon</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-3 py-2.5 rounded-lg bg-zinc-900/80 border border-zinc-800 flex items-center justify-between text-xs">
          <span className="text-zinc-400">FastAPI Backend</span>
          <span className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                backendStatus === "online"
                  ? "bg-emerald-400"
                  : backendStatus === "offline"
                  ? "bg-red-400"
                  : "bg-amber-400"
              }`}
            />
            <span
              className={
                backendStatus === "online"
                  ? "text-emerald-400"
                  : backendStatus === "offline"
                  ? "text-red-400"
                  : "text-amber-400"
              }
            >
              {backendStatus}
            </span>
          </span>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        <header className="h-14 border-b border-zinc-800/80 px-6 flex items-center justify-between">
          <h2 className="text-sm font-medium text-zinc-200">{activeTab}</h2>
          <span className="text-xs text-zinc-500">v0.3.0 • Dark Obsidian Workspace</span>
        </header>

        {/* TAB 1: ASSISTANT */}
        {activeTab === "Assistant" && (
          <>
            <div className="flex-1 overflow-y-auto p-6 space-y-5 max-w-4xl w-full mx-auto">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-2xl px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-cyan-500 text-zinc-950 font-medium"
                        : "bg-zinc-900 border border-zinc-800 text-zinc-200"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="px-4 py-3 rounded-2xl text-sm bg-zinc-900 border border-zinc-800 text-zinc-400">
                    Thinking...
                  </div>
                </div>
              )}

              {/* Latest Pending Approval Card inline */}
              {approvals
                .filter((a) => a.status === "Pending")
                .slice(0, 1)
                .map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                        <ShieldCheck className="w-4 h-4" /> Approval Required • {item.app}
                      </span>
                      <span className="text-zinc-500">Status: {item.status}</span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      <p className="text-xs text-zinc-400 mt-0.5">{item.description}</p>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => handleDecision(item.id, "approve")}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => handleDecision(item.id, "reject")}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
            </div>

            <div className="p-4 border-t border-zinc-800/80">
              <div className="max-w-4xl mx-auto flex gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  placeholder="Ask AI OS to check emails, schedule a meeting, or summarize GitHub PRs..."
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-cyan-500/60"
                />
                <button
                  onClick={handleSend}
                  disabled={loading}
                  className="px-4 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-zinc-950 transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}

        {/* TAB 2: APPROVALS */}
        {activeTab === "Approvals" && (
          <div className="flex-1 overflow-y-auto p-6 max-w-4xl w-full mx-auto space-y-4">
            <h3 className="text-base font-semibold text-white">Human-in-the-Loop Approvals</h3>
            {approvals.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-cyan-400 font-medium">{item.app}</span>
                    <span className="text-zinc-600">•</span>
                    <span className="text-zinc-500">{item.timestamp}</span>
                  </div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-zinc-400">{item.description}</p>
                </div>

                {item.status === "Pending" ? (
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => handleDecision(item.id, "approve")}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleDecision(item.id, "reject")}
                      className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium"
                    >
                      Reject
                    </button>
                  </div>
                ) : (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      item.status === "Approved"
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-red-500/15 text-red-400"
                    }`}
                  >
                    {item.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: INTEGRATIONS */}
        {activeTab === "Integrations" && (
          <div className="flex-1 overflow-y-auto p-6 max-w-4xl w-full mx-auto space-y-4">
            <h3 className="text-base font-semibold text-white">Connected Apps (MCP & OAuth 2.0)</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { name: "Gmail", desc: "Read, summarize, and draft emails with HITL approval.", icon: Mail, color: "text-blue-400" },
                { name: "Google Calendar", desc: "Check availability and schedule meetings.", icon: Calendar, color: "text-purple-400" },
                { name: "GitHub", desc: "Inspect repositories, issues, and pull requests.", icon: Github, color: "text-zinc-200" },
              ].map((app) => {
                const Icon = app.icon;
                return (
                  <div key={app.name} className="p-5 rounded-xl bg-zinc-900 border border-zinc-800 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <Icon className={`w-6 h-6 ${app.color}`} />
                      <h4 className="text-sm font-semibold text-white">{app.name}</h4>
                      <p className="text-xs text-zinc-400">{app.desc}</p>
                    </div>
                    <button
                      disabled
                      className="w-full py-2 rounded-lg bg-zinc-800 text-zinc-400 text-xs font-medium cursor-not-allowed"
                    >
                      OAuth Setup (Module 7)
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: AUDIT LOG */}
        {activeTab === "Audit Log" && (
          <div className="flex-1 overflow-y-auto p-6 max-w-4xl w-full mx-auto space-y-4">
            <h3 className="text-base font-semibold text-white">Activity & Audit Log</h3>
            <div className="rounded-xl bg-zinc-900 border border-zinc-800 divide-y divide-zinc-800">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-4 flex items-center justify-between text-xs">
                  <div>
                    <p className="text-sm text-zinc-200 font-medium">{log.action}</p>
                    <p className="text-zinc-500 mt-0.5">{log.app} • {log.timestamp}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-zinc-800 text-zinc-300">
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}