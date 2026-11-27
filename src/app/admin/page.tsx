"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  Calendar,
  CheckCircle2,
  Database,
  Download,
  Globe,
  ShieldAlert,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import { SCHOOL_CLASSES } from "@/lib/classes";

export default function AdminDashboardPage() {
  const { profile, subjects } = useApp();
  const [tab, setTab] = useState<"content" | "ingest" | "questions" | "reviews" | "users" | "logs">("content");
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  // Forms
  const [bookTitle, setBookTitle] = useState("");
  const [bookClass, setBookClass] = useState("Class 10");
  const [bookSubject, setBookSubject] = useState("Mathematics");
  const [bookYear, setBookYear] = useState("2025-26");
  const [bookUrl, setBookUrl] = useState("https://ncert.nic.in/textbook.php");

  const [ingestUrl, setIngestUrl] = useState("");
  const [ingestTitle, setIngestTitle] = useState("");
  const [ingestClass, setIngestClass] = useState("Class 10");
  const [ingestSubject, setIngestSubject] = useState("Mathematics");
  const [ingestFile, setIngestFile] = useState<File | null>(null);

  const [sessionName, setSessionName] = useState("");

  const loadAdmin = useCallback(async () => {
    setErr("");
    const res = await fetch("/api/admin");
    if (res.status === 403) {
      setErr("Admin permissions required. Sign in with an administrator account.");
      return;
    }
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  async function adminAction(payload: Record<string, unknown>, successText: string) {
    setErr("");
    setMsg("");
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || "Action failed");
      return;
    }
    setMsg(successText);
    await loadAdmin();
  }

  async function handleUrlIngest(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    const res = await fetch("/api/admin/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source_url: ingestUrl,
        title: ingestTitle || "Official CBSE Resource",
        class_level: ingestClass,
        subject_name: ingestSubject,
      }),
    });
    const json = await res.json();
    if (!res.ok) setErr(json.error || "URL ingestion failed");
    else {
      setMsg(`Ingested & indexed ${json.parsedMeta?.indexedChunks ?? 0} chunks!`);
      setIngestUrl("");
      setIngestTitle("");
      await loadAdmin();
    }
  }

  async function handleFileIngest(e: React.FormEvent) {
    e.preventDefault();
    if (!ingestFile) return;
    setErr("");
    setMsg("");
    const fd = new FormData();
    fd.append("file", ingestFile);
    fd.append("title", ingestTitle || ingestFile.name);
    fd.append("class_level", ingestClass);
    fd.append("subject_name", ingestSubject);
    const res = await fetch("/api/admin/ingest", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) setErr(json.error || "File ingestion failed");
    else {
      setMsg(`Indexed "${json.material?.title}" (${json.parsedMeta?.indexedChunks ?? 0} vector chunks).`);
      setIngestFile(null);
      await loadAdmin();
    }
  }

  if (profile?.role !== "admin" && err) {
    return (
      <AppShell title="Admin Dashboard" subtitle="Role-protected educational content & system management">
        <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center dark:border-rose-900 dark:bg-slate-900">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" />
          <h2 className="text-lg font-bold">Administrator Access Required</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{err}</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title="Admin Control Center"
      subtitle="Manage Classes 1–12 textbooks, official resource ingestion, question bank review, users, sessions & AI telemetry"
    >
      <div className="space-y-5">
        {err && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            {err}
          </div>
        )}
        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            {msg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "content", label: "Textbooks & Sessions", icon: BookOpen },
              { id: "ingest", label: "Official Ingestion", icon: Globe },
              { id: "questions", label: "Question Bank", icon: Database },
              { id: "reviews", label: "Manual Reviews", icon: CheckCircle2 },
              { id: "users", label: "Users & Roles", icon: Users },
              { id: "logs", label: "AI Usage & Errors", icon: Activity },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as any)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    tab === t.id
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {t.label}
                </button>
              );
            })}
          </div>
          <a
            href="/api/admin/backup"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" /> Export DB Backup
          </a>
        </div>

        {tab === "content" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                adminAction(
                  {
                    action: "create_textbook",
                    title: bookTitle,
                    class_level: bookClass,
                    subject_name: bookSubject,
                    academic_year: bookYear,
                    source_url: bookUrl,
                  },
                  "Textbook added to CBSE Library."
                );
                setBookTitle("");
              }}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="text-sm font-bold">Add Official Textbook</h2>
              <input
                type="text"
                required
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                placeholder="Textbook title (e.g. NCERT Class 10 Mathematics)"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <div className="grid gap-2 sm:grid-cols-3">
                <select value={bookClass} onChange={(e) => setBookClass(e.target.value)} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {SCHOOL_CLASSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <select value={bookSubject} onChange={(e) => setBookSubject(e.target.value)} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                </select>
                <input type="text" value={bookYear} onChange={(e) => setBookYear(e.target.value)} placeholder="2025-26" className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              </div>
              <input type="url" value={bookUrl} onChange={(e) => setBookUrl(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <button className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Add Textbook</button>
            </form>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Calendar className="h-4 w-4 text-indigo-600" /> Academic Sessions ({data?.academicSessions?.length ?? 0})
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  adminAction({ action: "create_session", name: sessionName, is_active: true }, "Academic session added & activated.");
                  setSessionName("");
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  required
                  value={sessionName}
                  onChange={(e) => setSessionName(e.target.value)}
                  placeholder="2026-27"
                  className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <button className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">Add Session</button>
              </form>
              <div className="space-y-1.5">
                {(data?.academicSessions ?? []).map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                    <span className="font-semibold">{s.name}</span>
                    {s.is_active ? (
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">ACTIVE</span>
                    ) : (
                      <button
                        onClick={() => adminAction({ action: "activate_session", session_id: s.id }, `Activated ${s.name}`)}
                        className="text-indigo-600 hover:underline"
                      >
                        Set Active
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "ingest" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <form onSubmit={handleUrlIngest} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold">Ingest Legal Official CBSE/NCERT PDF URL</h2>
              <p className="text-[11px] text-slate-500">Allowlist: ncert.nic.in, cbseacademic.nic.in, cbse.gov.in, epathshala.nic.in, diksha.gov.in</p>
              <input type="url" required value={ingestUrl} onChange={(e) => setIngestUrl(e.target.value)} placeholder="https://ncert.nic.in/..." className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <input type="text" value={ingestTitle} onChange={(e) => setIngestTitle(e.target.value)} placeholder="Document Title" className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <div className="grid gap-2 sm:grid-cols-2">
                <select value={ingestClass} onChange={(e) => setIngestClass(e.target.value)} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {SCHOOL_CLASSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <select value={ingestSubject} onChange={(e) => setIngestSubject(e.target.value)} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
                  {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                </select>
              </div>
              <button className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Download &amp; Vector Index</button>
            </form>

            <form onSubmit={handleFileIngest} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold">Upload System CBSE Material (PDF/DOCX/PPTX/Image)</h2>
              <input type="file" onChange={(e) => setIngestFile(e.target.files?.[0] ?? null)} className="w-full rounded-xl border border-dashed border-slate-300 p-2 text-xs dark:border-slate-700" />
              <button className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">Upload &amp; Publish to Library</button>
            </form>
          </div>
        )}

        {tab === "questions" && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold">Question Bank Moderation ({data?.questions?.length ?? 0})</h2>
            <div className="space-y-2">
              {(data?.questions ?? []).slice(0, 40).map((q: any) => (
                <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-xs dark:border-slate-800">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{q.prompt}</p>
                    <p className="text-[11px] text-slate-500">
                      {q.class_level} • {q.subject_name} • {q.question_type} • Origin: {q.question_origin} • Status: {q.validation_status}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => adminAction({ action: "review_question", question_id: q.id, status: "verified" }, "Question verified.")} className="rounded bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-700">Verify</button>
                    <button onClick={() => adminAction({ action: "review_question", question_id: q.id, status: "rejected" }, "Question rejected.")} className="rounded bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-700">Reject</button>
                    <button onClick={() => adminAction({ action: "delete_question", question_id: q.id }, "Question deleted.")} className="rounded p-1 text-rose-500 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "reviews" && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold">Pending Manual Answer Reviews ({data?.pendingReviews?.length ?? 0})</h2>
            {(data?.pendingReviews ?? []).length === 0 ? (
              <p className="text-xs text-slate-500">No student answers waiting for manual review.</p>
            ) : (
              (data?.pendingReviews ?? []).map((r: any) => (
                <div key={r.id} className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/30 p-4 text-xs dark:border-amber-900 dark:bg-amber-950/20">
                  <p className="font-bold">{r.question_prompt || r.topic_name}</p>
                  <p><strong>Student Answer:</strong> {String(r.submitted_answer)}</p>
                  <p><strong>Auto Score:</strong> {r.marks_awarded} / {r.max_marks}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => adminAction({ action: "submit_manual_review", answer_id: r.id, manual_score: r.max_marks, reviewer_notes: "Full credit awarded after manual inspection." }, "Full marks awarded.")}
                      className="rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white"
                    >
                      Award Full ({r.max_marks})
                    </button>
                    <button
                      onClick={() => adminAction({ action: "submit_manual_review", answer_id: r.id, manual_score: Number((r.max_marks / 2).toFixed(1)), reviewer_notes: "Partial step credit awarded after manual review." }, "Half credit awarded.")}
                      className="rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white"
                    >
                      Award Half
                    </button>
                    <button
                      onClick={() => adminAction({ action: "submit_manual_review", answer_id: r.id, manual_score: 0, reviewer_notes: "Manual review confirmed 0 credit." }, "Reviewed.")}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white"
                    >
                      <XCircle className="h-3 w-3" /> 0 Marks
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "users" && (
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold">Registered Accounts ({data?.users?.length ?? 0})</h2>
            {(data?.users ?? []).map((u: any) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2.5 text-xs dark:border-slate-800">
                <div>
                  <p className="font-semibold">{u.name} ({u.email})</p>
                  <p className="text-[11px] text-slate-500">
                    Role: {u.role} • Email Verified: {u.email_verified ? "Yes" : "No"} • {u.class_or_semester}
                  </p>
                </div>
                <button
                  onClick={() => adminAction({ action: "update_user_role", user_id: u.id, role: u.role === "admin" ? "student" : "admin" }, "User role updated.")}
                  className="rounded-lg border border-slate-300 px-3 py-1 font-semibold hover:bg-slate-50 dark:border-slate-700"
                >
                  {u.role === "admin" ? "Demote to Student" : "Promote to Admin"}
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === "logs" && (
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold">AI Usage &amp; Error Logs ({data?.aiLogs?.length ?? 0})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2">Time</th>
                    <th>Endpoint</th>
                    <th>Provider / Model</th>
                    <th>Status</th>
                    <th>Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.aiLogs ?? []).slice(0, 40).map((log: any) => (
                    <tr key={log.id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-2 text-[11px] text-slate-500">{log.created_at.slice(0, 19).replace("T", " ")}</td>
                      <td>{log.endpoint}</td>
                      <td>{log.provider} / {log.model}</td>
                      <td>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${log.status === "success" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                          {log.status}
                        </span>
                      </td>
                      <td>{log.latency_ms}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
