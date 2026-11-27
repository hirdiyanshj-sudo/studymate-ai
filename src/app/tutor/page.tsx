"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  Bot,
  ExternalLink,
  FileText,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { useApp } from "@/context/AppContext";
import type { ChatMessage, ChatSession, StudyMaterial, TeachingMode } from "@/types";

const MODES: Array<{ id: TeachingMode; label: string; desc: string }> = [
  { id: "beginner", label: "Beginner", desc: "Simple language & analogies" },
  { id: "detailed", label: "Detailed", desc: "Comprehensive + examples" },
  { id: "exam", label: "Exam Mode", desc: "University answer format" },
  { id: "quick_revision", label: "Quick Revision", desc: "Short notes & key points" },
  { id: "numerical", label: "Numerical", desc: "Step-by-step math" },
  { id: "interactive", label: "Interactive", desc: "Q&A Socratic tutor" },
];

function TutorContent() {
  const searchParams = useSearchParams();
  const { system, profile, refreshSession } = useApp();
  const [quickGeminiKey, setQuickGeminiKey] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [keyStatusMsg, setKeyStatusMsg] = useState("");

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);

  const [subject, setSubject] = useState(searchParams.get("subject") || "All Subjects");
  const [mode, setMode] = useState<TeachingMode>(
    (profile?.preferred_teaching_mode as TeachingMode) || "detailed"
  );
  const [materialId, setMaterialId] = useState<string>(searchParams.get("materialId") || "");
  const [input, setInput] = useState(searchParams.get("prompt") || "");
  const [attachedFile, setAttachedFile] = useState<File | null>(null);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [savedCardMsgId, setSavedCardMsgId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadSessionsAndMaterials = useCallback(async () => {
    const [sRes, mRes] = await Promise.all([
      fetch("/api/tutor/sessions"),
      fetch("/api/materials"),
    ]);
    if (sRes.ok) {
      const sData = await sRes.json();
      setSessions(sData.sessions ?? []);
    }
    if (mRes.ok) {
      const mData = await mRes.json();
      setMaterials(mData.materials ?? []);
    }
  }, []);

  useEffect(() => {
    loadSessionsAndMaterials();
  }, [loadSessionsAndMaterials]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function selectSession(sess: ChatSession) {
    setActiveSessionId(sess.id);
    setSubject("All Subjects");
    setMode(sess.teaching_mode);
    setMaterialId(sess.material_id || "");
    const res = await fetch(`/api/tutor/sessions/${sess.id}`);
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages ?? []);
    }
  }

  function startNewChat() {
    setActiveSessionId("");
    setSubject("All Subjects");
    setMaterialId("");
    setMessages([]);
    setError("");
  }

  async function deleteSession(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    await fetch(`/api/tutor/sessions/${id}`, { method: "DELETE" });
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) startNewChat();
  }

  async function sendMessage(overridePrompt?: string, actionHint?: "simplify" | "regenerate") {
    const text = (overridePrompt ?? input).trim();
    if (!text && !attachedFile) return;
    setError("");
    setSending(true);

    try {
      let res: Response;
      if (attachedFile) {
        const fd = new FormData();
        fd.append("sessionId", activeSessionId);
        fd.append("message", text);
        fd.append("subject", subject);
        fd.append("mode", mode);
        if (materialId) fd.append("materialId", materialId);
        fd.append("file", attachedFile);
        res = await fetch("/api/tutor/chat", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/tutor/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: activeSessionId,
            message: text,
            subject,
            mode,
            materialId: materialId || null,
            actionHint,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not get AI response.");
        return;
      }

      if (!activeSessionId && data.sessionId) {
        setActiveSessionId(data.sessionId);
      }

      setMessages((prev) => {
        const next = [...prev];
        if (data.userMessage) next.push(data.userMessage);
        if (data.assistantMessage) next.push(data.assistantMessage);
        return next;
      });

      if (!overridePrompt) setInput("");
      setAttachedFile(null);
      await loadSessionsAndMaterials();
    } catch {
      setError("Network error while contacting AI Tutor.");
    } finally {
      setSending(false);
    }
  }

  async function saveMessageAsFlashcard(msg: ChatMessage, idx: number) {
    const prevUser = messages
      .slice(0, idx)
      .reverse()
      .find((m) => m.role === "user");
    const res = await fetch("/api/flashcards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject_name: subject,
        deck_name: `${subject} Tutor Notes`,
        front: prevUser?.content.slice(0, 200) || `Key concept in ${subject}`,
        back: msg.content.slice(0, 600),
      }),
    });
    if (res.ok) {
      setSavedCardMsgId(msg.id);
      setTimeout(() => setSavedCardMsgId(null), 2500);
    }
  }

  async function saveQuickGeminiKey(e: React.FormEvent) {
    e.preventDefault();
    if (!quickGeminiKey.trim()) return;
    setSavingKey(true);
    setKeyStatusMsg("");
    setError("");
    try {
      const res = await fetch("/api/settings/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "gemini",
          model: "gemini-3.6-flash",
          apiKey: quickGeminiKey.trim(),
        }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not verify Gemini API key.");
      } else {
        setQuickGeminiKey("");
        setKeyStatusMsg(`Gemini API verified & active (${data.status?.model || "gemini"})!`);
        await refreshSession();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Connection error: ${err.message}`
          : "Network timeout while verifying Gemini API key."
      );
    } finally {
      setSavingKey(false);
    }
  }

  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user")?.content;

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col gap-4 lg:flex-row">
      {/* Left History Sidebar */}
      <div className="flex w-full shrink-0 flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:w-68">
        <div className="flex items-center justify-between border-b border-slate-200 p-3.5 dark:border-slate-800">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Conversations
          </span>
          <button
            onClick={startNewChat}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" /> New
          </button>
        </div>
        <div className="flex-1 space-y-1 overflow-y-auto p-2 max-h-40 lg:max-h-none">
          {sessions.length === 0 ? (
            <p className="p-3 text-center text-xs text-slate-400">No saved chats yet.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                onClick={() => selectSession(s)}
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                  activeSessionId === s.id
                    ? "bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate">{s.title}</p>
                  <p className="truncate text-[10px] text-slate-400">
                    {s.subject_name} • {s.teaching_mode}
                  </p>
                </div>
                <button
                  onClick={(e) => deleteSession(s.id, e)}
                  className="ml-1 hidden rounded p-1 text-slate-400 hover:text-rose-500 group-hover:block"
                  aria-label="Delete session"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Pane */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Controls Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300">
              All Subjects • Auto-Detect
            </span>

            <select
              value={materialId}
              onChange={(e) => setMaterialId(e.target.value)}
              className="max-w-[230px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Direct AI Chat (No Notes)</option>
              {materials
                .filter((m) => !m.is_system)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    My Upload: {m.title}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            <Link
              href="/settings"
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition hover:opacity-90 ${
                system?.aiConfigured
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {system?.aiConfigured
                ? `${system.aiProvider} (${system.aiModel})`
                : "Wikipedia + RAG Mode • Add LLM Key in Settings"}
            </Link>
          </div>
        </div>

        {/* 6 Teaching Mode Selector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-800/80 dark:bg-slate-900/50">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              title={m.desc}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                mode === m.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* One-Step Gemini API Key Connector when not configured */}
        {!system?.aiConfigured && (
          <form
            onSubmit={saveQuickGeminiKey}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/80 px-4 py-2 text-xs dark:border-amber-900/60 dark:bg-amber-950/30"
          >
            <span className="font-medium text-amber-800 dark:text-amber-300">
              Activate Google Gemini AI for exact NCERT derivations, numericals &amp; code debugging:
            </span>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={quickGeminiKey}
                onChange={(e) => setQuickGeminiKey(e.target.value)}
                placeholder="Paste GEMINI_API_KEY…"
                className="w-52 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-amber-800 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={savingKey || !quickGeminiKey.trim()}
                className="rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingKey ? "Verifying…" : "Connect Gemini"}
              </button>
            </div>
          </form>
        )}
        {keyStatusMsg && (
          <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            {keyStatusMsg}
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-xl py-10 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <Bot className="h-6 w-6" />
              </div>
              <h2 className="text-base font-bold">Ask Anything Across Any Subject</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Get derivations, code debugging, step-by-step numericals, exam answers, or upload PDFs, DOCX, PPTX &amp; images.
              </p>
              <div className="mt-5 grid gap-2 text-left sm:grid-cols-2">
                {[
                  "Derive the time complexity of Merge Sort with a recursion tree.",
                  "Solve step-by-step: ∫ x·e^(2x) dx using integration by parts.",
                  "Explain normalization from 1NF to BCNF with a concrete table example.",
                  "Debug this Python binary search off-by-one bug and explain why.",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => setInput(prompt)}
                    className="rounded-xl border border-slate-200 p-3 text-xs text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-indigo-950/30"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[80%] ${
                    msg.role === "user"
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60"
                  }`}
                >
                  {msg.role === "user" ? (
                    <div className="text-sm whitespace-pre-wrap">
                      {msg.metadata?.fileName && (
                        <div className="mb-1.5 inline-flex items-center gap-1 rounded bg-indigo-500/50 px-2 py-0.5 text-xs">
                          <FileText className="h-3 w-3" /> {msg.metadata.fileName}
                        </div>
                      )}
                      <p>{msg.content}</p>
                    </div>
                  ) : (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] text-slate-400">
                        <span className="font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                          StudyMate AI • {msg.teaching_mode || mode}
                        </span>
                        <span>{msg.metadata?.provider}</span>
                      </div>

                      <MarkdownRenderer content={msg.content} />

                      {/* Citations */}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-3 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                          <p className="mb-1.5 text-[11px] font-semibold uppercase text-slate-500">
                            Sources &amp; Retrieved Context ({msg.citations.length})
                          </p>
                          <div className="space-y-1.5">
                            {msg.citations.map((c, ci) => (
                              <div key={ci} className="text-xs">
                                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                                  [{c.sourceType === "study_material" ? "Doc" : "Ref"}] {c.title}
                                </span>
                                {c.url && (
                                  <a
                                    href={c.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="ml-1.5 inline-flex items-center text-[11px] text-slate-500 underline"
                                  >
                                    Open <ExternalLink className="ml-0.5 h-2.5 w-2.5" />
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-2.5 dark:border-slate-700/70">
                        <button
                          disabled={sending || !lastUserMessage}
                          onClick={() => sendMessage(lastUserMessage, "simplify")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          <Wand2 className="h-3 w-3" /> Simplify
                        </button>
                        <button
                          disabled={sending || !lastUserMessage}
                          onClick={() => sendMessage(lastUserMessage, "regenerate")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          <RefreshCw className="h-3 w-3" /> Regenerate
                        </button>
                        <button
                          onClick={() => saveMessageAsFlashcard(msg, idx)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          <BookmarkPlus className="h-3 w-3" />
                          {savedCardMsgId === msg.id ? "Saved to Flashcards!" : "Save Flashcard"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              <span>Analyzing question, retrieving context, and preparing response…</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Error banner */}
        {error && (
          <div className="mx-4 mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Composer */}
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {attachedFile && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-indigo-50 px-3 py-1.5 text-xs text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              <span className="truncate">Attached: {attachedFile.name}</span>
              <button onClick={() => setAttachedFile(null)} aria-label="Remove attachment">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-end gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setAttachedFile(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach PDF, DOCX, PPTX, or Image"
              className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={`Ask any question from any subject (${MODES.find((m) => m.id === mode)?.label} Mode)…`}
              className="max-h-36 flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-900"
            />
            <button
              type="submit"
              disabled={sending || (!input.trim() && !attachedFile)}
              className="rounded-xl bg-indigo-600 p-2.5 text-white transition hover:bg-indigo-700 disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function TutorPage() {
  return (
    <AppShell title="AI Study Tutor" subtitle="Hybrid LLM + RAG Tutor across 15+ subjects with 6 adaptive teaching modes">
      <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading AI Tutor…</div>}>
        <TutorContent />
      </Suspense>
    </AppShell>
  );
}
