"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
} from "lucide-react";
import { useApp } from "@/context/AppContext";

const TEACHING_MODES = [
  { name: "Beginner Mode", desc: "Crystal-clear explanations using everyday analogies and simple language." },
  { name: "Detailed Mode", desc: "Deep conceptual intuition, derivations, code examples, and real-world applications." },
  { name: "Exam Mode", desc: "Structured answers formatted for 1st–12th school & CBSE board examinations." },
  { name: "Quick Revision", desc: "High-yield bullet notes, formula sheets, and rapid concept summaries." },
  { name: "Numerical Mode", desc: "Step-by-step calculations with formula substitution, units, and sanity checks." },
  { name: "Interactive Tutor", desc: "Guided Socratic Q&A coaching that verifies your understanding step by step." },
];

const FEATURES = [
  { icon: Bot, title: "Hybrid AI Study Tutor", desc: "Combines LLM general knowledge, RAG over your uploaded PDFs/DOCX/PPTX/images, and cited NCERT/academic references." },
  { icon: FileText, title: "1st–12th Sample Test Papers", desc: "Practice Easy, Medium & Hard school and CBSE board papers with countdown timers, auto-submit, and detailed solutions." },
  { icon: HelpCircle, title: "Interactive Quizzes", desc: "Daily, subject-wise, topic-wise, timed, and AI-generated quizzes with instant explanations." },
  { icon: RefreshCw, title: "Smart Revision Tests", desc: "Targeted tests generated from your previously missed answers, weak topics, and spaced repetition." },
  { icon: BarChart3, title: "6 Analytics Graphs & AI Analysis", desc: "Track improvement over time, subject radar, weak areas, and actionable study priorities." },
  { icon: BookOpen, title: "Notes & Study Materials", desc: "Upload lecture files to auto-generate summaries, formula sheets, key definitions, and Q&A." },
  { icon: Layers, title: "SM-2 Flashcards", desc: "3D flip cards with Known / Need Revision spaced-repetition scheduling." },
  { icon: Calendar, title: "AI Study Planner & Timer", desc: "Exam-date study schedules, daily goals, weekly calendar, and focus session timer." },
];

export default function LandingPage() {
  const { authenticated, theme, toggleTheme } = useApp();

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">StudyMate AI</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {authenticated ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/register"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-indigo-50/70 via-white to-white py-20 dark:border-slate-800 dark:from-indigo-950/30 dark:via-slate-950 dark:to-slate-950">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Hybrid LLM + Document RAG + Academic Analytics</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-6xl">
            Your Personal AI Tutor,{" "}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              Exam Coach &amp; Study Hub
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600 dark:text-slate-400">
            Built for 1st to 12th Class students and CBSE/NCERT exam prep. Ask doubts in 6 teaching modes, upload PDFs/PPTX/images, practise Easy/Medium/Hard sample papers, and close weak areas with AI self-analysis.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href={authenticated ? "/tutor" : "/auth/register"}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              {authenticated ? "Launch AI Tutor" : "Create Free Student Account"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Try Demo Student Account
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {["1st to 12th Class Curriculum", "Easy, Medium & Hard Papers", "CBSE, NCERT, DIKSHA & Exemplar Hub", "6 Interactive Analytics Charts"].map(
              (item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  {item}
                </span>
              )
            )}
          </div>
        </div>
      </section>

      {/* 6 Teaching Modes */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            6 Adaptive AI Teaching Modes
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Switch teaching style anytime depending on whether you are learning from scratch or cramming before finals.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEACHING_MODES.map((m) => (
            <div
              key={m.name}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
            >
              <span className="inline-block rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {m.name}
              </span>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{m.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Complete Ecosystem */}
      <section className="border-t border-slate-200 bg-slate-50/70 py-16 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Everything You Need to Learn, Practise &amp; Excel
            </h2>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{f.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        StudyMate AI — Full-Stack AI Educational Assistant • Built with Next.js, TypeScript, Recharts &amp; Supabase PostgreSQL
      </footer>
    </div>
  );
}
