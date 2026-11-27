"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import { SCHOOL_CLASSES, formatClassLabel } from "@/lib/classes";
import type { ChapterItem, Textbook } from "@/types";

export default function CbseLibraryPage() {
  const { subjects } = useApp();
  const [classFilter, setClassFilter] = useState("All Classes");
  const [subjectFilter, setSubjectFilter] = useState("All Subjects");
  const [textbooks, setTextbooks] = useState<Textbook[]>([]);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [chapterProgress, setChapterProgress] = useState<any[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string>("");
  const [selectedChapter, setSelectedChapter] = useState<ChapterItem | null>(null);
  const [activeTab, setActiveTab] = useState<"notes" | "exercises" | "solutions">("notes");
  const [loading, setLoading] = useState(true);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (classFilter !== "All Classes") qs.set("class_level", classFilter);
      if (subjectFilter !== "All Subjects") qs.set("subject", subjectFilter);
      const res = await fetch(`/api/library?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const books = (data.textbooks ?? []) as Textbook[];
        const chaps = (data.chapters ?? []) as ChapterItem[];
        setTextbooks(books);
        setChapters(chaps);
        setChapterProgress(data.chapterProgress ?? []);
        if (books.length > 0 && !books.some((b) => b.id === selectedBookId)) {
          setSelectedBookId(books[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [classFilter, subjectFilter, selectedBookId]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const visibleChapters = useMemo(() => {
    const list = selectedBookId ? chapters.filter((c) => c.textbook_id === selectedBookId) : chapters;
    return list;
  }, [chapters, selectedBookId]);

  useEffect(() => {
    if (visibleChapters.length > 0 && (!selectedChapter || !visibleChapters.some((c) => c.id === selectedChapter.id))) {
      setSelectedChapter(visibleChapters[0]);
    }
  }, [visibleChapters, selectedChapter]);

  const progressMap = useMemo(() => {
    const map = new Map<string, { completion: number; accuracy: number }>();
    for (const p of chapterProgress) {
      map.set(`${p.subject_name}::${p.chapter_name}`, {
        completion: Number(p.completion_percent || 0),
        accuracy: Number(p.accuracy_percent || 0),
      });
    }
    return map;
  }, [chapterProgress]);

  async function toggleChapterDone(ch: ChapterItem) {
    const current = progressMap.get(`${ch.subject_name}::${ch.title}`)?.completion ?? 0;
    const next = current >= 100 ? 0 : 100;
    await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "mark_progress",
        chapter_id: ch.id,
        class_level: ch.class_level,
        subject_name: ch.subject_name,
        chapter_name: ch.title,
        completion_percent: next,
        accuracy_percent: next,
      }),
    });
    await loadLibrary();
  }

  return (
    <AppShell
      title="CBSE Educational Library (Classes 1–12)"
      subtitle="Structured hierarchy: Class -> Subject -> Textbook -> Chapter -> Topic -> Notes -> Exercises -> Solutions"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap gap-2.5">
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300"
            >
              <option value="All Classes">All Classes (1–12)</option>
              {SCHOOL_CLASSES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="All Subjects">All Subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{textbooks.length} verified textbooks</span>
            <span>•</span>
            <span>{chapters.length} chapters indexed</span>
            <Link
              href="/resources"
              className="ml-2 inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Official NCERT/DIKSHA Portals <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Textbooks + Chapters Sidebar */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <BookOpen className="h-4 w-4 text-indigo-600" /> Textbooks
              </h2>
              {loading ? (
                <p className="py-4 text-xs text-slate-400">Loading textbooks…</p>
              ) : textbooks.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">
                  No textbooks imported for this Class/Subject filter yet. Admins can import books via the Admin Dashboard or check Official Portals.
                </p>
              ) : (
                <div className="space-y-2">
                  {textbooks.map((book) => (
                    <button
                      key={book.id}
                      onClick={() => setSelectedBookId(book.id)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        selectedBookId === book.id
                          ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{book.title}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {formatClassLabel(book.class_level)} • {book.subject_name} • {book.publisher} ({book.academic_year})
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Layers className="h-4 w-4 text-emerald-600" /> Chapters
              </h2>
              <div className="space-y-1.5">
                {visibleChapters.map((ch) => {
                  const prog = progressMap.get(`${ch.subject_name}::${ch.title}`);
                  const done = (prog?.completion ?? 0) >= 100;
                  return (
                    <div
                      key={ch.id}
                      onClick={() => setSelectedChapter(ch)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
                        selectedChapter?.id === ch.id
                          ? "border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40"
                          : "border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">Ch {ch.chapter_number}. {ch.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {ch.topics.length} topics {prog ? `• ${prog.accuracy}% acc` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleChapterDone(ch);
                        }}
                        className="shrink-0 text-emerald-600"
                        title={done ? "Completed" : "Mark completed"}
                      >
                        {done ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4 text-slate-400" />}
                      </button>
                    </div>
                  );
                })}
                {visibleChapters.length === 0 && (
                  <p className="text-xs text-slate-400">Select a textbook to view chapters.</p>
                )}
              </div>
            </div>
          </div>

          {/* Chapter Detail Content */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
            {!selectedChapter ? (
              <div className="flex h-64 flex-col items-center justify-center text-center text-slate-400">
                <GraduationCap className="mb-2 h-9 w-9" />
                <p className="text-sm">Select any Class 1–12 chapter on the left to study notes, exercises &amp; solutions.</p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {formatClassLabel(selectedChapter.class_level)} • {selectedChapter.subject_name}
                    </span>
                    <h2 className="mt-2 text-lg font-bold">
                      Chapter {selectedChapter.chapter_number}: {selectedChapter.title}
                    </h2>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selectedChapter.topics.map((t) => (
                        <span key={t} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/tutor?subject=${encodeURIComponent(selectedChapter.subject_name)}&prompt=${encodeURIComponent(`Teach ${selectedChapter.class_level} Chapter "${selectedChapter.title}" step by step.`)}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Bot className="h-3.5 w-3.5" /> Study with AI Tutor
                    </Link>
                    <Link
                      href={`/question-bank?subject=${encodeURIComponent(selectedChapter.subject_name)}&class_level=${encodeURIComponent(selectedChapter.class_level)}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      <FileText className="h-3.5 w-3.5" /> Chapter Questions
                    </Link>
                  </div>
                </div>

                <div className="flex gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
                  {(["notes", "exercises", "solutions"] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                        activeTab === tab
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {activeTab === "notes" && (
                  <div className="space-y-3 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    <p className="whitespace-pre-line">{selectedChapter.notes}</p>
                    {selectedChapter.page_range && (
                      <p className="text-xs text-slate-500">Reference Pages: {selectedChapter.page_range}</p>
                    )}
                    {selectedChapter.source_url && (
                      <a
                        href={selectedChapter.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Official NCERT Chapter Source <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}

                {activeTab === "exercises" && (
                  <div className="space-y-3">
                    {selectedChapter.exercises.length === 0 ? (
                      <p className="text-xs text-slate-500">No textbook exercises listed for this chapter yet.</p>
                    ) : (
                      selectedChapter.exercises.map((ex, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-600">
                            <span>Exercise Question {idx + 1}</span>
                            {ex.marks && <span>{ex.marks} Marks • {ex.difficulty || "medium"}</span>}
                          </div>
                          <p className="mt-1.5 text-sm">{ex.question}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === "solutions" && (
                  <div className="space-y-3">
                    {selectedChapter.solutions.length === 0 ? (
                      <p className="text-xs text-slate-500">Ask AI Tutor to walk through solutions for any exercise above.</p>
                    ) : (
                      selectedChapter.solutions.map((sol, idx) => (
                        <div key={idx} className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
                          <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">Q{idx + 1}: {sol.question}</p>
                          <p className="mt-2 whitespace-pre-line text-sm text-slate-700 dark:text-slate-200">{sol.solution}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
