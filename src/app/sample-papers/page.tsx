"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Play,
  Sparkles,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import { CBSE_OFFICIAL_PAPERS_AND_SYLLABI } from "@/lib/official-resources";
import { formatClassLabel, SCHOOL_CLASSES } from "@/lib/classes";
import type { DifficultyLevel, QuestionType, SamplePaper, TestAttempt } from "@/types";

interface SafeQuestion {
  id: string;
  subject_name: string;
  topic_name: string;
  question_type: QuestionType;
  difficulty: string;
  prompt: string;
  options: string[];
  marks: number;
}

export default function SamplePapersPage() {
  const { subjects } = useApp();
  const [papers, setPapers] = useState<SamplePaper[]>([]);
  const [attempts, setAttempts] = useState<TestAttempt[]>([]);
  const [filterType, setFilterType] = useState("all");
  const [filterOrigin, setFilterOrigin] = useState<"all" | "official" | "ai">("all");
  const [filterClass, setFilterClass] = useState("all");
  const [filterDifficulty, setFilterDifficulty] = useState("all");
  const [filterSubject, setFilterSubject] = useState("all");

  // Generator form state
  const [showGenerator, setShowGenerator] = useState(false);
  const [genClassLevel, setGenClassLevel] = useState("Class 10");
  const [genSubject, setGenSubject] = useState("Mathematics");
  const [genAcademicYear, setGenAcademicYear] = useState("2025-26");
  const [genChapter, setGenChapter] = useState("Complete Syllabus");
  const [genTopic, setGenTopic] = useState("Calculus & Matrices");
  const [genPaperType, setGenPaperType] = useState<SamplePaper["paper_type"]>("custom");
  const [genDifficulty, setGenDifficulty] = useState<DifficultyLevel>("medium");
  const [genCount, setGenCount] = useState(5);
  const [genDuration, setGenDuration] = useState(30);
  const [genMarks, setGenMarks] = useState(20);
  const [genFormats, setGenFormats] = useState<QuestionType[]>(["mcq", "msq", "numerical", "short_answer"]);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");
  const [reviewSentIds, setReviewSentIds] = useState<Record<string, boolean>>({});

  // Active Exam Runner state
  const [activePaper, setActivePaper] = useState<SamplePaper | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<TestAttempt | null>(null);
  const [questions, setQuestions] = useState<SafeQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [evalResult, setEvalResult] = useState<{
    attempt: TestAttempt;
    results: any[];
    analysis: any;
  } | null>(null);

  const loadPapers = useCallback(async () => {
    const res = await fetch("/api/sample-papers");
    if (res.ok) {
      const data = await res.json();
      setPapers(data.papers ?? []);
      setAttempts(data.attempts ?? []);
    }
  }, []);

  useEffect(() => {
    loadPapers();
  }, [loadPapers]);

  const submitExam = useCallback(async () => {
    if (!activePaper || !activeAttempt || submitting) return;
    setSubmitting(true);
    try {
      const timeTaken = Math.max(1, totalSeconds - secondsLeft);
      const res = await fetch(`/api/sample-papers/${activePaper.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: activeAttempt.id,
          answers,
          timeTakenSeconds: timeTaken,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setEvalResult(data);
        setActivePaper(null);
        setActiveAttempt(null);
        await loadPapers();
      }
    } finally {
      setSubmitting(false);
    }
  }, [activePaper, activeAttempt, answers, loadPapers, secondsLeft, submitting, totalSeconds]);

  // Live countdown timer with automatic submission at 0
  useEffect(() => {
    if (!activePaper || !activeAttempt) return;
    if (secondsLeft <= 0) {
      submitExam();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activePaper, activeAttempt, secondsLeft, submitExam]);

  async function startPaper(paperId: string) {
    setEvalResult(null);
    const res = await fetch(`/api/sample-papers/${paperId}/start`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setActivePaper(data.paper);
      setActiveAttempt(data.attempt);
      setQuestions(data.questions ?? []);
      setAnswers({});
      const secs = (data.paper.duration_minutes || 30) * 60;
      setSecondsLeft(secs);
      setTotalSeconds(secs);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (genFormats.length === 0) return;
    setGenerating(true);
    setGenError("");
    try {
      const res = await fetch("/api/sample-papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject_name: genSubject,
          class_level: genClassLevel,
          academic_year: genAcademicYear,
          chapter_name: genChapter,
          topic_name: genTopic,
          paper_type: genPaperType,
          difficulty: genDifficulty,
          question_count: genCount,
          duration_minutes: genDuration,
          total_marks: genMarks,
          formats: genFormats,
        }),
      });
      if (res.ok) {
        setShowGenerator(false);
        await loadPapers();
      } else {
        const data = await res.json();
        setGenError(data.error || "Unable to generate sample paper.");
      }
    } finally {
      setGenerating(false);
    }
  }

  async function requestManualReview(answerId: string) {
    const res = await fetch("/api/evaluation/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answerId }),
    });
    if (res.ok) {
      setReviewSentIds((p) => ({ ...p, [answerId]: true }));
    }
  }

  function toggleFormat(fmt: QuestionType) {
    setGenFormats((prev) =>
      prev.includes(fmt) ? prev.filter((f) => f !== fmt) : [...prev, fmt]
    );
  }

  function toggleMsqOption(qId: string, option: string) {
    const current = Array.isArray(answers[qId]) ? (answers[qId] as string[]) : [];
    const next = current.includes(option)
      ? current.filter((o) => o !== option)
      : [...current, option];
    setAnswers((prev) => ({ ...prev, [qId]: next }));
  }

  const fmtTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const filteredPapers = papers.filter(
    (p) =>
      (filterOrigin === "all" || (filterOrigin === "official" ? p.is_system : !p.is_system)) &&
      (filterType === "all" || p.paper_type === filterType) &&
      (filterClass === "all" || p.class_level === filterClass) &&
      (filterDifficulty === "all" || p.difficulty === filterDifficulty) &&
      (filterSubject === "all" || p.subject_name === filterSubject)
  );

  return (
    <AppShell
      title="Sample Test Papers"
      subtitle="Subject, university, school, competitive & AI-generated exam papers with timed auto-submission"
    >
      {/* Active Exam View */}
      {activePaper && activeAttempt ? (
        <div className="space-y-5">
          <div className="sticky top-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-white px-5 py-3.5 shadow-sm dark:border-indigo-900 dark:bg-slate-900">
            <div>
              <h2 className="text-base font-bold">{activePaper.title}</h2>
              <p className="text-xs text-slate-500">
                {activePaper.subject_name} • {questions.length} Questions • Total Marks: {activeAttempt.max_score}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold ${
                  secondsLeft < 120
                    ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                    : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                }`}
              >
                <Clock className="h-4 w-4" />
                {fmtTime(secondsLeft)}
              </div>
              <button
                onClick={submitExam}
                disabled={submitting}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? "Evaluating…" : "Submit Paper"}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold uppercase text-indigo-600 dark:text-indigo-400">
                    Q{idx + 1} • {q.question_type.replace("_", " ")} • {q.topic_name}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                    {q.marks} Marks
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">{q.prompt}</p>

                {(q.question_type === "mcq" || q.question_type === "assertion_reason") && (
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt) => (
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
                )}

                {q.question_type === "msq" && (
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt) => {
                      const selected = Array.isArray(answers[q.id]) && (answers[q.id] as string[]).includes(opt);
                      return (
                        <label
                          key={opt}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${
                            selected
                              ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                              : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleMsqOption(q.id, opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {q.question_type === "numerical" && (
                  <input
                    type="text"
                    value={String(answers[q.id] ?? "")}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Enter exact numerical answer…"
                    className="mt-3 w-full max-w-xs rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                )}

                {(q.question_type === "short_answer" ||
                  q.question_type === "long_answer" ||
                  q.question_type === "competency" ||
                  q.question_type === "case_study") && (
                  <textarea
                    rows={q.question_type === "long_answer" || q.question_type === "case_study" ? 5 : 3}
                    value={String(answers[q.id] ?? "")}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Write your detailed CBSE step-wise answer here…"
                    className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      ) : evalResult ? (
        /* Evaluation Report View */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-white p-6 dark:border-emerald-900 dark:bg-slate-900">
            <div>
              <p className="text-xs font-bold uppercase text-emerald-600">Evaluation Complete</p>
              <h2 className="mt-1 text-xl font-bold">{evalResult.attempt.title}</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Score: <strong>{evalResult.attempt.score} / {evalResult.attempt.max_score}</strong> ({evalResult.attempt.percentage}%) •{" "}
                {evalResult.attempt.correct_count} Correct, {evalResult.attempt.incorrect_count} Incorrect •{" "}
                Time: {Math.round(evalResult.attempt.time_taken_seconds / 60)}m {evalResult.attempt.time_taken_seconds % 60}s
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Export PDF Scorecard
              </button>
              <button
                onClick={() => setEvalResult(null)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Back to Papers
              </button>
            </div>
          </div>

          {evalResult.analysis?.recommendations?.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold">Performance Analysis &amp; Recommendations</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
                {evalResult.analysis.recommendations.map((rec: string, i: number) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            {evalResult.results.map((r, i) => (
              <div
                key={r.questionId}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold">
                    Q{i + 1}. {r.prompt}
                  </p>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      r.isCorrect
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                    }`}
                  >
                    {r.isCorrect ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                    {r.marksAwarded}/{r.maxMarks}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  <strong>Your Answer:</strong>{" "}
                  {Array.isArray(r.submittedAnswer)
                    ? r.submittedAnswer.join(", ")
                    : String(r.submittedAnswer || "Unanswered")}
                </p>
                <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                  <strong>Model / Expected Answer:</strong>{" "}
                  {r.modelAnswer || (Array.isArray(r.correctAnswer) ? r.correctAnswer.join(", ") : String(r.correctAnswer))}
                </p>
                {r.deductionReason && (
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                    <strong>Deduction Reason:</strong> {r.deductionReason}
                  </p>
                )}
                {Array.isArray(r.rubricBreakdown) && r.rubricBreakdown.length > 0 && (
                  <div className="mt-2 rounded-lg border border-slate-100 p-2.5 text-[11px] dark:border-slate-800">
                    <strong>Step-Wise Rubric:</strong>
                    <ul className="mt-1 space-y-0.5">
                      {r.rubricBreakdown.map((rb: any, idx: number) => (
                        <li key={idx}>
                          {rb.step}: {rb.awardedMarks}/{rb.maxMarks} ({rb.reason})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <strong>Solution / Feedback:</strong> {r.feedback}
                </p>
                {r.answerId && (!r.isCorrect || r.needsManualReview) && (
                  <div className="mt-2 flex justify-end">
                    <button
                      disabled={Boolean(reviewSentIds[r.answerId])}
                      onClick={() => requestManualReview(r.answerId)}
                      className="rounded-lg border border-amber-300 px-3 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-60 dark:border-amber-800 dark:text-amber-300"
                    >
                      {reviewSentIds[r.answerId] ? "Sent for Manual Review" : "Request Manual Review"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Paper Library + Generator */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                {(["all", "official", "ai"] as const).map((orig) => (
                  <button
                    key={orig}
                    onClick={() => setFilterOrigin(orig)}
                    className={`px-3 py-2 text-xs font-semibold ${
                      filterOrigin === orig
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    {orig === "all" ? "All Papers" : orig === "official" ? "Verified / Official" : "AI Generated"}
                  </button>
                ))}
              </div>
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-indigo-300"
              >
                <option value="all">All (1st–12th Class)</option>
                {SCHOOL_CLASSES.map((cls) => (
                  <option key={cls.value} value={cls.value}>{cls.label}</option>
                ))}
              </select>

              <select
                value={filterDifficulty}
                onChange={(e) => setFilterDifficulty(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>

              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
              >
                <option value="all">All Paper Categories</option>
                <option value="school">School Papers (1st–12th Class)</option>
                <option value="previous_year">Previous-Year Papers</option>
                <option value="competitive">Competitive &amp; Olympiad</option>
                <option value="custom">AI Custom Papers</option>
              </select>

              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
              >
                <option value="all">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setShowGenerator((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Sparkles className="h-4 w-4" />
              {showGenerator ? "Close AI Generator" : "Generate Custom AI Paper"}
            </button>
          </div>

          {showGenerator && (
            <form
              onSubmit={handleGenerate}
              className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs dark:border-indigo-900 dark:bg-slate-900"
            >
              <h2 className="text-base font-bold">AI Custom Sample Paper Builder</h2>
              {genError && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {genError}
                </div>
              )}
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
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
                  <label className="mb-1 block text-xs font-semibold">Academic Year</label>
                  <select
                    value={genAcademicYear}
                    onChange={(e) => setGenAcademicYear(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="2026-27">2026-27</option>
                    <option value="2025-26">2025-26</option>
                    <option value="2024-25">2024-25</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Chapter / Complete Syllabus</label>
                  <input
                    type="text"
                    value={genChapter}
                    onChange={(e) => setGenChapter(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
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
                  <label className="mb-1 block text-xs font-semibold">Topics</label>
                  <input
                    type="text"
                    required
                    value={genTopic}
                    onChange={(e) => setGenTopic(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Paper Category</label>
                  <select
                    value={genPaperType}
                    onChange={(e) => setGenPaperType(e.target.value as any)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="custom">Custom AI Paper</option>
                    <option value="university">University Exam</option>
                    <option value="school">School Exam</option>
                    <option value="competitive">Competitive Exam</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Difficulty</label>
                  <select
                    value={genDifficulty}
                    onChange={(e) => setGenDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                    <option value="mixed">Mixed</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Questions / Duration (mins)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={2}
                      max={15}
                      value={genCount}
                      onChange={(e) => setGenCount(Number(e.target.value))}
                      className="w-1/2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={genDuration}
                      onChange={(e) => setGenDuration(Number(e.target.value))}
                      className="w-1/2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Target Total Marks</label>
                  <input
                    type="number"
                    min={5}
                    max={200}
                    value={genMarks}
                    onChange={(e) => setGenMarks(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-semibold">Question Formats</label>
                <div className="flex flex-wrap gap-2">
                  {(["mcq", "msq", "assertion_reason", "case_study", "competency", "short_answer", "long_answer", "numerical"] as QuestionType[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => toggleFormat(fmt)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                        genFormats.includes(fmt)
                          ? "bg-indigo-600 text-white"
                          : "border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {fmt.replace("_", " ").toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={generating}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {generating && <Loader2 className="h-4 w-4 animate-spin" />}
                Generate Sample Paper
              </button>
            </form>
          )}

          {/* Paper Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {filteredPapers.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {p.class_level && p.class_level !== "All Classes" && (
                        <span className="rounded-lg bg-violet-50 px-2 py-0.5 text-[11px] font-bold text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                          {formatClassLabel(p.class_level)}
                        </span>
                      )}
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {p.paper_type.replace("_", " ")}
                      </span>
                    </div>
                    <span className="text-xs font-medium capitalize text-slate-500">
                      {p.difficulty} • {p.duration_minutes} mins
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">{p.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {p.subject_name} • {p.topic_name} • {p.total_marks} Marks ({p.question_count ?? 0} Questions)
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap gap-1">
                    {p.formats.map((f) => (
                      <span key={f} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        {f.replace("_", " ")}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => startPaper(p.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Play className="h-3.5 w-3.5" /> Start Exam
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Official CBSE Sample Papers & Marking Schemes Strip */}
          <div className="rounded-2xl border border-indigo-200 bg-white p-5 dark:border-indigo-900 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <Globe className="h-4 w-4 text-indigo-600" />
                  Official CBSE 2025–26 Sample Papers, Marking Schemes &amp; Previous-Year Archives
                </h3>
                <p className="text-xs text-slate-500">
                  Direct PDFs from cbseacademic.nic.in, cbse.gov.in &amp; NCERT Exemplar Problems
                </p>
              </div>
              <Link
                href="/resources"
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                View All CBSE / NCERT Portals →
              </Link>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {CBSE_OFFICIAL_PAPERS_AND_SYLLABI.filter((r) => r.category === "sample_papers")
                .slice(0, 6)
                .map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400">
                        {r.classBand} • {r.subject}
                      </span>
                      <p className="mt-0.5 text-xs font-semibold text-slate-900 dark:text-white">
                        {r.title}
                      </p>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                      >
                        SQP PDF <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      {r.markingSchemeUrl && (
                        <a
                          href={r.markingSchemeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                        >
                          Marking Scheme <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Past Sample Paper Attempts */}
          {attempts.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
                <FileText className="h-4 w-4 text-indigo-600" />
                Recent Sample Paper Results
              </h3>
              <div className="space-y-2">
                {attempts.slice(0, 6).map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs dark:border-slate-800"
                  >
                    <div>
                      <p className="font-semibold">{a.title}</p>
                      <p className="text-slate-500">
                        {a.subject_name} • {a.status} • {new Date(a.started_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {a.score}/{a.max_score} ({a.percentage}%)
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
