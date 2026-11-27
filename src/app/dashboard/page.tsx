"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
  RefreshCw,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import type { DashboardAnalytics } from "@/lib/analytics";
import type { StudyGoal } from "@/types";

export default function DashboardPage() {
  const { profile } = useApp();
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [goals, setGoals] = useState<StudyGoal[]>([]);
  const [dueCards, setDueCards] = useState(0);
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    try {
      const [aRes, pRes, fRes] = await Promise.all([
        fetch("/api/analytics"),
        fetch("/api/planner"),
        fetch("/api/flashcards"),
      ]);
      if (aRes.ok) {
        const aData = await aRes.json();
        setAnalytics(aData.analytics);
      }
      if (pRes.ok) {
        const pData = await pRes.json();
        setGoals(pData.goals ?? []);
      }
      if (fRes.ok) {
        const fData = await fRes.json();
        const nowIso = new Date().toISOString();
        const due = (fData.cards ?? []).filter(
          (c: any) => c.next_review_at <= nowIso || c.status === "need_revision"
        ).length;
        setDueCards(due);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function toggleGoal(goal: StudyGoal) {
    const next = !goal.is_completed;
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? { ...g, is_completed: next } : g)));
    await fetch("/api/planner", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: goal.id, is_completed: next }),
    });
  }

  async function addQuickGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    const res = await fetch("/api/planner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newGoalTitle.trim(),
        subject_name: profile?.subjects[0] || "General Studies",
        target_minutes: 45,
        scheduled_date: new Date().toISOString().slice(0, 10),
        goal_type: "daily",
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setGoals((prev) => [data.goal, ...prev]);
      setNewGoalTitle("");
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const dailyGoals = goals.filter((g) => g.scheduled_date === today || g.goal_type === "daily").slice(0, 5);
  const upcomingRevisions = goals.filter((g) => g.goal_type === "revision_reminder" && !g.is_completed).slice(0, 4);

  return (
    <AppShell
      title={`Welcome back, ${profile?.name?.split(" ")[0] || "Student"}`}
      subtitle={`${profile?.education_level || ""} • ${profile?.class_or_semester || ""} • Goal: ${profile?.exam_goals || ""}`}
    >
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Stat Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>TOTAL STUDY HOURS</span>
                <Clock className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {analytics?.totalStudyHours ?? 0} hrs
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {analytics?.totalStudyMinutes ?? 0} total minutes logged
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>QUIZZES &amp; AVG SCORE</span>
                <Award className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {analytics?.averageQuizScore ?? 0}%
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {analytics?.totalQuizzesCompleted ?? 0} quizzes • {analytics?.totalTestsAttempted ?? 0} sample papers
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>OVERALL PROGRESS</span>
                <TrendingUp className="h-4 w-4 text-violet-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {analytics?.overallProgressPercent ?? 0}%
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${analytics?.overallProgressPercent ?? 0}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>STUDY STREAK</span>
                <Flame className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {analytics?.studyStreak ?? 0} Days
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {dueCards} flashcards due for review
              </p>
            </div>
          </div>

          {/* Strength / Weakness + Quick Actions */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase text-emerald-600">Strongest Subject</p>
              <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                {analytics?.strongestSubject}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Keep momentum with harder sample papers &amp; timed sprints.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase text-rose-600">Weakest / Focus Subject</p>
              <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                {analytics?.weakestSubject}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Target weak areas with Revision Tests &amp; AI Tutor.
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white dark:border-indigo-900">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-100">
                  Instant Study Mentor
                </p>
                <p className="mt-1 text-base font-bold">
                  Stuck on a concept, formula, or code bug?
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/tutor"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  <Bot className="h-3.5 w-3.5" /> Ask AI Tutor
                </Link>
                <Link
                  href="/quizzes"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/40 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500/60"
                >
                  Take Daily Quiz <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Interactive Charts Row */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Weekly Study Time (Minutes / Day)
              </h2>
              <p className="mb-4 text-xs text-slate-500">Logged from focus timer, quizzes, and sample tests</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics?.dailyStudyTime ?? []}>
                    <defs>
                      <linearGradient id="studyColor" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="minutes" stroke="#4f46e5" fillOpacity={1} fill="url(#studyColor)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Subject-Wise Average Score (%)
              </h2>
              <p className="mb-4 text-xs text-slate-500">Combined quiz and sample test performance</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.subjectPerformance ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                    <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="averageScore" name="Avg Score %" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Bottom Grid: Goals, Recommended Weak Topics, Recent Activities */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Daily Learning Goals */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <Target className="h-4 w-4 text-indigo-600" />
                  Daily Learning Goals
                </h2>
                <Link href="/planner" className="text-xs font-medium text-indigo-600 hover:underline">
                  Planner
                </Link>
              </div>
              <form onSubmit={addQuickGoal} className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={newGoalTitle}
                  onChange={(e) => setNewGoalTitle(e.target.value)}
                  placeholder="Add a study goal…"
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-white hover:bg-indigo-700"
                  aria-label="Add goal"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </form>
              <div className="space-y-2">
                {dailyGoals.length === 0 ? (
                  <p className="text-xs text-slate-500">No daily goals added yet.</p>
                ) : (
                  dailyGoals.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => toggleGoal(g)}
                      className="flex w-full items-start gap-2.5 rounded-xl border border-slate-100 p-2.5 text-left transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                    >
                      {g.is_completed ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-medium ${g.is_completed ? "line-through text-slate-400" : ""}`}>
                          {g.title}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {g.subject_name} • {g.target_minutes}m
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Recommended Weak Topics & Upcoming Revisions */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Recommended Focus Topics
                </h2>
                <Link href="/revision" className="text-xs font-medium text-indigo-600 hover:underline">
                  Revise
                </Link>
              </div>
              <div className="space-y-2.5">
                {(analytics?.weakTopics ?? []).slice(0, 4).map((w, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-xl border border-amber-200/70 bg-amber-50/50 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/30"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">{w.topic}</p>
                      <p className="text-[11px] text-slate-500">
                        {w.subject} • {w.accuracy}% accuracy
                      </p>
                    </div>
                    <Link
                      href={`/tutor?subject=${encodeURIComponent(w.subject)}&prompt=${encodeURIComponent(`Teach me ${w.topic} in detail with examples.`)}`}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-600 shadow-xs hover:bg-indigo-50 dark:bg-slate-800 dark:text-indigo-300"
                    >
                      Study
                    </Link>
                  </div>
                ))}
                {(analytics?.weakTopics ?? []).length === 0 && (
                  <p className="text-xs text-slate-500">
                    Complete quizzes or sample papers so StudyMate AI can pinpoint topics needing attention.
                  </p>
                )}

                {upcomingRevisions.length > 0 && (
                  <div className="pt-2">
                    <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
                      <RefreshCw className="h-3 w-3" /> Upcoming Revision Tests
                    </p>
                    {upcomingRevisions.map((r) => (
                      <div key={r.id} className="flex items-center justify-between py-1 text-xs">
                        <span className="truncate font-medium">{r.title}</span>
                        <span className="text-[11px] text-slate-400">{r.scheduled_date}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Activities */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <BookOpen className="h-4 w-4 text-indigo-600" />
                  Recent Activity &amp; Chapters
                </h2>
                <Link href="/library" className="text-xs font-medium text-indigo-600 hover:underline">
                  CBSE Library
                </Link>
              </div>
              {(analytics?.chapterProgress ?? []).length > 0 && (
                <div className="mb-3 space-y-1.5 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Chapter Progress</p>
                  {(analytics?.chapterProgress ?? []).slice(0, 2).map((cp, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <span className="truncate font-medium">{cp.chapter_name}</span>
                      <span className="text-[11px] font-semibold text-indigo-600">{cp.accuracy_percent}%</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-2.5">
                {(analytics?.recentActivities ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Your recent quizzes, tests, and study sessions will appear here.
                  </p>
                ) : (
                  analytics?.recentActivities.map((act) => (
                    <div
                      key={act.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 p-2.5 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {act.title}
                        </p>
                        <p className="text-[11px] text-slate-500">{act.meta}</p>
                      </div>
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        {act.kind}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
