"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import type { DashboardAnalytics } from "@/lib/analytics";
import type { ProgressReport } from "@/types";

const PIE_COLORS = ["#10b981", "#f43f5e"];

export default function SelfAnalysisPage() {
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [reports, setReports] = useState<ProgressReport[]>([]);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then((data) => {
        setAnalytics(data.analytics ?? null);
        setReports(data.reports ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  async function generateReport() {
    setGenerating(true);
    try {
      const res = await fetch("/api/analytics", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setReports((prev) => [data.report, ...prev]);
      }
    } finally {
      setGenerating(false);
    }
  }

  const latestReport = reports[0];

  return (
    <AppShell
      title="Self-Analysis & Visual Insights"
      subtitle="6 interactive performance graphs + AI-generated strengths, mistake patterns & study priorities"
    >
      {loading || !analytics ? (
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* AI-Generated Self-Analysis Banner & Report */}
          <div className="rounded-2xl border border-indigo-200 bg-white p-6 dark:border-indigo-900 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">AI-Generated Academic Self-Analysis</h2>
                <p className="text-xs text-slate-500">
                  Evaluates real database quiz/test scores, repeated mistakes, and study consistency
                </p>
              </div>
              <button
                onClick={generateReport}
                disabled={generating}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {latestReport ? "Regenerate AI Report" : "Generate AI Self-Analysis"}
              </button>
            </div>

            {latestReport ? (
              <div className="mt-5 space-y-4">
                <p className="rounded-xl bg-indigo-50/70 p-4 text-sm text-slate-800 dark:bg-indigo-950/40 dark:text-slate-200">
                  {latestReport.summary}
                </p>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl border border-emerald-200/70 p-4 dark:border-emerald-900/50">
                    <h3 className="text-xs font-bold uppercase text-emerald-600">Academic Strengths</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                      {latestReport.strengths.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-amber-200/70 p-4 dark:border-amber-900/50">
                    <h3 className="text-xs font-bold uppercase text-amber-600">Weak Subjects &amp; Topics</h3>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
                      {[...latestReport.weak_subjects, ...latestReport.weak_topics].map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-rose-200/70 p-4 dark:border-rose-900/50">
                    <h3 className="text-xs font-bold uppercase text-rose-600">Repeated Mistakes &amp; Consistency</h3>
                    <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {latestReport.consistency_note}
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-400">
                      {latestReport.repeated_mistakes.map((m, i) => <li key={i}>{m}</li>)}
                    </ul>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <h3 className="text-xs font-bold uppercase text-indigo-600">Recommended Study Priorities</h3>
                  <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-slate-700 dark:text-slate-300">
                    {latestReport.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                  </ol>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-500">
                Click &ldquo;Generate AI Self-Analysis&rdquo; to synthesize an actionable mentor report from your assessment history.
              </p>
            )}
          </div>

          {/* 6 Interactive Self-Analysis Graphs */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* 1. Line Chart – Performance improvement over time */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">1. Performance Improvement Over Time</h3>
              <p className="mb-3 text-xs text-slate-500">Chronological score trend across quizzes and sample tests</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.performanceOverTime}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="score" name="Score %" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Bar Chart – Subject-wise marks comparison */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">2. Subject-Wise Marks Comparison</h3>
              <p className="mb-3 text-xs text-slate-500">Average percentage scored per subject</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.subjectPerformance}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="averageScore" name="Avg Marks %" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3. Radar Chart – Knowledge level across different subjects */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">3. Knowledge Level Radar Across Subjects</h3>
              <p className="mb-3 text-xs text-slate-500">Balanced view of subject mastery &amp; study investment</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={analytics.subjectPerformance}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Radar name="Knowledge Level" dataKey="knowledgeLevel" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.4} />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. Doughnut Chart – Correct vs incorrect answers */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">4. Correct vs. Incorrect Answers</h3>
              <p className="mb-3 text-xs text-slate-500">Cumulative answer accuracy distribution</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.answerBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {analytics.answerBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 5. Area Chart – Daily and weekly study time */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">5. Daily &amp; Weekly Study Time</h3>
              <p className="mb-3 text-xs text-slate-500">Minutes studied over the past 7 days</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.dailyStudyTime}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="minutes" name="Minutes" stroke="#10b981" fill="#10b981" fillOpacity={0.25} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 6. Progress Chart – Topic completion & accuracy percentage */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">6. Topic Completion &amp; Accuracy Progress</h3>
              <p className="mb-3 text-xs text-slate-500">Mastery percentage by assessed topic</p>
              {analytics.topicProgress.length === 0 ? (
                <p className="py-16 text-center text-xs text-slate-400">
                  Attempt quizzes or sample papers to track topic mastery.
                </p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={analytics.topicProgress.slice(0, 8)}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <YAxis dataKey="topic" type="category" width={130} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="accuracy" name="Accuracy %" fill="#f59e0b" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* 7. CBSE Chapter Completion & Accuracy */}
          {analytics.chapterProgress && analytics.chapterProgress.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">Chapter Completion &amp; Accuracy Tracking</h3>
              <p className="mb-3 text-xs text-slate-500">Tracked automatically across sample papers and the CBSE Library</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {analytics.chapterProgress.slice(0, 9).map((ch, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-100 p-3 text-xs dark:border-slate-800">
                    <p className="font-semibold text-slate-900 dark:text-white">{ch.chapter_name}</p>
                    <p className="text-[11px] text-slate-500">{ch.class_level} • {ch.subject_name}</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full bg-indigo-600" style={{ width: `${ch.completion_percent}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {ch.completion_percent}% completed • {ch.accuracy_percent}% accuracy
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
