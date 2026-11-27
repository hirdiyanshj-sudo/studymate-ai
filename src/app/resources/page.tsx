"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Search,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ALL_OFFICIAL_RESOURCES } from "@/lib/official-resources";
import { SCHOOL_CLASSES } from "@/lib/classes";

export default function OfficialResourcesPage() {
  const [category, setCategory] = useState("all");
  const [selectedClass, setSelectedClass] = useState("all");
  const [query, setQuery] = useState("");

  const filtered = ALL_OFFICIAL_RESOURCES.filter((item) => {
    const matchCat = category === "all" || item.category === category;
    const matchClass = selectedClass === "all" || item.classes.includes(selectedClass);
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.subject.toLowerCase().includes(q) ||
      item.provider.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q);
    return matchCat && matchClass && matchQ;
  });

  return (
    <AppShell
      title="CBSE & NCERT Hub (1st to 12th Class)"
      subtitle="Official CBSE Sample Papers, Marking Schemes, PYQs, 2025–26 Curricula, NCERT Textbooks, Exemplars, DIKSHA, NROER, SWAYAM & PM e-VIDYA"
    >
      <div className="space-y-5">
        {/* 1st to 12th Class Quick Selector Pills */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            Select Class (1st to 12th Class)
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setSelectedClass("all")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                selectedClass === "all"
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              All (1st–12th)
            </button>
            {SCHOOL_CLASSES.map((cls) => (
              <button
                key={cls.value}
                onClick={() => setSelectedClass(cls.value)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  selectedClass === cls.value
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {cls.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="all">All Categories ({filtered.length} showing)</option>
              <option value="sample_papers">CBSE Sample Papers &amp; Marking Schemes</option>
              <option value="previous_year">CBSE Previous Year Papers</option>
              <option value="curriculum">CBSE 2025–26 Curriculum / Syllabus</option>
              <option value="textbooks_exemplar">NCERT Textbooks, Exemplar &amp; DIKSHA</option>
              <option value="portals">National Portals (NROER, SWAYAM, PM e-VIDYA)</option>
            </select>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Maths, Science, DIKSHA…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {/* Cards Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    <GraduationCap className="h-3 w-3" /> {item.provider}
                  </span>
                  <span className="rounded-lg bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                    {item.classBand}
                  </span>
                </div>

                <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                  {item.subject}
                  {item.year ? ` • ${item.year}` : ""}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  {item.url.endsWith(".pdf") ? (
                    <>
                      <FileText className="h-3.5 w-3.5" /> Open PDF
                    </>
                  ) : (
                    <>
                      <Globe className="h-3.5 w-3.5" /> Open Portal
                    </>
                  )}
                  <ExternalLink className="h-3 w-3" />
                </a>

                {item.markingSchemeUrl && (
                  <a
                    href={item.markingSchemeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> Marking Scheme
                  </a>
                )}

                <Link
                  href={`/tutor?subject=${encodeURIComponent(
                    item.subject.includes("All") || item.subject.includes("Dedicated") ? "General Studies" : item.subject
                  )}&prompt=${encodeURIComponent(
                    `Explain key topics and exam strategy for ${item.title} (${item.classBand}).`
                  )}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Bot className="h-3.5 w-3.5 text-indigo-600" /> Ask AI
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Helpful Tip Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>
              <strong>Pro Tip:</strong> Download any CBSE Sample Paper or NCERT Exemplar PDF from above and upload it in{" "}
              <Link href="/materials" className="underline font-semibold">Study Materials</Link> or{" "}
              <Link href="/tutor" className="underline font-semibold">AI Study Tutor</Link> to get instant step-by-step solutions and summary notes!
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
