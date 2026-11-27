"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import { formatClassLabel, SCHOOL_CLASSES } from "@/lib/classes";
import type { DifficultyLevel, QuizAttempt, QuizItem } from "@/types";

export default function QuizzesPage() {
  const { subjects } = useApp();
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [modeFilter, setModeFilter] = useState("all");
  const [classFilter, setClassFilter] = useState("all");
  const [diffFilter, setDiffFilter] = useState("all");

  // Generator state
  const [showBuilder, setShowBuilder] = useState(false);
  const [genClassLevel, setGenClassLevel] = useState("Class 10");
  const [genSubject, setGenSubject] = useState("Mathematics");
  const [genTopic, setGenTopic] = useState("Derivatives & Limits");
  const [genMode, setGenMode] = useState<QuizItem["quiz_mode"]>("ai_generated");
  const [genDiff, setGenDiff] = useState<DifficultyLevel>("medium");
  const [genCount, setGenCount] = useState(5);
  const [genTimed, setGenTimed] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Active quiz state
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ attempt: QuizAttempt; results: any[] } | null>(null);

  const loadQuizzes = useCallback(async () => {
    const res = await fetch("/api/quizzes");
    if (res.ok) {
      const data = await res.json();
      setQuizzes(data.quizzes ?? []);
      setAttempts(data.attempts ?? []);
    }
  }, []);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const submitQuiz = useCallback(async () => {
    if (!activeQuiz || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/quizzes/${activeQuiz.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, timeTakenSeconds: elapsedSeconds }),
      });
      if (res.ok) {
        const data = await res.json();
        setResult(data);
        setActiveQuiz(null);
        await loadQuizzes();
      }
    } finally {
      setSubmitting(false);
    }
  }, [activeQuiz, answers, elapsedSeconds, loadQuizzes, submitting]);

  // Quiz timer (counts elapsed seconds and auto-submits if timed limit reached)
  useEffect(() => {
    if (!activeQuiz) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (activeQuiz.time_limit_seconds > 0 && next >= activeQuiz.time_limit_seconds) {
          submitQuiz();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeQuiz, submitQuiz]);

  async function startQuiz(quizId: string) {
    setResult(null);
    const res = await fetch(`/api/quizzes/${quizId}`);
    if (res.ok) {
      const data = await res.json();
      setActiveQuiz(data.quiz);
      setQuestions(data.questions ?? []);
      setAnswers({});
      setElapsedSeconds(0);
    }
  }

  async function startRandomQuiz() {
    if (quizzes.length === 0) return;
    const pick = quizzes[Math.floor(Math.random() * quizzes.length)];
    await startQuiz(pick.id);
  }

  async function handleGenerateQuiz(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_name: genSubject,
          class_level: genClassLevel,
          topic_name: genTopic,
          quiz_mode: genMode,
          difficulty: genDiff,
          total_questions: genCount,
          timed: genTimed,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setShowBuilder(false);
        await loadQuizzes();
        if (data.quiz?.id) {
          await startQuiz(data.quiz.id);
        }
      }
    } finally {
      setGenerating(false);
    }
  }

  const filtered = quizzes.filter(
    (q) =>
      (modeFilter === "all" || q.quiz_mode === modeFilter) &&
      (classFilter === "all" || q.class_level === classFilter) &&
      (diffFilter === "all" || q.difficulty === diffFilter)
  );

  return (
    <AppShell
      title="Interactive Quizzes"
      subtitle="Daily sprints, topic checks, timed quizzes, unlimited practice & AI-generated quizzes"
    >
      {activeQuiz ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-white px-5 py-4 dark:border-indigo-900 dark:bg-slate-900">
            <div>
              <h2 className="text-base font-bold">{activeQuiz.title}</h2>
              <p className="text-xs text-slate-500">
                {activeQuiz.subject_name} • {questions.length} Questions •{" "}
                {activeQuiz.time_limit_seconds > 0 ? "Timed Quiz" : "Unlimited Practice"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                <Clock className="h-3.5 w-3.5" />
                {activeQuiz.time_limit_seconds > 0
                  ? `${Math.max(0, activeQuiz.time_limit_seconds - elapsedSeconds)}s left`
                  : `${elapsedSeconds}s elapsed`}
              </span>
              <button
                onClick={submitQuiz}
                disabled={submitting}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? "Scoring…" : "Finish & Submit"}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="mb-1 text-xs font-semibold uppercase text-indigo-600">
                  Question {idx + 1} • {q.topic_name}
                </p>
                <p className="text-sm font-medium">{q.prompt}</p>
                <div className="mt-3 space-y-2">
                  {(q.options ?? []).map((opt: string) => (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${
                        answers[q.id] === opt
                          ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                          : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id] === opt}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : result ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-white p-6 dark:border-indigo-900 dark:bg-slate-900">
            <div>
              <p className="text-xs font-bold uppercase text-indigo-600">Quiz Summary</p>
              <h2 className="mt-1 text-2xl font-bold">
                {result.attempt.percentage}% ({result.attempt.score}/{result.attempt.max_score})
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Correct: {result.attempt.correct_count} • Incorrect: {result.attempt.incorrect_count} • Time Taken: {result.attempt.time_taken_seconds}s
              </p>
              {result.attempt.weak_topics.length > 0 && (
                <p className="mt-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  Topics requiring improvement: {result.attempt.weak_topics.join(", ")}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => startQuiz(result.attempt.quiz_id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retry Quiz
              </button>
              <button
                onClick={() => setResult(null)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                All Quizzes
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {result.results.map((r, i) => (
              <div
                key={r.questionId}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold">
                    Q{i + 1}. {r.prompt}
                  </p>
                  {r.isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-500" />
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  <strong>Your Answer:</strong> {String(r.submittedAnswer || "Unanswered")} •{" "}
                  <strong className="text-emerald-600 dark:text-emerald-400">Correct:</strong>{" "}
                  {String(r.correctAnswer)}
                </p>
                <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {r.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-indigo-300"
              >
                <option value="all">All (1st–12th Class)</option>
                {SCHOOL_CLASSES.map((cls) => (
                  <option key={cls.value} value={cls.value}>{cls.label}</option>
                ))}
              </select>
              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
              >
                <option value="all">All Quiz Modes</option>
                <option value="daily">Daily Quizzes</option>
                <option value="subject">Subject-wise</option>
                <option value="topic">Topic-wise</option>
                <option value="ai_generated">AI Generated</option>
                <option value="practice">Practice Mode</option>
              </select>
              <select
                value={diffFilter}
                onChange={(e) => setDiffFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                onClick={startRandomQuiz}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
              >
                <Shuffle className="h-3.5 w-3.5" /> Random Quiz
              </button>
              <button
                onClick={() => setShowBuilder((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Sparkles className="h-3.5 w-3.5" /> Create AI Quiz
              </button>
            </div>
          </div>

          {showBuilder && (
            <form
              onSubmit={handleGenerateQuiz}
              className="rounded-2xl border border-indigo-200 bg-white p-6 dark:border-indigo-900 dark:bg-slate-900"
            >
              <h2 className="text-base font-bold">Generate Custom Interactive Quiz</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-5">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Class (1–12)</label>
                  <select
                    value={genClassLevel}
                    onChange={(e) => setGenClassLevel(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {SCHOOL_CLASSES.map((cls) => (
                      <option key={cls.value} value={cls.value}>{cls.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Subject</label>
                  <select
                    value={genSubject}
                    onChange={(e) => setGenSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Topic</label>
                  <input
                    type="text"
                    required
                    value={genTopic}
                    onChange={(e) => setGenTopic(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Difficulty</label>
                  <select
                    value={genDiff}
                    onChange={(e) => setGenDiff(e.target.value as DifficultyLevel)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Questions &amp; Mode</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={3}
                      max={15}
                      value={genCount}
                      onChange={(e) => setGenCount(Number(e.target.value))}
                      className="w-1/2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                    <select
                      value={genMode}
                      onChange={(e) => setGenMode(e.target.value as any)}
                      className="w-1/2 rounded-xl border border-slate-300 bg-slate-50 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="ai_generated">AI Quiz</option>
                      <option value="timed">Timed</option>
                      <option value="practice">Practice</option>
                    </select>
                  </div>
                </div>
              </div>
              <label className="mt-3 inline-flex items-center gap-2 text-xs font-medium">
                <input type="checkbox" checked={genTimed} onChange={(e) => setGenTimed(e.target.checked)} />
                Enable Countdown Timer (unlimited practice when unchecked)
              </label>
              <div className="mt-4">
                <button
                  type="submit"
                  disabled={generating}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {generating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Generate &amp; Start Quiz
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((qz) => (
              <div
                key={qz.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase">
                    <div className="flex items-center gap-1.5">
                      {qz.class_level && qz.class_level !== "All Classes" && (
                        <span className="rounded bg-violet-50 px-2 py-0.5 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                          {formatClassLabel(qz.class_level)}
                        </span>
                      )}
                      <span className="rounded bg-indigo-50 px-2 py-0.5 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {qz.quiz_mode.replace("_", " ")}
                      </span>
                    </div>
                    <span className="text-slate-400">{qz.difficulty}</span>
                  </div>
                  <h3 className="mt-3 text-base font-bold">{qz.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {qz.subject_name} • {qz.total_questions} Questions •{" "}
                    {qz.time_limit_seconds > 0 ? `${Math.round(qz.time_limit_seconds / 60)}m timer` : "Unlimited"}
                  </p>
                </div>
                <button
                  onClick={() => startQuiz(qz.id)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Play className="h-3.5 w-3.5" /> Start Quiz
                </button>
              </div>
            ))}
          </div>

          {attempts.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                <HelpCircle className="h-4 w-4 text-indigo-600" />
                Recent Quiz Attempts
              </h3>
              <div className="space-y-2">
                {attempts.slice(0, 6).map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs dark:border-slate-800"
                  >
                    <div>
                      <p className="font-semibold">
                        {a.subject_name} — {a.topic_name}
                      </p>
                      <p className="text-slate-500">
                        {a.correct_count}/{a.correct_count + a.incorrect_count} correct •{" "}
                        {new Date(a.completed_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      {a.percentage}%
                    </span>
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
