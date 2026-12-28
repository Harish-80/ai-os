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
  Trash2,
  Settings,
  Sun,
  Moon,
  Monitor,
  RotateCcw,
  Star,
  ExternalLink,
} from "lucide-react";

const API_BASE = "http://127.0.0.1:8000";

type Tab = "assistant" | "approvals" | "integrations" | "audit" | "settings";
type ThemeMode = "light" | "dark" | "system";

interface Message {
  id?: number;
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

interface GitHubRepo {
  id: number;
  name: string;
  description: string;
  language: string;
  stars: number;
  open_issues: number;
  url: string;
  updated_at: string;
}

interface GitHubIssue {
  number: number;
  title: string;
  state: string;
  url: string;
  created_at: string;
}

const DEFAULT_WELCOME: Message = {
  role: "assistant",
  text: "Welcome back, Harish! I'm AI OS — your personal agentic workspace. Ask me to draft an email, schedule a meeting, or inspect a GitHub workflow, and I'll handle it with Human-in-the-Loop approvals.",
  time: "Now",
};

export default function AIOSPage() {
  const [activeTab, setActiveTab] = useState<Tab>("assistant");
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Settings State (hydration-safe initial state, persisted in localStorage)
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");
  const [systemDark, setSystemDark] = useState<boolean>(false);
  const [prefsLoaded, setPrefsLoaded] = useState<boolean>(false);
  const [showRightPanel, setShowRightPanel] = useState<boolean>(true);
  const [showQuickPrompts, setShowQuickPrompts] = useState<boolean>(true);
  const [syncInterval, setSyncInterval] = useState<number>(6000);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string>("");

  // Live GitHub Repos & Issues (Harish-80)
  const [githubRepos, setGithubRepos] = useState<GitHubRepo[]>([]);
  const [githubConnected, setGithubConnected] = useState<boolean>(false);
  const [githubLoading, setGithubLoading] = useState<boolean>(false);
  const [selectedRepo, setSelectedRepo] = useState<string | null>(null);
  const [repoIssues, setRepoIssues] = useState<GitHubIssue[]>([]);
  const [issuesLoading, setIssuesLoading] = useState<boolean>(false);
  const [issuesError, setIssuesError] = useState<string | null>(null);

  // HITL GitHub Issue Proposal State
  const [newIssueTitle, setNewIssueTitle] = useState<string>("");
  const [newIssueBody, setNewIssueBody] = useState<string>("");
  const [proposingIssue, setProposingIssue] = useState<boolean>(false);

  const [messages, setMessages] = useState<Message[]>([DEFAULT_WELCOME]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const isDark = themeMode === "dark" || (themeMode === "system" && systemDark);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("aios_theme") as ThemeMode | null;
      if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
        setThemeMode(savedTheme);
      }
      const savedPanel = localStorage.getItem("aios_right_panel");
      if (savedPanel !== null) setShowRightPanel(savedPanel === "true");

      const savedPrompts = localStorage.getItem("aios_quick_prompts");
      if (savedPrompts !== null) setShowQuickPrompts(savedPrompts === "true");

      const savedSync = localStorage.getItem("aios_sync_interval");
      if (savedSync !== null) setSyncInterval(Number(savedSync));
    } finally {
      setPrefsLoaded(true);
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mediaQuery.matches);
    const handleChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!prefsLoaded) return;
    try {
      localStorage.setItem("aios_theme", themeMode);
      localStorage.setItem("aios_right_panel", String(showRightPanel));
      localStorage.setItem("aios_quick_prompts", String(showQuickPrompts));
      localStorage.setItem("aios_sync_interval", String(syncInterval));
    } catch {
      // Ignore storage errors
    }
  }, [prefsLoaded, themeMode, showRightPanel, showQuickPrompts, syncInterval]);

  const showNotice = (msg: string) => {
    setSettingsSavedMsg(msg);
    setTimeout(() => setSettingsSavedMsg(""), 2500);
  };

  const resetPreferences = () => {
    setThemeMode("dark");
    setShowRightPanel(true);
    setShowQuickPrompts(true);
    setSyncInterval(6000);
    showNotice("Preferences reset to defaults.");
  };

  const fetchGitHubRepos = async () => {
    setGithubLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/github/repos`);
      if (res.ok) {
        const data = await res.json();
        setGithubConnected(Boolean(data.connected));
        setGithubRepos(data.repos || []);
      } else {
        setGithubConnected(false);
      }
    } catch {
      setGithubConnected(false);
    } finally {
      setGithubLoading(false);
    }
  };

  const inspectRepoIssues = async (repoName: string) => {
    setSelectedRepo(repoName);
    setRepoIssues([]);
    setIssuesError(null);
    setIssuesLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/github/issues/${encodeURIComponent(repoName)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.error) {
        setIssuesError(data.error);
      } else {
        setRepoIssues(data.issues || []);
      }
    } catch {
      setIssuesError("Could not load issues. Please check if the backend server is running.");
    } finally {
      setIssuesLoading(false);
    }
  };

  const proposeGitHubIssue = async () => {
    if (!selectedRepo || !newIssueTitle.trim()) return;
    setProposingIssue(true);
    try {
      const res = await fetch(`${API_BASE}/api/github/issues/propose`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo_name: selectedRepo,
          title: newIssueTitle.trim(),
          body:
            newIssueBody.trim() ||
            `Proposed via AI OS Integrations panel for ${selectedRepo}`,
        }),
      });
      if (res.ok) {
        setNewIssueTitle("");
        setNewIssueBody("");
        await fetchData();
        setActiveTab("approvals");
      }
    } finally {
      setProposingIssue(false);
    }
  };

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

  const loadChatHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/chat/history`);
      if (res.ok) {
        const data = await res.json();
        if (data.messages && data.messages.length > 0) {
          setMessages(data.messages);
        }
      }
    } catch {
      // Backend offline
    }
  };

  useEffect(() => {
    loadChatHistory();
    fetchGitHubRepos();
  }, []);

  useEffect(() => {
    fetchData();
    if (syncInterval <= 0) return;
    const interval = setInterval(fetchData, syncInterval);
    return () => clearInterval(interval);
  }, [syncInterval]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const clearChat = async () => {
    try {
      await fetch(`${API_BASE}/api/chat/history`, { method: "DELETE" });
      setMessages([DEFAULT_WELCOME]);
      showNotice("Chat history cleared.");
    } catch (e) {
      console.error(e);
    }
  };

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
      if (res.ok) {
        await Promise.all([loadChatHistory(), fetchData()]);
      } else {
        await fetchData();
      }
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
    { id: "settings", label: "Settings", icon: <Settings className="w-4 h-4" /> },
  ];

  const getAppIcon = (app: string) => {
    const lower = app.toLowerCase();
    if (lower.includes("mail")) return <Mail className="w-4 h-4 text-pink-500" />;
    if (lower.includes("calendar")) return <Calendar className="w-4 h-4 text-fuchsia-500" />;
    if (lower.includes("github")) return <GitBranch className="w-4 h-4 text-purple-500" />;
    return <Activity className="w-4 h-4 text-pink-500" />;
  };

  return (
    <div
      className={`min-h-screen flex overflow-hidden relative font-sans transition-colors duration-300 ${
        isDark ? "bg-[#0B0A10] text-slate-100" : "bg-[#FDFBFF] text-slate-800"
      }`}
    >
      {/* Ambient Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className={`absolute -top-32 -left-32 w-[480px] h-[480px] rounded-full blur-[110px] ${
            isDark ? "bg-pink-600/15" : "bg-pink-200/45"
          }`}
        />
        <div
          className={`absolute top-1/3 -right-32 w-[480px] h-[480px] rounded-full blur-[120px] ${
            isDark ? "bg-purple-600/15" : "bg-purple-200/45"
          }`}
        />
        <div
          className={`absolute -bottom-32 left-1/3 w-[420px] h-[420px] rounded-full blur-[110px] ${
            isDark ? "bg-fuchsia-600/10" : "bg-fuchsia-200/35"
          }`}
        />
      </div>

      {/* Left Sidebar */}
      <aside
        className={`relative z-10 w-64 shrink-0 border-r backdrop-blur-xl flex flex-col justify-between p-4 transition-colors ${
          isDark
            ? "border-white/10 bg-[#12101A]/85 shadow-none"
            : "border-purple-100 bg-white/75 shadow-sm shadow-purple-100/50"
        }`}
      >
        <div>
          <div className="flex items-center gap-3 px-2 py-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 via-fuchsia-500 to-purple-600 flex items-center justify-center shadow-lg shadow-pink-500/25">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className={`font-bold text-base tracking-tight ${isDark ? "text-white" : "text-slate-900"}`}>
                AI OS
              </h1>
              <p className={`text-[11px] font-medium ${isDark ? "text-pink-300/80" : "text-purple-600/80"}`}>
                Personal Command Center
              </p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id === "integrations") fetchGitHubRepos();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                    active
                      ? isDark
                        ? "bg-gradient-to-r from-pink-500/20 via-fuchsia-500/15 to-purple-500/20 text-white border border-pink-500/40"
                        : "bg-gradient-to-r from-pink-500/15 via-fuchsia-500/10 to-purple-500/15 text-purple-900 border border-pink-300/70 shadow-sm shadow-pink-100"
                      : isDark
                      ? "text-slate-400 hover:text-white hover:bg-white/5 border border-transparent"
                      : "text-slate-600 hover:text-purple-800 hover:bg-purple-50/70 border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className={active ? "text-pink-500" : isDark ? "text-slate-500" : "text-slate-400"}>
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${
                        isDark
                          ? "bg-pink-500/20 text-pink-300 border-pink-500/30"
                          : "bg-pink-100 text-pink-700 border-pink-200"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer: Quick Theme Toggle + Backend Status */}
        <div className="space-y-2.5">
          <div
            className={`flex items-center justify-between p-1 rounded-xl border ${
              isDark ? "bg-[#181524] border-white/10" : "bg-purple-50/60 border-purple-100"
            }`}
          >
            {(
              [
                { id: "light", icon: <Sun className="w-3.5 h-3.5" />, label: "Light" },
                { id: "dark", icon: <Moon className="w-3.5 h-3.5" />, label: "Dark" },
                { id: "system", icon: <Monitor className="w-3.5 h-3.5" />, label: "Auto" },
              ] as { id: ThemeMode; icon: React.ReactNode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setThemeMode(opt.id)}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                  themeMode === opt.id
                    ? isDark
                      ? "bg-pink-500/25 text-pink-200 border border-pink-500/40"
                      : "bg-white text-purple-800 shadow-sm border border-purple-100"
                    : isDark
                    ? "text-slate-400 hover:text-slate-200"
                    : "text-slate-500 hover:text-purple-700"
                }`}
              >
                {opt.icon}
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className={`p-3.5 rounded-xl border shadow-sm space-y-1.5 ${
              isDark ? "bg-[#161422] border-white/10" : "bg-white/80 border-purple-100"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-xs font-medium ${isDark ? "text-slate-300" : "text-slate-600"}`}>
                Backend Engine
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  backendOnline
                    ? isDark
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : isDark
                    ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                    : "bg-rose-50 text-rose-700 border-rose-200"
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
            <p className={`text-[11px] font-mono truncate ${isDark ? "text-slate-500" : "text-slate-400"}`}>
              SQLite • ai_os.db
            </p>
          </div>
        </div>
      </aside>

      {/* Center Workspace */}
      <main className="relative z-10 flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <header
          className={`h-16 px-6 border-b backdrop-blur-md flex items-center justify-between shrink-0 ${
            isDark ? "border-white/10 bg-[#12101A]/75" : "border-purple-100 bg-white/70"
          }`}
        >
          <div>
            <h2 className={`text-base font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
              {activeTab === "assistant" && "AI OS Assistant"}
              {activeTab === "approvals" && "Human-in-the-Loop Approvals"}
              {activeTab === "integrations" && "Connected Integrations"}
              {activeTab === "audit" && "Security & Audit Log"}
              {activeTab === "settings" && "Workspace Settings"}
            </h2>
            <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              {activeTab === "assistant" && "Gemini 3.5 Flash Lite • Memory & Auto HITL"}
              {activeTab === "approvals" && "Review and authorize agent actions before execution"}
              {activeTab === "integrations" && "Manage Gmail, Calendar & live Harish-80 GitHub repos"}
              {activeTab === "audit" && "Persistent event history stored in SQLite"}
              {activeTab === "settings" && "Customize appearance, layout, sync engine & data"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeTab === "assistant" && (
              <button
                onClick={clearChat}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium shadow-sm transition ${
                  isDark
                    ? "bg-[#1A1726] hover:bg-rose-500/15 border-white/10 text-rose-300"
                    : "bg-white hover:bg-rose-50 border-purple-200 hover:border-rose-200 text-rose-600"
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
            <button
              onClick={() => {
                fetchData();
                if (activeTab === "integrations") fetchGitHubRepos();
              }}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs font-medium shadow-sm transition ${
                isDark
                  ? "bg-[#1A1726] hover:bg-pink-500/15 border-white/10 text-pink-200"
                  : "bg-white hover:bg-pink-50 border-purple-200 text-purple-700"
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync
            </button>
          </div>
        </header>

        {/* Tab Views */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === "assistant" && (
            <div className="max-w-3xl mx-auto flex flex-col h-full">
              {showQuickPrompts && (
                <div className="flex flex-wrap gap-2 mb-5">
                  {[
                    "Send an email to HR about Friday interview",
                    "Schedule a calendar meeting tomorrow 10 AM",
                    "Show my GitHub repositories",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => sendMessage(prompt)}
                      className={`text-xs font-medium px-3.5 py-1.5 rounded-full border shadow-sm transition ${
                        isDark
                          ? "bg-[#181524] hover:bg-pink-500/15 border-white/10 hover:border-pink-500/40 text-slate-200"
                          : "bg-white/90 hover:bg-gradient-to-r hover:from-pink-50 hover:to-purple-50 border-purple-200/80 hover:border-pink-300 text-purple-800"
                      }`}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {/* Messages */}
              <div className="flex-1 space-y-4 pb-6">
                {messages.map((m, idx) => {
                  const isUser = m.role === "user";
                  return (
                    <div
                      key={m.id ? `db-${m.id}` : `temp-${idx}`}
                      className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      {!isUser && (
                        <div
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-1 shadow-sm ${
                            isDark
                              ? "bg-pink-500/15 border-pink-500/30"
                              : "bg-gradient-to-br from-pink-100 to-purple-100 border-pink-200"
                          }`}
                        >
                          <Bot className={`w-4 h-4 ${isDark ? "text-pink-300" : "text-purple-700"}`} />
                        </div>
                      )}

                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                          isUser
                            ? "bg-gradient-to-br from-pink-500 via-fuchsia-500 to-purple-600 text-white shadow-pink-500/20"
                            : isDark
                            ? "bg-[#161422]/95 border border-white/10 text-slate-200"
                            : "bg-white/90 backdrop-blur-md border border-purple-100 text-slate-700"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{m.text}</p>
                        <p
                          className={`text-[10px] mt-2 text-right ${
                            isUser
                              ? "text-pink-100"
                              : isDark
                              ? "text-slate-500"
                              : "text-slate-400"
                          }`}
                        >
                          {m.time}
                        </p>
                      </div>

                      {isUser && (
                        <div
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-1 ${
                            isDark
                              ? "bg-purple-500/20 border-purple-500/30"
                              : "bg-purple-100 border-purple-200"
                          }`}
                        >
                          <User className={`w-4 h-4 ${isDark ? "text-purple-300" : "text-purple-700"}`} />
                        </div>
                      )}
                    </div>
                  );
                })}

                {loading && (
                  <div
                    className={`flex gap-3 items-center text-xs font-medium ${
                      isDark ? "text-pink-300" : "text-purple-600"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
                        isDark ? "bg-pink-500/15 border-pink-500/30" : "bg-pink-50 border-pink-200"
                      }`}
                    >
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
                <div
                  className={`p-10 text-center rounded-2xl border text-sm shadow-sm ${
                    isDark
                      ? "bg-[#161422] border-white/10 text-slate-400"
                      : "bg-white/80 border-purple-100 text-slate-500"
                  }`}
                >
                  No approvals yet. Ask the Assistant to send an email or schedule a meeting.
                </div>
              ) : (
                approvals.map((item) => (
                  <div
                    key={item.id}
                    className={`p-5 rounded-2xl backdrop-blur-md border shadow-sm transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isDark
                        ? "bg-[#161422]/90 border-white/10 hover:border-pink-500/40"
                        : "bg-white/85 border-purple-100 hover:border-pink-200"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                          isDark
                            ? "bg-white/5 border-white/10"
                            : "bg-gradient-to-br from-pink-50 to-purple-50 border-purple-100"
                        }`}
                      >
                        {getAppIcon(item.app)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-xs font-semibold ${
                              isDark ? "text-pink-300" : "text-purple-700"
                            }`}
                          >
                            {item.app}
                          </span>
                          <span className={isDark ? "text-slate-600" : "text-slate-300"}>•</span>
                          <span className="text-xs text-slate-400">{item.timestamp}</span>
                          <span
                            className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                              item.status === "Pending"
                                ? isDark
                                  ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                                : item.status === "Approved"
                                ? isDark
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : isDark
                                ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <h3 className={`font-semibold mt-1 ${isDark ? "text-white" : "text-slate-900"}`}>
                          {item.title}
                        </h3>
                        <p className={`text-sm mt-1 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {item.status === "Pending" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleDecision(item.id, "approve")}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold transition"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Approve
                        </button>
                        <button
                          onClick={() => handleDecision(item.id, "reject")}
                          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                            isDark
                              ? "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30"
                              : "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                          }`}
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
            <div className="max-w-5xl mx-auto space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    name: "Gmail",
                    desc: "Read threads & propose email replies with HITL approval.",
                    status: "Planned (OAuth)",
                    icon: <Mail className="w-5 h-5 text-pink-500" />,
                  },
                  {
                    name: "Google Calendar",
                    desc: "Check free slots & draft meeting invites safely.",
                    status: "Planned (OAuth)",
                    icon: <Calendar className="w-5 h-5 text-fuchsia-500" />,
                  },
                  {
                    name: "GitHub (Harish-80)",
                    desc: "Live public repos, stars & open issue counts via httpx.",
                    status: githubConnected ? "Connected" : "Offline",
                    icon: <GitBranch className="w-5 h-5 text-purple-500" />,
                  },
                ].map((intg) => (
                  <div
                    key={intg.name}
                    className={`p-5 rounded-2xl backdrop-blur-md border shadow-sm transition flex flex-col justify-between gap-4 ${
                      isDark
                        ? "bg-[#161422]/90 border-white/10 hover:border-pink-500/40"
                        : "bg-white/85 border-purple-100 hover:border-pink-300"
                    }`}
                  >
                    <div>
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-4 ${
                          isDark
                            ? "bg-white/5 border-white/10"
                            : "bg-gradient-to-br from-pink-50 to-purple-50 border-purple-100"
                        }`}
                      >
                        {intg.icon}
                      </div>
                      <h3 className={`font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                        {intg.name}
                      </h3>
                      <p
                        className={`text-xs mt-1.5 leading-relaxed ${
                          isDark ? "text-slate-400" : "text-slate-600"
                        }`}
                      >
                        {intg.desc}
                      </p>
                    </div>
                    <span
                      className={`inline-flex w-fit text-[11px] font-medium px-2.5 py-1 rounded-full border ${
                        intg.status === "Connected"
                          ? isDark
                            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                            : "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : isDark
                          ? "bg-purple-500/15 border-purple-500/30 text-purple-300"
                          : "bg-purple-50 border-purple-200 text-purple-700"
                      }`}
                    >
                      {intg.status}
                    </span>
                  </div>
                ))}
              </div>

              {/* Live GitHub Repositories Section */}
              <div
                className={`p-5 rounded-2xl border shadow-sm space-y-4 ${
                  isDark ? "bg-[#161422]/90 border-white/10" : "bg-white/85 border-purple-100"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                      Harish-80 Repositories ({githubRepos.length})
                    </h3>
                    <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Click a repository card to view its live open issues below
                    </p>
                  </div>
                  <button
                    onClick={fetchGitHubRepos}
                    disabled={githubLoading}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition disabled:opacity-50 ${
                      isDark
                        ? "bg-[#1E1B2E] hover:bg-pink-500/15 border-white/10 text-pink-200"
                        : "bg-purple-50 hover:bg-pink-50 border-purple-200 text-purple-700"
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${githubLoading ? "animate-spin" : ""}`} />
                    {githubLoading ? "Loading..." : "Refresh Repos"}
                  </button>
                </div>

                {githubRepos.length === 0 ? (
                  <p className={`text-xs py-4 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    {githubLoading
                      ? "Fetching repositories from GitHub..."
                      : "No repositories loaded yet. Make sure backend is online and click Refresh Repos."}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {githubRepos.map((repo) => {
                      const isSelected = selectedRepo === repo.name;
                      return (
                        <div
                          key={repo.id}
                          onClick={() => inspectRepoIssues(repo.name)}
                          className={`p-4 rounded-xl border transition flex flex-col justify-between gap-3 cursor-pointer ${
                            isSelected
                              ? isDark
                                ? "bg-pink-500/10 border-pink-500/60"
                                : "bg-pink-50/60 border-pink-400"
                              : isDark
                              ? "bg-[#12101A]/90 border-white/10 hover:border-pink-500/40"
                              : "bg-white border-purple-100 hover:border-pink-300"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-sm font-semibold truncate ${
                                  isDark ? "text-white" : "text-slate-900"
                                }`}
                              >
                                {repo.name}
                              </span>
                              <a
                                href={repo.url}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                title="Open on GitHub"
                                className="text-pink-500 hover:text-purple-400 shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                            <p
                              className={`text-xs mt-1 line-clamp-2 ${
                                isDark ? "text-slate-400" : "text-slate-600"
                              }`}
                            >
                              {repo.description}
                            </p>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="flex items-center gap-3">
                              <span>{repo.language}</span>
                              <span className="inline-flex items-center gap-1">
                                <Star className="w-3 h-3 text-amber-400" />
                                {repo.stars}
                              </span>
                              <span className={repo.open_issues > 0 ? "text-pink-400 font-medium" : ""}>
                                {repo.open_issues} issues
                              </span>
                            </span>
                            <span className="font-mono">{repo.updated_at}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Open Issues Inspection Panel */}
              {selectedRepo && (
                <div
                  className={`p-5 rounded-2xl border shadow-sm space-y-4 ${
                    isDark ? "bg-[#161422]/90 border-pink-500/30" : "bg-white/90 border-pink-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                        Open Issues — {selectedRepo}
                      </h3>
                      <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                        Pull requests are automatically filtered out by the backend
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => inspectRepoIssues(selectedRepo)}
                        disabled={issuesLoading}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition disabled:opacity-50 ${
                          isDark
                            ? "bg-[#1E1B2E] hover:bg-pink-500/15 border-white/10 text-pink-200"
                            : "bg-purple-50 hover:bg-pink-50 border-purple-200 text-purple-700"
                        }`}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${issuesLoading ? "animate-spin" : ""}`} />
                        Refresh
                      </button>
                      <button
                        onClick={() => {
                          setSelectedRepo(null);
                          setRepoIssues([]);
                          setIssuesError(null);
                          setNewIssueTitle("");
                          setNewIssueBody("");
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition ${
                          isDark
                            ? "bg-white/5 hover:bg-white/10 border-white/10 text-slate-300"
                            : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600"
                        }`}
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  {/* Propose New Issue (HITL) */}
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={newIssueTitle}
                        onChange={(e) => setNewIssueTitle(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && proposeGitHubIssue()}
                        placeholder={`New issue title for ${selectedRepo}...`}
                        className={`flex-1 px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                          isDark
                            ? "bg-[#12101A] border-white/10 text-slate-100 placeholder-slate-500"
                            : "bg-white border-purple-200 text-slate-800 placeholder-slate-400"
                        }`}
                      />
                      <button
                        onClick={proposeGitHubIssue}
                        disabled={!newIssueTitle.trim() || proposingIssue}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white text-xs font-semibold transition disabled:opacity-50 shrink-0"
                      >
                        {proposingIssue ? "Sending..." : "Propose Issue (HITL)"}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={newIssueBody}
                      onChange={(e) => setNewIssueBody(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && proposeGitHubIssue()}
                      placeholder="Optional description..."
                      className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                        isDark
                          ? "bg-[#12101A] border-white/10 text-slate-100 placeholder-slate-500"
                          : "bg-white border-purple-200 text-slate-800 placeholder-slate-400"
                      }`}
                    />
                  </div>

                  {issuesLoading ? (
                    <p className={`text-xs py-3 ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Loading open issues for {selectedRepo}...
                    </p>
                  ) : issuesError ? (
                    <p className="text-xs py-3 text-rose-400">{issuesError}</p>
                  ) : repoIssues.length === 0 ? (
                    <div
                      className={`p-4 rounded-xl border text-xs ${
                        isDark
                          ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                          : "bg-emerald-50 border-emerald-200 text-emerald-700"
                      }`}
                    >
                      No open issues in {selectedRepo}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {repoIssues.map((issue) => (
                        <a
                          key={issue.number}
                          href={issue.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`p-3.5 rounded-xl border transition flex items-center justify-between gap-3 ${
                            isDark
                              ? "bg-[#12101A]/90 border-white/10 hover:border-pink-500/40"
                              : "bg-white border-purple-100 hover:border-pink-300"
                          }`}
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-semibold truncate ${
                                isDark ? "text-slate-100" : "text-slate-900"
                              }`}
                            >
                              #{issue.number} — {issue.title}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-1 font-mono">
                              Opened {issue.created_at} • {issue.state}
                            </p>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "audit" && (
            <div
              className={`max-w-4xl mx-auto rounded-2xl border shadow-sm overflow-hidden ${
                isDark ? "bg-[#161422]/90 border-white/10" : "bg-white/85 border-purple-100"
              }`}
            >
              <table className="w-full text-left text-sm">
                <thead
                  className={`text-xs uppercase tracking-wider border-b ${
                    isDark
                      ? "bg-white/5 text-pink-200 border-white/10"
                      : "bg-purple-50/70 text-purple-800 border-purple-100"
                  }`}
                >
                  <tr>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">App</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? "divide-white/5" : "divide-purple-50"}`}>
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                      className={isDark ? "hover:bg-white/5 transition" : "hover:bg-pink-50/40 transition"}
                    >
                      <td
                        className={`px-5 py-3.5 font-medium ${
                          isDark ? "text-slate-200" : "text-slate-800"
                        }`}
                      >
                        {log.action}
                      </td>
                      <td className={`px-5 py-3.5 ${isDark ? "text-slate-400" : "text-slate-600"}`}>
                        {log.app}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                            isDark
                              ? "bg-pink-500/15 text-pink-300 border-pink-500/30"
                              : "bg-pink-50 text-pink-700 border-pink-200"
                          }`}
                        >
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

          {activeTab === "settings" && (
            <div className="max-w-3xl mx-auto space-y-5">
              {settingsSavedMsg && (
                <div
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                    isDark
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                      : "bg-emerald-50 border-emerald-200 text-emerald-700"
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {settingsSavedMsg}
                </div>
              )}

              {/* Appearance Card */}
              <div
                className={`p-5 rounded-2xl border shadow-sm space-y-5 ${
                  isDark ? "bg-[#161422]/90 border-white/10" : "bg-white/85 border-purple-100"
                }`}
              >
                <h3
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isDark ? "text-pink-300" : "text-purple-800"
                  }`}
                >
                  Appearance & Layout
                </h3>

                {/* Theme Selector */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                      Theme
                    </p>
                    <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Switch between Blush Light, Matte Dark, or match your system.
                    </p>
                  </div>
                  <div
                    className={`inline-flex p-1 rounded-xl border ${
                      isDark ? "bg-[#0F0D17] border-white/10" : "bg-purple-50/70 border-purple-100"
                    }`}
                  >
                    {(
                      [
                        { id: "light", label: "Light", icon: <Sun className="w-3.5 h-3.5" /> },
                        { id: "dark", label: "Dark", icon: <Moon className="w-3.5 h-3.5" /> },
                        { id: "system", label: "System", icon: <Monitor className="w-3.5 h-3.5" /> },
                      ] as { id: ThemeMode; label: string; icon: React.ReactNode }[]
                    ).map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setThemeMode(t.id);
                          showNotice(`Theme switched to ${t.label}.`);
                        }}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          themeMode === t.id
                            ? "bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-sm"
                            : isDark
                            ? "text-slate-400 hover:text-white"
                            : "text-slate-600 hover:text-purple-800"
                        }`}
                      >
                        {t.icon}
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right Panel Toggle */}
                <div
                  className={`pt-4 border-t flex items-center justify-between gap-4 ${
                    isDark ? "border-white/10" : "border-purple-100"
                  }`}
                >
                  <div>
                    <p className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                      Live Activity Panel
                    </p>
                    <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Show pending approvals and timeline sidebar on desktop screens.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowRightPanel((v) => !v)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                      showRightPanel
                        ? "bg-gradient-to-r from-pink-500 to-purple-600"
                        : isDark
                        ? "bg-white/15"
                        : "bg-slate-200"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        showRightPanel ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {/* Quick Prompts Toggle */}
                <div
                  className={`pt-4 border-t flex items-center justify-between gap-4 ${
                    isDark ? "border-white/10" : "border-purple-100"
                  }`}
                >
                  <div>
                    <p className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                      Quick Prompt Chips
                    </p>
                    <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Display one-click starter actions above the chat conversation.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowQuickPrompts((v) => !v)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                      showQuickPrompts
                        ? "bg-gradient-to-r from-pink-500 to-purple-600"
                        : isDark
                        ? "bg-white/15"
                        : "bg-slate-200"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        showQuickPrompts ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Engine & Sync Card */}
              <div
                className={`p-5 rounded-2xl border shadow-sm space-y-5 ${
                  isDark ? "bg-[#161422]/90 border-white/10" : "bg-white/85 border-purple-100"
                }`}
              >
                <h3
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isDark ? "text-pink-300" : "text-purple-800"
                  }`}
                >
                  Engine & Synchronization
                </h3>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                      Auto-Sync Interval
                    </p>
                    <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      How often the dashboard polls FastAPI for approvals and logs.
                    </p>
                  </div>
                  <select
                    value={syncInterval}
                    onChange={(e) => {
                      setSyncInterval(Number(e.target.value));
                      showNotice("Sync interval updated.");
                    }}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none ${
                      isDark
                        ? "bg-[#0F0D17] border-white/15 text-slate-100"
                        : "bg-white border-purple-200 text-slate-800"
                    }`}
                  >
                    <option value={3000}>Every 3 seconds</option>
                    <option value={6000}>Every 6 seconds (Default)</option>
                    <option value={15000}>Every 15 seconds</option>
                    <option value={0}>Manual sync only</option>
                  </select>
                </div>

                <div
                  className={`pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isDark ? "border-white/10" : "border-purple-100"
                  }`}
                >
                  <div>
                    <p className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                      Backend Endpoint
                    </p>
                    <p className="text-xs font-mono text-slate-400 mt-0.5">{API_BASE}</p>
                  </div>
                  <button
                    onClick={async () => {
                      await fetchData();
                      showNotice(backendOnline ? "Backend connection healthy." : "Checked backend status.");
                    }}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                      isDark
                        ? "bg-[#1E1B2E] hover:bg-pink-500/15 border-white/10 text-pink-200"
                        : "bg-purple-50 hover:bg-pink-50 border-purple-200 text-purple-700"
                    }`}
                  >
                    Test Connection
                  </button>
                </div>
              </div>

              {/* Workspace Data & Reset Card */}
              <div
                className={`p-5 rounded-2xl border shadow-sm space-y-4 ${
                  isDark ? "bg-[#161422]/90 border-white/10" : "bg-white/85 border-purple-100"
                }`}
              >
                <h3
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isDark ? "text-rose-300" : "text-rose-600"
                  }`}
                >
                  Workspace Maintenance
                </h3>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                      Clear SQLite Chat History
                    </p>
                    <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Removes saved chat messages without touching your Audit Log.
                    </p>
                  </div>
                  <button
                    onClick={clearChat}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                      isDark
                        ? "bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/30 text-rose-300"
                        : "bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700"
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear Chat
                  </button>
                </div>

                <div
                  className={`pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isDark ? "border-white/10" : "border-purple-100"
                  }`}
                >
                  <div>
                    <p className={`text-sm font-semibold ${isDark ? "text-white" : "text-slate-900"}`}>
                      Reset UI Preferences
                    </p>
                    <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                      Restore default theme, layout toggles, and 6s sync timer.
                    </p>
                  </div>
                  <button
                    onClick={resetPreferences}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                      isDark
                        ? "bg-[#1E1B2E] hover:bg-white/10 border-white/10 text-slate-200"
                        : "bg-white hover:bg-purple-50 border-purple-200 text-slate-700"
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Defaults
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Chat Input Bar */}
        {activeTab === "assistant" && (
          <div
            className={`p-4 border-t backdrop-blur-xl ${
              isDark ? "border-white/10 bg-[#12101A]/80" : "border-purple-100 bg-white/75"
            }`}
          >
            <div
              className={`max-w-3xl mx-auto flex items-center gap-2 p-2 rounded-2xl border shadow-sm focus-within:border-pink-400 transition ${
                isDark
                  ? "bg-[#181524] border-white/10 focus-within:ring-2 focus-within:ring-pink-500/20"
                  : "bg-white border-purple-200 focus-within:ring-2 focus-within:ring-pink-100"
              }`}
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                placeholder="Ask AI OS to draft an email, schedule a meeting, or check GitHub..."
                className={`flex-1 bg-transparent px-3 py-2 text-sm focus:outline-none ${
                  isDark ? "text-slate-100 placeholder-slate-500" : "text-slate-800 placeholder-slate-400"
                }`}
              />
              <button
                onClick={() => sendMessage()}
                disabled={loading}
                className="p-2.5 rounded-xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white shadow-md shadow-pink-500/25 transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Right Live Activity Panel */}
      {showRightPanel && (
        <aside
          className={`hidden xl:flex relative z-10 w-80 shrink-0 border-l backdrop-blur-xl flex-col p-5 space-y-6 overflow-y-auto transition-colors ${
            isDark
              ? "border-white/10 bg-[#12101A]/85"
              : "border-purple-100/80 bg-gradient-to-b from-white/90 via-purple-50/30 to-pink-50/30"
          }`}
        >
          {/* Pending Approvals Card */}
          <div
            className={`rounded-2xl border p-4 shadow-sm ${
              isDark
                ? "bg-[#161422] border-white/10"
                : "bg-white border-purple-100 shadow-purple-100/50"
            }`}
          >
            <div className="flex items-center justify-between mb-3">
              <h3
                className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isDark ? "text-pink-200" : "text-purple-900"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-pink-500" />
                Pending Approvals
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  pendingCount > 0
                    ? "bg-pink-500 text-white shadow-sm shadow-pink-500/30"
                    : isDark
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "bg-emerald-50 text-emerald-600 border border-emerald-200"
                }`}
              >
                {pendingCount}
              </span>
            </div>

            <div className="space-y-2.5">
              {approvals.filter((a) => a.status === "Pending").slice(0, 3).length === 0 ? (
                <div
                  className={`flex items-center gap-2.5 p-3 rounded-xl border ${
                    isDark
                      ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                      : "bg-emerald-50/50 border-emerald-100 text-emerald-700"
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold">All caught up!</p>
                    <p className={`text-[11px] ${isDark ? "text-emerald-300/70" : "text-emerald-600/80"}`}>
                      No actions waiting
                    </p>
                  </div>
                </div>
              ) : (
                approvals
                  .filter((a) => a.status === "Pending")
                  .slice(0, 3)
                  .map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border space-y-2 ${
                        isDark ? "bg-white/5 border-white/10" : "bg-purple-50/40 border-purple-100"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-pink-500 flex items-center gap-1">
                          {getAppIcon(item.app)}
                          {item.app}
                        </span>
                        <span className="text-slate-400">{item.timestamp}</span>
                      </div>
                      <p
                        className={`text-xs font-medium line-clamp-2 ${
                          isDark ? "text-slate-200" : "text-slate-800"
                        }`}
                      >
                        {item.title}
                      </p>
                      <div className="flex gap-2 pt-0.5">
                        <button
                          onClick={() => handleDecision(item.id, "approve")}
                          className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-semibold transition"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleDecision(item.id, "reject")}
                          className={`flex-1 py-1.5 rounded-lg border text-[11px] font-semibold transition ${
                            isDark
                              ? "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30"
                              : "bg-white hover:bg-rose-50 text-rose-600 border-rose-200"
                          }`}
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
              <h3
                className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isDark ? "text-pink-200" : "text-purple-900"
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-pink-500" />
                Recent Activity
              </h3>
              <button
                onClick={() => setActiveTab("audit")}
                className="text-[11px] font-semibold text-pink-500 hover:text-purple-400 transition"
              >
                View all
              </button>
            </div>

            <div
              className={`relative pl-4 space-y-3 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-gradient-to-b ${
                isDark
                  ? "before:from-pink-500/60 before:via-purple-500/40 before:to-transparent"
                  : "before:from-pink-300 before:via-purple-200 before:to-transparent"
              }`}
            >
              {logs.slice(0, 5).map((log) => {
                const isApproved = log.action.toLowerCase().includes("approved");
                const isRejected = log.action.toLowerCase().includes("rejected");
                return (
                  <div key={log.id} className="relative group">
                    <span
                      className={`absolute -left-4 top-3.5 w-2.5 h-2.5 rounded-full ring-4 ${
                        isDark ? "ring-[#12101A]" : "ring-white"
                      } ${
                        isApproved
                          ? "bg-emerald-400"
                          : isRejected
                          ? "bg-rose-400"
                          : "bg-pink-400"
                      }`}
                    />
                    <div
                      className={`p-3 rounded-xl border shadow-sm transition ${
                        isDark
                          ? "bg-[#161422]/90 hover:bg-[#1C192B] border-white/10 hover:border-pink-500/40"
                          : "bg-white/90 hover:bg-white border-purple-100/90 hover:border-pink-200 shadow-purple-100/30"
                      }`}
                    >
                      <p
                        className={`text-xs font-semibold truncate ${
                          isDark ? "text-slate-200" : "text-slate-800"
                        }`}
                      >
                        {log.action}
                      </p>
                      <div className="flex items-center justify-between text-[11px] mt-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-md font-medium ${
                            isDark ? "bg-purple-500/20 text-purple-300" : "bg-purple-50 text-purple-700"
                          }`}
                        >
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
      )}
    </div>
  );
}