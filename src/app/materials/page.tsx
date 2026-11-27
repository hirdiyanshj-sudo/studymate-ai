"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { useApp } from "@/context/AppContext";
import { OFFICIAL_PORTALS } from "@/lib/official-resources";
import { formatClassLabel, SCHOOL_CLASSES } from "@/lib/classes";
import type { StudyMaterial } from "@/types";

type NoteTab =
  | "summary"
  | "short_notes"
  | "long_notes"
  | "formula_sheet"
  | "key_definitions"
  | "important_concepts"
  | "important_questions";

export default function StudyMaterialsPage() {
  const { subjects } = useApp();
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [selected, setSelected] = useState<StudyMaterial | null>(null);
  const [classFilter, setClassFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [activeTab, setActiveTab] = useState<NoteTab>("summary");

  // Upload state
  const [file, setFile] = useState<File | null>(null);
  const [uploadClassLevel, setUploadClassLevel] = useState("Class 10");
  const [uploadSubject, setUploadSubject] = useState("Computer Science");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState("");

  const loadMaterials = useCallback(async () => {
    const res = await fetch("/api/materials");
    if (res.ok) {
      const data = await res.json();
      const list = (data.materials ?? []) as StudyMaterial[];
      setMaterials(list);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
      }
    }
  }, [selected]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Select a PDF, DOCX, PPTX, TXT, or image file.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("subject", uploadSubject);
      fd.append("class_level", uploadClassLevel);
      if (uploadTitle.trim()) fd.append("title", uploadTitle.trim());

      const res = await fetch("/api/materials", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed");
        return;
      }
      setFile(null);
      setUploadTitle("");
      setMaterials((prev) => [data.material, ...prev]);
      setSelected(data.material);
    } finally {
      setUploading(false);
    }
  }

  async function regenerateNotes(id: string) {
    setRegenerating(true);
    try {
      const res = await fetch(`/api/materials/${id}`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setSelected(data.material);
        setMaterials((prev) => prev.map((m) => (m.id === id ? data.material : m)));
      }
    } finally {
      setRegenerating(false);
    }
  }

  async function deleteMat(id: string) {
    await fetch(`/api/materials/${id}`, { method: "DELETE" });
    setMaterials((prev) => prev.filter((m) => m.id !== id));
    if (selected?.id === id) setSelected(null);
  }

  function downloadRevisionNotes(mat: StudyMaterial) {
    const md = [
      `# ${mat.title} (${mat.subject_name})`,
      ``,
      `## Chapter Summary\n${mat.summary}`,
      ``,
      `## Short Notes\n${mat.short_notes}`,
      ``,
      `## Formula Sheet\n${mat.formula_sheet}`,
      ``,
      `## Key Definitions\n${mat.key_definitions}`,
      ``,
      `## Important Concepts\n${mat.important_concepts}`,
      ``,
      `## Important Questions\n${(mat.important_questions ?? []).map((q, i) => `${i + 1}. ${q}`).join("\n")}`,
      ``,
      `## Detailed Notes\n${mat.long_notes}`,
    ].join("\n");
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${mat.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = materials.filter(
    (m) =>
      (classFilter === "all" || m.class_level === classFilter) &&
      (subjectFilter === "all" || m.subject_name === subjectFilter)
  );

  const tabs: Array<{ id: NoteTab; label: string }> = [
    { id: "summary", label: "Summary" },
    { id: "short_notes", label: "Short Notes" },
    { id: "long_notes", label: "Long Notes" },
    { id: "formula_sheet", label: "Formula Sheet" },
    { id: "key_definitions", label: "Definitions" },
    { id: "important_concepts", label: "Key Concepts" },
    { id: "important_questions", label: "Important Qs" },
  ];

  return (
    <AppShell
      title="Notes & Study Materials"
      subtitle="Upload PDF, DOCX, PPTX & images — auto-generate summaries, formulas, definitions & ask AI directly"
    >
      <div className="space-y-6">
        {/* Official NCERT / DIKSHA / CBSE / NROER / SWAYAM / PM e-VIDYA Quick Bar */}
        <div className="rounded-2xl border border-indigo-200 bg-white p-4 dark:border-indigo-900 dark:bg-slate-900">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Globe className="h-4 w-4 text-indigo-600" />
              Official NCERT, CBSE Curriculum, DIKSHA, NROER, SWAYAM &amp; PM e-VIDYA Portals
            </span>
            <Link href="/resources" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              Open Full Resource Hub →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {OFFICIAL_PORTALS.slice(0, 8).map((p) => (
              <a
                key={p.id}
                href={p.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {p.provider}: {p.title.split("—")[0].trim()}
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ))}
          </div>
        </div>

        {/* Upload Card */}
        <form
          onSubmit={handleUpload}
          className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Upload className="h-4 w-4 text-indigo-600" />
            Upload New Study Document
          </h2>
          {error && (
            <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </p>
          )}
          <div className="mt-3 grid gap-3 sm:grid-cols-5">
            <input
              type="file"
              accept=".pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <select
              value={uploadClassLevel}
              onChange={(e) => setUploadClassLevel(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {SCHOOL_CLASSES.map((cls) => (
                <option key={cls.value} value={cls.value}>{cls.label}</option>
              ))}
              <option value="All Classes">1st–12th Class (All)</option>
            </select>
            <select
              value={uploadSubject}
              onChange={(e) => setUploadSubject(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="Optional custom title…"
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Upload &amp; Generate Notes
            </button>
          </div>
        </form>

        {/* Split Library & Viewer */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase text-slate-500">Library ({filtered.length})</span>
              <div className="flex gap-1.5">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300"
                >
                  <option value="all">1st–12th Class</option>
                  {SCHOOL_CLASSES.map((cls) => (
                    <option key={cls.value} value={cls.value}>{cls.label}</option>
                  ))}
                </select>
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="all">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-2">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No materials uploaded yet. Upload a PDF, DOCX, PPTX, or image above!
                </p>
              ) : (
                filtered.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => setSelected(m)}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                      selected?.id === m.id
                        ? "border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40"
                        : "border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">{m.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {m.class_level && m.class_level !== "All Classes" ? `${formatClassLabel(m.class_level)} • ` : ""}
                        {m.subject_name} • {m.file_type.toUpperCase()}
                      </p>
                    </div>
                    {!m.is_system && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteMat(m.id);
                        }}
                        className="ml-2 rounded p-1 text-slate-400 hover:text-rose-500"
                        aria-label="Delete material"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            {!selected ? (
              <div className="flex h-64 flex-col items-center justify-center text-center text-slate-400">
                <BookOpen className="mb-2 h-8 w-8" />
                <p className="text-sm">Select a study document to inspect generated notes or ask AI questions.</p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <h3 className="text-base font-bold">{selected.title}</h3>
                    <p className="text-xs text-slate-500">
                      {selected.subject_name} • {selected.file_name} • {selected.chunks?.length ?? 0} RAG chunks •{" "}
                      {selected.page_count ?? 1} pages ({selected.extraction_method || "text"})
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/tutor?subject=${encodeURIComponent(selected.subject_name)}&materialId=${selected.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Bot className="h-3.5 w-3.5" /> Ask AI About This
                    </Link>
                    <button
                      onClick={async () => {
                        setRegenerating(true);
                        const res = await fetch(`/api/materials/${selected.id}/generate`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ target: "flashcards", count: 6 }),
                        });
                        setRegenerating(false);
                        if (res.ok) alert("Generated flashcards deck! Open Flashcards page to review.");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-300 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300"
                    >
                      + Flashcards
                    </button>
                    <button
                      onClick={async () => {
                        setRegenerating(true);
                        const res = await fetch(`/api/materials/${selected.id}/generate`, {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ target: "quiz", count: 5 }),
                        });
                        setRegenerating(false);
                        if (res.ok) alert("Generated quiz! Open Interactive Quizzes page to attempt.");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                    >
                      + Quiz
                    </button>
                    <button
                      onClick={() => regenerateNotes(selected.id)}
                      disabled={regenerating}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
                      Regenerate
                    </button>
                    <button
                      onClick={() => downloadRevisionNotes(selected)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Notes
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setActiveTab(t.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        activeTab === t.id
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                  {activeTab === "important_questions" ? (
                    <ul className="space-y-2 text-sm">
                      {(selected.important_questions ?? []).map((q, idx) => (
                        <li key={idx} className="flex items-start justify-between gap-3 rounded-lg bg-white p-3 dark:bg-slate-900">
                          <span>
                            <FileText className="mr-1.5 inline h-3.5 w-3.5 text-indigo-600" />
                            {q}
                          </span>
                          <Link
                            href={`/tutor?subject=${encodeURIComponent(selected.subject_name)}&materialId=${selected.id}&prompt=${encodeURIComponent(q)}`}
                            className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            Solve
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <MarkdownRenderer content={String(selected[activeTab] || "No content available.")} />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
