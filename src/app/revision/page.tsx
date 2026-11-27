"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Brain,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";

export default function RevisionPage() {
  const { subjects } = useApp();
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [dueFlashcardsCount, setDueFlashcardsCount] = useState(0);
  const [history, setHistory] = useState<any[]>([]);
  const [customSubject, setCustomSubject] = useState("Mathematics");
  const [customTopic, setCustomTopic] = useState("Key Formulas & Edge Cases");
  const [building, setBuilding] = useState(false);

  // Active revision test runner
  const [activeQuiz, setActiveQuiz] = useState<any | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/revision");
    if (res.ok) {
      const data = await res.json();
      setRecommendations(data.recommendations ?? []);
      setIncorrectCount(data.incorrectCount ?? 0);
      setDueFlashcardsCount(data.dueFlashcardsCount ?? 0);
      setHistory(data.history ?? []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function launchRevision(revisionType: string, subjectName?: string, topicName?: string) {
    setBuilding(true);
    setResult(null);
    try {
      const res = await fetch("/api/revision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          revision_type: revisionType,
          subject_name: subjectName,
          topic_name: topicName,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActiveQuiz(data.quiz);
        setQuestions(data.questions ?? []);
        setAnswers({});
      }
    } finally {
      setBuilding(false);
    }
  }

  async function submitRevision() {
    if (!activeQuiz) return;
    const res = await fetch(`/api/quizzes/${activeQuiz.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, timeTakenSeconds: 120 }),
    });
    if (res.ok) {
      const data = await res.json();
      await fetch("/api/revision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete",
          subject_name: activeQuiz.subject_name,
          topic_name: activeQuiz.topic_name,
          revision_type: "daily",
          accuracy_percent: data.attempt.percentage,
          questions_count: questions.length,
        }),
      });
      setResult(data);
      setActiveQuiz(null);
      await loadData();
    }
  }

  return (
    <AppShell
      title="Revision Tests"
      subtitle="Spaced repetition, mistake-recovery tests & weak-topic reinforcement"
    >
      {activeQuiz ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-indigo-200 bg-white p-5 dark:border-indigo-900 dark:bg-slate-900">
            <div>
              <h2 className="text-base font-bold">{activeQuiz.title}</h2>
              <p className="text-xs text-slate-500">
                {activeQuiz.subject_name} • {questions.length} Targeted Questions
              </p>
            </div>
            <button
              onClick={submitRevision}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Submit Revision Test
            </button>
          </div>
          {questions.map((q, idx) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="mb-1 text-xs font-semibold text-indigo-600">
                Q{idx + 1} • {q.topic_name}
              </p>
              <p className="text-sm font-medium">{q.prompt}</p>
              {q.options?.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {q.options.map((opt: string) => (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${
                        answers[q.id] === opt
                          ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                          : "border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id] === opt}
                        onChange={() => setAnswers((p) => ({ ...p, [q.id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  value={answers[q.id] || ""}
                  onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                  placeholder="Enter your answer…"
                  className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              )}
            </div>
          ))}
        </div>
      ) : result ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-white p-6 dark:border-emerald-900 dark:bg-slate-900">
            <div>
              <p className="text-xs font-bold uppercase text-emerald-600">Revision Completed</p>
              <h2 className="mt-1 text-xl font-bold">
                Score: {result.attempt.percentage}% ({result.attempt.correct_count}/{result.attempt.correct_count + result.attempt.incorrect_count})
              </h2>
              <p className="text-xs text-slate-500">
                Spaced repetition interval updated automatically based on your accuracy.
              </p>
            </div>
            <button
              onClick={() => setResult(null)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Back to Revision Hub
            </button>
          </div>
          {result.results.map((r: any, i: number) => (
            <div key={r.questionId} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Q{i + 1}. {r.prompt}</p>
                {r.isCorrect ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-rose-500" />}
              </div>
              <p className="mt-1 text-xs text-slate-500">Expected: {String(r.correctAnswer)}</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{r.explanation}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Quick Cadence & Smart Triggers */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                type: "daily",
                title: "Daily Revision",
                desc: "5 focused questions on today's priority topics",
                icon: RefreshCw,
              },
              {
                type: "weekly",
                title: "Weekly Revision",
                desc: "7 cumulative questions across your recent study areas",
                icon: CalendarClock,
              },
              {
                type: "monthly",
                title: "Monthly Mock Review",
                desc: "10 timed questions for long-term retention check",
                icon: Brain,
              },
              {
                type: "incorrect_answers",
                title: "Missed Questions Drill",
                desc: `${incorrectCount} previously missed question(s) queued`,
                icon: AlertCircle,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.type}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-bold">{item.title}</h3>
                    <p className="mt-1 text-xs text-slate-500">{item.desc}</p>
                  </div>
                  <button
                    disabled={building}
                    onClick={() => launchRevision(item.type)}
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {building ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    Start Test
                  </button>
                </div>
              );
            })}
          </div>

          {/* AI Recommended Weak Topics + Custom Revision */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold">AI-Recommended Topics for Revision</h2>
              <p className="mb-4 text-xs text-slate-500">
                Detected automatically from quiz/test accuracy • {dueFlashcardsCount} flashcards also due
              </p>
              {recommendations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No weak topics flagged yet — take more quizzes or sample papers to generate personalized revision queues.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {recommendations.map((rec, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/70 bg-amber-50/40 p-3 dark:border-amber-900/40 dark:bg-amber-950/20"
                    >
                      <div>
                        <p className="text-xs font-bold">
                          {rec.topic} ({rec.subject})
                        </p>
                        <p className="text-[11px] text-slate-500">{rec.reason}</p>
                      </div>
                      <button
                        disabled={building}
                        onClick={() => launchRevision("weak_topics", rec.subject, rec.topic)}
                        className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Drill Topic
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-bold">Custom Revision Test</h2>
              <p className="mb-4 text-xs text-slate-500">
                Pick any subject and topic to reinforce before your exam
              </p>
              <div className="space-y-3">
                <select
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="Enter specific topic…"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  disabled={building}
                  onClick={() => launchRevision("custom", customSubject, customTopic)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Play className="h-3.5 w-3.5" /> Launch Custom Revision
                </button>
              </div>
            </div>
          </div>

          {/* Spaced Repetition Revision Log */}
          {history.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-sm font-bold">Spaced Repetition History</h3>
              <div className="space-y-2">
                {history.slice(0, 6).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2 text-xs dark:border-slate-800"
                  >
                    <div>
                      <p className="font-semibold">
                        {h.subject_name} — {h.topic_name}
                      </p>
                      <p className="text-slate-500">
                        Next spaced review: {new Date(h.next_review_at).toLocaleDateString()} (every {h.interval_days}d)
                      </p>
                    </div>
                    <span className="font-bold text-indigo-600">{h.accuracy_percent}%</span>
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
