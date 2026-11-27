"use client";

import React, { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import type { DashboardAnalytics } from "@/lib/analytics";
import type { QuizAttempt, TestAttempt } from "@/types";

export default function ReportsPage() {
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [testAttempts, setTestAttempts] = useState<TestAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics")
      .then((r) => r.json())
      .then((data) => {
        setAnalytics(data.analytics ?? null);
        setQuizAttempts(data.quizAttempts ?? []);
        setTestAttempts(data.testAttempts ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

  function exportReportMarkdown() {
    if (!analytics) return;
    const lines = [
      `# StudyMate AI — Academic Progress Report`,
      `Generated: ${new Date().toLocaleString()}`,
      ``,
      `## Key Metrics`,
      `- Total Quizzes Completed: ${analytics.totalQuizzesCompleted}`,
      `- Total Sample Tests Attempted: ${analytics.totalTestsAttempted}`,
      `- Average Quiz Score: ${analytics.averageQuizScore}%`,
      `- Average Sample Test Score: ${analytics.averageTestScore}%`,
      `- Highest Score: ${analytics.highestMarksPercent}% | Lowest Score: ${analytics.lowestMarksPercent}%`,
      `- Total Study Time: ${analytics.totalStudyHours} hours (${analytics.totalStudyMinutes} mins)`,
      `- Quiz Completion Rate: ${analytics.quizCompletionRate}%`,
      `- Revision Completion Rate: ${analytics.revisionCompletionRate}%`,
      ``,
      `## Subject Performance`,
      ...analytics.subjectPerformance.map(
        (s) => `- ${s.subject}: ${s.averageScore}% (${s.attempts} attempts, ${s.studyMinutes} mins studied)`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "studymate-progress-report.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell
      title="Progress Reports"
      subtitle="Comprehensive test history, subject accuracy, completion rates & downloadable summaries"
    >
      {loading || !analytics ? (
        <div className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap justify-end gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            >
              <Printer className="h-3.5 w-3.5" /> Print Report
            </button>
            <button
              onClick={exportReportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Download className="h-3.5 w-3.5" /> Export Report (.md)
            </button>
          </div>

          {/* 8 Comprehensive Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Total Tests & Quizzes", value: `${analytics.totalTestsAttempted + analytics.totalQuizzesCompleted}` },
              { label: "Average Marks (Quiz / Test)", value: `${analytics.averageQuizScore}% / ${analytics.averageTestScore}%` },
              { label: "Highest / Lowest Marks", value: `${analytics.highestMarksPercent}% / ${analytics.lowestMarksPercent}%` },
              { label: "Total Study Time", value: `${analytics.totalStudyHours} hrs` },
              { label: "Quiz Completion Rate", value: `${analytics.quizCompletionRate}%` },
              { label: "Revision Completion Rate", value: `${analytics.revisionCompletionRate}%` },
              { label: "Strongest Subject", value: analytics.strongestSubject },
              { label: "Focus Area", value: analytics.weakestSubject },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-[11px] font-semibold uppercase text-slate-500">{stat.label}</p>
                <p className="mt-1.5 truncate text-lg font-bold text-slate-900 dark:text-white">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {/* Subject-wise & Topic-wise Accuracy Table */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-bold">Subject-Wise Performance</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2">Subject</th>
                      <th className="py-2">Avg Marks</th>
                      <th className="py-2">Attempts</th>
                      <th className="py-2">Study Mins</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.subjectPerformance.map((s) => (
                      <tr key={s.subject} className="border-b border-slate-100 dark:border-slate-800/60">
                        <td className="py-2.5 font-semibold">{s.subject}</td>
                        <td className="py-2.5">{s.averageScore}%</td>
                        <td className="py-2.5">{s.attempts}</td>
                        <td className="py-2.5">{s.studyMinutes}m</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-bold">Topic-Wise Accuracy</h2>
              {analytics.topicProgress.length === 0 ? (
                <p className="text-xs text-slate-500">Complete quizzes or sample papers to track topic accuracy.</p>
              ) : (
                <div className="space-y-3">
                  {analytics.topicProgress.map((t, i) => (
                    <div key={i}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium">
                          {t.topic} <span className="text-slate-400">({t.subject})</span>
                        </span>
                        <span className="font-bold">{t.accuracy}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            t.accuracy >= 75 ? "bg-emerald-500" : t.accuracy >= 50 ? "bg-amber-500" : "bg-rose-500"
                          }`}
                          style={{ width: `${t.accuracy}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* All Attempts Log */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-bold">Detailed Assessment History</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2">Assessment</th>
                    <th className="py-2">Type</th>
                    <th className="py-2">Subject</th>
                    <th className="py-2">Score</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ...testAttempts.map((t) => ({
                      id: t.id,
                      title: t.title,
                      type: "Sample Paper",
                      subject: t.subject_name,
                      score: `${t.score}/${t.max_score} (${t.percentage}%)`,
                      date: t.started_at,
                    })),
                    ...quizAttempts.map((q) => ({
                      id: q.id,
                      title: `${q.subject_name}: ${q.topic_name}`,
                      type: "Quiz",
                      subject: q.subject_name,
                      score: `${q.score}/${q.max_score} (${q.percentage}%)`,
                      date: q.completed_at,
                    })),
                  ]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((row) => (
                      <tr key={row.id} className="border-b border-slate-100 dark:border-slate-800/60">
                        <td className="py-2.5 font-semibold">{row.title}</td>
                        <td className="py-2.5">{row.type}</td>
                        <td className="py-2.5">{row.subject}</td>
                        <td className="py-2.5 font-bold text-indigo-600 dark:text-indigo-400">{row.score}</td>
                        <td className="py-2.5 text-slate-500">{new Date(row.date).toLocaleDateString()}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
