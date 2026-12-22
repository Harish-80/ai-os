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
      time: "Now",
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
    if (lower.includes("mail")) return <Mail className="w-4 h-4 text-pink-600" />;
    if (lower.includes("calendar")) return <Calendar className="w-4 h-4 text-fuchsia-600" />;
    if (lower.includes("github")) return <GitBranch className="w-4 h-4 text-purple-600" />;
    return <Activity className="w-4 h-4 text-pink-500" />;
  };

  return (
    <div className="min-h-screen bg-[#FDFBFF] text-slate-800 flex overflow-hidden relative font-sans">
      {/* Soft Pinkish-Purple Ambient Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 w-[480px] h-[480px] rounded-full bg-pink-200/45 blur-[110px]" />
        <div className="absolute top-1/3 -right-32 w-[480px] h-[480px] rounded-full bg-purple-200/45 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 w-[420px] h-[420px] rounded-full bg-fuchsia-200/35 blur-[110px]" />
      </div>

      {/* Left Sidebar */}
      <aside className="relative z-10 w-64 shrink-0 border-r border-purple-100 bg-white/75 backdrop-blur-xl flex flex-col justify-between p-4 shadow-sm shadow-purple-100/50">
        <div>
          <div className="flex items-center gap-3 px-2 py-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 via-fuchsia-500 to-purple-600 flex items-center justify-center shadow-lg shadow-pink-500/25">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight text-slate-900">AI OS</h1>
              <p className="text-[11px] text-purple-600/80 font-medium">Personal Command Center</p>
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
                      ? "bg-gradient-to-r from-pink-500/15 via-fuchsia-500/10 to-purple-500/15 text-purple-900 border border-pink-300/70 shadow-sm shadow-pink-100"
                      : "text-slate-600 hover:text-purple-800 hover:bg-purple-50/70 border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={active ? "text-pink-600" : "text-slate-400"}>{item.icon}</span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-pink-100 text-pink-700 border border-pink-200">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Backend Status Footer */}
        <div className="p-3.5 rounded-xl bg-white/80 border border-purple-100 shadow-sm space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Backend Engine</span>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                backendOnline
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-rose-50 text-rose-700 border border-rose-200"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  backendOnline ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                }`}
              />
              {backendOnline ? "Online" : "Offline"}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-mono truncate">SQLite • ai_os.db</p>
        </div>
      </aside>

      {/* Center Workspace */}
      <main className="relative z-10 flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <header className="h-16 px-6 border-b border-purple-100 bg-white/70 backdrop-blur-md flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {activeTab === "assistant" && "AI OS Assistant"}
              {activeTab === "approvals" && "Human-in-the-Loop Approvals"}
              {activeTab === "integrations" && "Connected Integrations"}
              {activeTab === "audit" && "Security & Audit Log"}
            </h2>
            <p className="text-xs text-slate-500">
              {activeTab === "assistant" && "Gemini 3.5 Flash Lite • Auto HITL Detection"}
              {activeTab === "approvals" && "Review and authorize agent actions before execution"}
              {activeTab === "integrations" && "Manage Gmail, Calendar & GitHub connections"}
              {activeTab === "audit" && "Persistent event history stored in SQLite"}
            </p>
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white hover:bg-pink-50 border border-purple-200 text-xs font-medium text-purple-700 shadow-sm transition"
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
                    className="text-xs font-medium px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-gradient-to-r hover:from-pink-50 hover:to-purple-50 border border-purple-200/80 hover:border-pink-300 text-purple-800 shadow-sm transition"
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
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-100 to-purple-100 border border-pink-200 flex items-center justify-center shrink-0 mt-1 shadow-sm">
                        <Bot className="w-4 h-4 text-purple-700" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                        m.role === "user"
                          ? "bg-gradient-to-br from-pink-500 via-fuchsia-500 to-purple-600 text-white shadow-pink-200"
                          : "bg-white/90 backdrop-blur-md border border-purple-100 text-slate-700"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{m.text}</p>
                      <p
                        className={`text-[10px] mt-2 text-right ${
                          m.role === "user" ? "text-pink-100" : "text-slate-400"
                        }`}
                      >
                        {m.time}
                      </p>
                    </div>
                    {m.role === "user" && (
                      <div className="w-8 h-8 rounded-xl bg-purple-100 border border-purple-200 flex items-center justify-center shrink-0 mt-1">
                        <User className="w-4 h-4 text-purple-700" />
                      </div>
                    )}
                  </div>
                ))}

                {loading && (
                  <div className="flex gap-3 items-center text-purple-600 text-xs font-medium">
                    <div className="w-8 h-8 rounded-xl bg-pink-50 border border-pink-200 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-pink-500 animate-pulse" />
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
                <div className="p-10 text-center rounded-2xl bg-white/80 border border-purple-100 text-slate-500 text-sm shadow-sm">
                  No approvals yet. Ask the Assistant to send an email or schedule a meeting.
                </div>
              ) : (
                approvals.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 rounded-2xl bg-white/85 backdrop-blur-md border border-purple-100 hover:border-pink-200 shadow-sm transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-50 to-purple-50 border border-purple-100 flex items-center justify-center shrink-0">
                        {getAppIcon(item.app)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-purple-700">{item.app}</span>
                          <span className="text-slate-300">•</span>
                          <span className="text-xs text-slate-400">{item.timestamp}</span>
                          <span
                            className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                              item.status === "Pending"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : item.status === "Approved"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <h3 className="font-semibold text-slate-900 mt-1">{item.title}</h3>
                        <p className="text-sm text-slate-600 mt-1">{item.description}</p>
                      </div>
                    </div>

                    {item.status === "Pending" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleDecision(item.id, "approve")}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve
                        </button>
                        <button
                          onClick={() => handleDecision(item.id, "reject")}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition"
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
                  icon: <Mail className="w-5 h-5 text-pink-600" />,
                },
                {
                  name: "Google Calendar",
                  desc: "Check free slots & draft meeting invites safely.",
                  status: "Planned (OAuth)",
                  icon: <Calendar className="w-5 h-5 text-fuchsia-600" />,
                },
                {
                  name: "GitHub",
                  desc: "Fetch Harish-80 repos, open issues & PR summaries.",
                  status: "Next Module",
                  icon: <GitBranch className="w-5 h-5 text-purple-600" />,
                },
              ].map((intg) => (
                <div
                  key={intg.name}
                  className="p-5 rounded-2xl bg-white/85 backdrop-blur-md border border-purple-100 hover:border-pink-300 shadow-sm transition flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-50 to-purple-50 border border-purple-100 flex items-center justify-center mb-4">
                      {intg.icon}
                    </div>
                    <h3 className="font-semibold text-slate-900">{intg.name}</h3>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{intg.desc}</p>
                  </div>
                  <span className="inline-flex w-fit text-[11px] font-medium px-2.5 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700">
                    {intg.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "audit" && (
            <div className="max-w-4xl mx-auto rounded-2xl bg-white/85 border border-purple-100 shadow-sm overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="bg-purple-50/70 text-purple-800 text-xs uppercase tracking-wider border-b border-purple-100">
                  <tr>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">App</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-50">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-pink-50/40 transition">
                      <td className="px-5 py-3.5 text-slate-800 font-medium">{log.action}</td>
                      <td className="px-5 py-3.5 text-slate-600">{log.app}</td>
                      <td className="px-5 py-3.5">
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-pink-50 text-pink-700 border border-pink-200">
                          {log.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-400 font-mono text-xs">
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
          <div className="p-4 border-t border-purple-100 bg-white/75 backdrop-blur-xl">
            <div className="max-w-3xl mx-auto flex items-center gap-2 p-2 rounded-2xl bg-white border border-purple-200 shadow-sm focus-within:border-pink-400 focus-within:ring-2 focus-within:ring-pink-100 transition">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                placeholder="Ask AI OS to draft an email, schedule a meeting, or check GitHub..."
                className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              <button
                onClick={() => sendMessage()}
                disabled={loading}
                className="p-2.5 rounded-xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white shadow-md shadow-pink-200 transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Right Live Activity Panel */}
      <aside className="hidden xl:flex relative z-10 w-80 shrink-0 border-l border-purple-100/80 bg-gradient-to-b from-white/90 via-purple-50/30 to-pink-50/30 backdrop-blur-xl flex-col p-5 space-y-6 overflow-y-auto">
        {/* Pending Approvals Card */}
        <div className="rounded-2xl bg-white border border-purple-100 shadow-sm shadow-purple-100/50 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-pink-500" />
              Pending Approvals
            </h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                pendingCount > 0
                  ? "bg-pink-500 text-white shadow-sm shadow-pink-200"
                  : "bg-emerald-50 text-emerald-600 border border-emerald-200"
              }`}
            >
              {pendingCount}
            </span>
          </div>

          <div className="space-y-2.5">
            {approvals.filter((a) => a.status === "Pending").slice(0, 3).length === 0 ? (
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 text-emerald-700">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <div>
                  <p className="text-xs font-semibold">All caught up!</p>
                  <p className="text-[11px] text-emerald-600/80">No actions waiting</p>
                </div>
              </div>
            ) : (
              approvals
                .filter((a) => a.status === "Pending")
                .slice(0, 3)
                .map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-purple-50/40 border border-purple-100 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-pink-600 flex items-center gap-1">
                        {getAppIcon(item.app)}
                        {item.app}
                      </span>
                      <span className="text-slate-400">{item.timestamp}</span>
                    </div>
                    <p className="text-xs font-medium text-slate-800 line-clamp-2">{item.title}</p>
                    <div className="flex gap-2 pt-0.5">
                      <button
                        onClick={() => handleDecision(item.id, "approve")}
                        className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-semibold transition"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleDecision(item.id, "reject")}
                        className="flex-1 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-semibold transition"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>

        {/* Recent Activity Timeline */}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-3 px-1">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-pink-500" />
              Recent Activity
            </h3>
            <button
              onClick={() => setActiveTab("audit")}
              className="text-[11px] font-semibold text-pink-600 hover:text-purple-700 transition"
            >
              View all
            </button>
          </div>

          <div className="relative pl-4 space-y-3 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-gradient-to-b before:from-pink-300 before:via-purple-200 before:to-transparent">
            {logs.slice(0, 5).map((log) => {
              const isApproved = log.action.toLowerCase().includes("approved");
              const isRejected = log.action.toLowerCase().includes("rejected");
              return (
                <div key={log.id} className="relative group">
                  <span
                    className={`absolute -left-4 top-3.5 w-2.5 h-2.5 rounded-full ring-4 ring-white ${
                      isApproved
                        ? "bg-emerald-400"
                        : isRejected
                        ? "bg-rose-400"
                        : "bg-pink-400"
                    }`}
                  />
                  <div className="p-3 rounded-xl bg-white/90 hover:bg-white border border-purple-100/90 hover:border-pink-200 shadow-sm shadow-purple-100/30 transition">
                    <p className="text-xs font-semibold text-slate-800 truncate">{log.action}</p>
                    <div className="flex items-center justify-between text-[11px] mt-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 font-medium">
                        {log.app}
                      </span>
                      <span className="text-slate-400 font-mono text-[10px]">{log.timestamp}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}