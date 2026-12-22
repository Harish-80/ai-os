"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  ShieldCheck,
  Plug,
  ScrollText,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  Mail,
  Calendar,
  GitBranch,
  Activity,
  Bot,
  User,
  Zap,
  RefreshCw,
} from "lucide-react";

const API_BASE = "http://127.0.0.1:8000";

type Tab = "assistant" | "approvals" | "integrations" | "audit";

interface Message {
  role: "user" | "assistant";
  text: string;
  time: string;
}

interface Approval {
  id: number;
  app: string;
  title: string;
  description: string;
  status: string;
  timestamp: string;
}

interface AuditLog {
  id: number;
  action: string;
  app: string;
  status: string;
  timestamp: string;
}

export default function AIOSPage() {
  const [activeTab, setActiveTab] = useState<Tab>("assistant");
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: "Vanakkam Harish! I'm AI OS — your personal agentic workspace. Ask me to draft an email, schedule a meeting, or inspect a GitHub workflow, and I'll handle it with Human-in-the-Loop approvals.",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const fetchData = async () => {
    try {
      const [hRes, aRes, lRes] = await Promise.all([
        fetch(`${API_BASE}/health`),
        fetch(`${API_BASE}/api/approvals`),
        fetch(`${API_BASE}/api/audit-logs`),
      ]);
      setBackendOnline(hRes.ok);
      if (aRes.ok) {
        const aData = await aRes.json();
        setApprovals(aData.approvals || []);
      }
      if (lRes.ok) {
        const lData = await lRes.json();
        setLogs(lData.logs || []);
      }
    } catch {
      setBackendOnline(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 6000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;

    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setMessages((prev) => [...prev, { role: "user", text, time: now }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply || "No response received.",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
      await fetchData();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Could not reach AI OS Backend at http://127.0.0.1:8000. Make sure uvicorn is running.",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleDecision = async (id: number, decision: "approve" | "reject") => {
    try {
      await fetch(`${API_BASE}/api/approvals/${id}/${decision}`, {
        method: "POST",
      });
      await fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const pendingCount = approvals.filter((a) => a.status === "Pending").length;

  const navItems: { id: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "assistant", label: "Assistant", icon: <Sparkles className="w-4 h-4" /> },
    {
      id: "approvals",
      label: "Approvals",
      icon: <ShieldCheck className="w-4 h-4" />,
      badge: pendingCount,
    },
    { id: "integrations", label: "Integrations", icon: <Plug className="w-4 h-4" /> },
    { id: "audit", label: "Audit Log", icon: <ScrollText className="w-4 h-4" /> },
  ];

  const getAppIcon = (app: string) => {
    const lower = app.toLowerCase();
    if (lower.includes("mail")) return <Mail className="w-4 h-4 text-rose-400" />;
    if (lower.includes("calendar")) return <Calendar className="w-4 h-4 text-amber-400" />;
    if (lower.includes("github")) return <GitBranch className="w-4 h-4 text-violet-400" />;
    return <Activity className="w-4 h-4 text-cyan-400" />;
  };

  return (
    <div className="min-h-screen bg-[#07090F] text-zinc-100 flex overflow-hidden relative font-sans">
      {/* Subtle Ambient Background Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="absolute top-1/3 -right-40 w-[500px] h-[500px] rounded-full bg-violet-600/10 blur-[120px]" />
        <div className="absolute -bottom-40 left-1/3 w-[450px] h-[450px] rounded-full bg-emerald-500/10 blur-[120px]" />
      </div>

      {/* Left Sidebar */}
      <aside className="relative z-10 w-64 shrink-0 border-r border-white/10 bg-zinc-950/70 backdrop-blur-xl flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center gap-3 px-2 py-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-white">AI OS</h1>
              <p className="text-[11px] text-zinc-400">Personal Command Center</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                    active
                      ? "bg-gradient-to-r from-cyan-500/20 to-violet-500/10 text-white border border-cyan-400/30 shadow-sm shadow-cyan-500/10"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={active ? "text-cyan-400" : ""}>{item.icon}</span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Backend Status Footer */}
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-400">Backend Engine</span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                backendOnline
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/30"
                  : "bg-rose-500/15 text-rose-300 border border-rose-400/30"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  backendOnline ? "bg-emerald-400 animate-pulse" : "bg-rose-400"
                }`}
              />
              {backendOnline ? "Online" : "Offline"}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 font-mono truncate">SQLite • ai_os.db</p>
        </div>
      </aside>

      {/* Center Workspace */}
      <main className="relative z-10 flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <header className="h-16 px-6 border-b border-white/10 bg-zinc-950/50 backdrop-blur-md flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-semibold capitalize text-white flex items-center gap-2">
              {activeTab === "assistant" && "AI OS Assistant"}
              {activeTab === "approvals" && "Human-in-the-Loop Approvals"}
              {activeTab === "integrations" && "Connected Integrations"}
              {activeTab === "audit" && "Security & Audit Log"}
            </h2>
            <p className="text-xs text-zinc-400">
              {activeTab === "assistant" && "Gemini 3.5 Flash Lite • Auto HITL Detection"}
              {activeTab === "approvals" && "Review and authorize agent actions before execution"}
              {activeTab === "integrations" && "Manage Gmail, Calendar & GitHub connections"}
              {activeTab === "audit" && "Persistent event history stored in SQLite"}
            </p>
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-300 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync
          </button>
        </header>

        {/* Tab Views */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === "assistant" && (
            <div className="max-w-3xl mx-auto flex flex-col h-full">
              {/* Quick Prompts */}
              <div className="flex flex-wrap gap-2 mb-5">
                {[
                  "Send an email to HR about Friday interview",
                  "Schedule a calendar meeting tomorrow 10 AM",
                  "Check open GitHub issues on ai-os repo",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className="text-xs px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/40 text-zinc-300 hover:text-cyan-200 transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-4 pb-6">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    {m.role === "assistant" && (
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-cyan-400/30 flex items-center justify-center shrink-0 mt-1">
                        <Bot className="w-4 h-4 text-cyan-300" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed border ${
                        m.role === "user"
                          ? "bg-gradient-to-br from-cyan-600/30 to-blue-600/20 border-cyan-400/30 text-white"
                          : "bg-white/[0.04] backdrop-blur-md border-white/10 text-zinc-200"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{m.text}</p>
                      <p className="text-[10px] text-zinc-500 mt-2 text-right">{m.time}</p>
                    </div>
                    {m.role === "user" && (
                      <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0 mt-1">
                        <User className="w-4 h-4 text-zinc-200" />
                      </div>
                    )}
                  </div>
                ))}

                {loading && (
                  <div className="flex gap-3 items-center text-zinc-400 text-xs">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-400/20 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-cyan-400 animate-pulse" />
                    </div>
                    <span>Thinking...</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </div>
          )}

          {activeTab === "approvals" && (
            <div className="max-w-4xl mx-auto space-y-4">
              {approvals.length === 0 ? (
                <div className="p-10 text-center rounded-2xl bg-white/[0.03] border border-white/10 text-zinc-400 text-sm">
                  No approvals yet. Ask the Assistant to send an email or schedule a meeting.
                </div>
              ) : (
                approvals.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10 hover:border-white/20 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                        {getAppIcon(item.app)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-medium text-zinc-400">{item.app}</span>
                          <span className="text-zinc-600">•</span>
                          <span className="text-xs text-zinc-500">{item.timestamp}</span>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${
                              item.status === "Pending"
                                ? "bg-amber-500/15 text-amber-300 border-amber-400/30"
                                : item.status === "Approved"
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                                : "bg-rose-500/15 text-rose-300 border-rose-400/30"
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <h3 className="font-semibold text-white mt-1">{item.title}</h3>
                        <p className="text-sm text-zinc-400 mt-1">{item.description}</p>
                      </div>
                    </div>

                    {item.status === "Pending" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleDecision(item.id, "approve")}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/30 text-xs font-medium transition"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve
                        </button>
                        <button
                          onClick={() => handleDecision(item.id, "reject")}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-400/30 text-xs font-medium transition"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "integrations" && (
            <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  name: "Gmail",
                  desc: "Read threads & propose email replies with HITL approval.",
                  status: "Planned (OAuth)",
                  icon: <Mail className="w-5 h-5 text-rose-400" />,
                },
                {
                  name: "Google Calendar",
                  desc: "Check free slots & draft meeting invites safely.",
                  status: "Planned (OAuth)",
                  icon: <Calendar className="w-5 h-5 text-amber-400" />,
                },
                {
                  name: "GitHub",
                  desc: "Fetch Harish-80 repos, open issues & PR summaries.",
                  status: "Next Module",
                  icon: <GitBranch className="w-5 h-5 text-violet-400" />,
                },
              ].map((intg) => (
                <div
                  key={intg.name}
                  className="p-5 rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10 hover:border-cyan-400/30 transition flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                      {intg.icon}
                    </div>
                    <h3 className="font-semibold text-white">{intg.name}</h3>
                    <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{intg.desc}</p>
                  </div>
                  <span className="inline-flex w-fit text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
                    {intg.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "audit" && (
            <div className="max-w-4xl mx-auto rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.04] text-zinc-400 text-xs uppercase tracking-wider border-b border-white/10">
                  <tr>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">App</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.03] transition">
                      <td className="px-5 py-3.5 text-zinc-200 font-medium">{log.action}</td>
                      <td className="px-5 py-3.5 text-zinc-400">{log.app}</td>
                      <td className="px-5 py-3.5">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/20">
                          {log.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right text-zinc-500 font-mono text-xs">
                        {log.timestamp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Chat Input Bar */}
        {activeTab === "assistant" && (
          <div className="p-4 border-t border-white/10 bg-zinc-950/60 backdrop-blur-xl">
            <div className="max-w-3xl mx-auto flex items-center gap-2 p-2 rounded-2xl bg-white/[0.05] border border-white/15 focus-within:border-cyan-400/50 transition">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                placeholder="Ask AI OS to draft an email, schedule a meeting, or check GitHub..."
                className="flex-1 bg-transparent px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none"
              />
              <button
                onClick={() => sendMessage()}
                disabled={loading}
                className="p-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-lg shadow-cyan-500/20 transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Right Live Activity Panel */}
      <aside className="hidden xl:flex relative z-10 w-80 shrink-0 border-l border-white/10 bg-zinc-950/60 backdrop-blur-xl flex-col p-5 space-y-6 overflow-y-auto">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center justify-between">
            <span>Pending Approvals</span>
            <span className="text-amber-300">{pendingCount}</span>
          </h3>
          <div className="space-y-2.5">
            {approvals.filter((a) => a.status === "Pending").slice(0, 3).length === 0 ? (
              <p className="text-xs text-zinc-500 p-3 rounded-xl bg-white/[0.02] border border-white/5">
                All caught up!
              </p>
            ) : (
              approvals
                .filter((a) => a.status === "Pending")
                .slice(0, 3)
                .map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-cyan-300">{item.app}</span>
                      <span className="text-zinc-500">{item.timestamp}</span>
                    </div>
                    <p className="text-xs text-zinc-200 line-clamp-2">{item.title}</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDecision(item.id, "approve")}
                        className="flex-1 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-medium hover:bg-emerald-500/30 transition"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleDecision(item.id, "reject")}
                        className="flex-1 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-[11px] font-medium hover:bg-rose-500/25 transition"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Recent Activity
          </h3>
          <div className="space-y-2">
            {logs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-xs"
              >
                <p className="text-zinc-200 font-medium truncate">{log.action}</p>
                <div className="flex justify-between text-[11px] text-zinc-500 mt-1">
                  <span>{log.app}</span>
                  <span>{log.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}