"use client";

import React, { useState } from "react";
import { CheckCircle2, Cpu, Database, KeyRound, Loader2, Moon, Server, Sun } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import type { TeachingMode } from "@/types";

const PROVIDER_DEFAULT_MODELS: Record<string, string> = {
  gemini: "gemini-3.6-flash",
  openai: "gpt-4o-mini",
  groq: "llama-3.3-70b-versatile",
  anthropic: "claude-3-5-sonnet-latest",
  openrouter: "google/gemini-2.0-flash-001",
  ollama: "llama3.1",
};

export default function SettingsPage() {
  const { profile, system, setThemeMode, refreshSession } = useApp();
  const [defaultMode, setDefaultMode] = useState<TeachingMode>(
    (profile?.preferred_teaching_mode as TeachingMode) || "detailed"
  );
  const [aiProvider, setAiProvider] = useState(system?.aiProvider || "gemini");
  const [aiModel, setAiModel] = useState(system?.aiModel || "gemini-3.6-flash");
  const [apiKey, setApiKey] = useState("");
  const [aiBaseUrl, setAiBaseUrl] = useState("");
  const [savingAi, setSavingAi] = useState(false);
  const [aiMsg, setAiMsg] = useState("");
  const [aiErr, setAiErr] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [verifyTokenInput, setVerifyTokenInput] = useState("");
  const [verifyMsg, setVerifyMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [pwdMsg, setPwdMsg] = useState("");
  const [pwdError, setPwdError] = useState("");

  async function savePreferences(mode: TeachingMode, themePref?: "light" | "dark" | "system") {
    setDefaultMode(mode);
    if (themePref) setThemeMode(themePref);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferred_teaching_mode: mode,
        ...(themePref ? { theme_preference: themePref } : {}),
      }),
    });
    if (res.ok) {
      await refreshSession();
      setStatusMsg("Preferences saved.");
      setTimeout(() => setStatusMsg(""), 2500);
    }
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg("");
    setPwdError("");
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPwdError(data.error || "Password update failed.");
    } else {
      setPwdMsg(data.message);
      setCurrentPassword("");
      setNewPassword("");
    }
  }

  async function saveAiConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingAi(true);
    setAiMsg("");
    setAiErr("");
    try {
      const res = await fetch("/api/settings/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: aiProvider,
          model: aiModel,
          apiKey,
          baseUrl: aiBaseUrl,
        }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiErr(data.error || "Failed to save AI configuration.");
      } else {
        setAiMsg(data.message);
        setApiKey("");
        await refreshSession();
      }
    } catch (err) {
      setAiErr(err instanceof Error ? err.message : "Network error while verifying AI key.");
    } finally {
      setSavingAi(false);
    }
  }

  return (
    <AppShell
      title="Settings"
      subtitle="Appearance, AI Tutor preferences, backend connectivity status & account security"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Theme & AI Defaults */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Appearance &amp; Learning Preferences</h2>
            {statusMsg && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" /> {statusMsg}
              </span>
            )}
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Theme Mode
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => savePreferences(defaultMode, "light")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Sun className="h-3.5 w-3.5" /> Light
                </button>
                <button
                  onClick={() => savePreferences(defaultMode, "dark")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Moon className="h-3.5 w-3.5" /> Dark
                </button>
                <button
                  onClick={() => savePreferences(defaultMode, "system")}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  System Default
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Default AI Teaching Mode
              </label>
              <select
                value={defaultMode}
                onChange={(e) => savePreferences(e.target.value as TeachingMode)}
                className="w-full max-w-xs rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="beginner">Beginner Mode</option>
                <option value="detailed">Detailed Mode</option>
                <option value="exam">Exam Mode</option>
                <option value="quick_revision">Quick Revision Mode</option>
                <option value="numerical">Numerical Mode</option>
                <option value="interactive">Interactive Tutor Mode</option>
              </select>
            </div>
          </div>
        </div>

        {/* System Status (No secrets exposed) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Server className="h-4 w-4 text-indigo-600" />
            AI &amp; Database Infrastructure Status
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Database className="h-3.5 w-3.5" /> Active Database
              </p>
              <p className="mt-1 text-sm font-bold">
                {system?.database === "supabase-postgresql" ? "Supabase PostgreSQL" : "Local Relational SQLite (18-Table Schema)"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500">Configured AI Provider</p>
              <p className="mt-1 text-sm font-bold">
                {system?.aiConfigured
                  ? `${system.aiProvider.toUpperCase()} (${system.aiModel})`
                  : `Hybrid RAG + ${system?.searchProvider || "wikipedia"} (No LLM API Key in .env)`}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            API keys and Supabase service-role credentials are strictly server-side in <code>.env.local</code> and never exposed to the browser.
          </p>
        </div>

        {/* AI Provider Configuration (Server-Side .env.local) */}
        <form
          onSubmit={saveAiConfig}
          className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-6 dark:border-indigo-900 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Cpu className="h-4 w-4 text-indigo-600" />
            AI Provider Configuration (Server-Side Key)
          </h2>
          <p className="text-xs text-slate-500">
            Connect Gemini, OpenAI, Groq, Anthropic, OpenRouter, or local Ollama. Saved securely to server-side <code>.env.local</code>, verified live, and activated immediately. Need a Gemini key? Generate one at{" "}
            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline dark:text-indigo-400">
              Google AI Studio
            </a>.
          </p>
          {aiErr && <p className="text-xs text-rose-600">{aiErr}</p>}
          {aiMsg && (
            <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" /> {aiMsg}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Provider</label>
              <select
                value={aiProvider}
                onChange={(e) => {
                  const p = e.target.value;
                  setAiProvider(p);
                  setAiModel(PROVIDER_DEFAULT_MODELS[p] || "");
                }}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="groq">Groq (Fast Llama)</option>
                <option value="anthropic">Anthropic Claude</option>
                <option value="openrouter">OpenRouter</option>
                <option value="ollama">Local Ollama</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Model Name</label>
              <input
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                placeholder="gemini-3.8-flash"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            {aiProvider !== "ollama" ? (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  API Key {system?.aiConfigured ? "(Configured — paste new key to replace)" : "(Required for full LLM reasoning)"}
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Paste API key (stored only on server)…"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            ) : (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Ollama Base URL</label>
                <input
                  value={aiBaseUrl}
                  onChange={(e) => setAiBaseUrl(e.target.value)}
                  placeholder="http://localhost:11434/v1"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={savingAi}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {savingAi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save &amp; Activate AI Provider
          </button>
        </form>

        {/* Email Verification */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">Email Verification &amp; Account Role</h2>
              <p className="text-xs text-slate-500">
                Email: {profile?.email} • Role: <strong className="uppercase">{profile?.role || "student"}</strong> •{" "}
                Status: {profile?.email_verified ? "Verified" : "Unverified"}
              </p>
            </div>
            {!profile?.email_verified && (
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/auth/verify-email", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({}),
                  });
                  const d = await res.json();
                  setVerifyMsg(
                    d.devVerificationToken
                      ? `${d.message} Token: ${d.devVerificationToken}`
                      : d.message || "Check email"
                  );
                }}
                className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Request Verification Token
              </button>
            )}
          </div>
          {verifyMsg && <p className="text-xs text-emerald-600">{verifyMsg}</p>}
          {!profile?.email_verified && (
            <div className="flex gap-2">
              <input
                type="text"
                value={verifyTokenInput}
                onChange={(e) => setVerifyTokenInput(e.target.value)}
                placeholder="Paste verification token…"
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/auth/verify-email", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ token: verifyTokenInput }),
                  });
                  const d = await res.json();
                  setVerifyMsg(d.message || d.error);
                  if (res.ok) await refreshSession();
                }}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
              >
                Verify Email
              </button>
            </div>
          )}
        </div>

        {/* Security / Change Password */}
        <form
          onSubmit={updatePassword}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            Change Account Password
          </h2>
          {pwdError && <p className="text-xs text-rose-600">{pwdError}</p>}
          {pwdMsg && <p className="text-xs text-emerald-600">{pwdMsg}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Update Password
          </button>
        </form>
      </div>
    </AppShell>
  );
}
