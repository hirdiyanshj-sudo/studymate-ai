"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, Filter, HelpCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import { SCHOOL_CLASSES, formatClassLabel } from "@/lib/classes";
import type { QuestionItem } from "@/types";

export default function QuestionBankPage() {
  const { subjects } = useApp();
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [classLevel, setClassLevel] = useState("All Classes");
  const [subject, setSubject] = useState("All Subjects");
  const [difficulty, setDifficulty] = useState("mixed");
  const [questionType, setQuestionType] = useState("");
  const [origin, setOrigin] = useState("");
  const [topicQuery, setTopicQuery] = useState("");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (classLevel !== "All Classes") qs.set("class_level", classLevel);
      if (subject !== "All Subjects") qs.set("subject", subject);
      if (difficulty !== "mixed") qs.set("difficulty", difficulty);
      if (questionType) qs.set("question_type", questionType);
      if (origin) qs.set("origin", origin);
      if (topicQuery.trim()) qs.set("topic", topicQuery.trim());
      const res = await fetch(`/api/question-bank?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setQuestions(data.questions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [classLevel, subject, difficulty, questionType, origin, topicQuery]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  return (
    <AppShell
      title="CBSE Question Bank (Classes 1–12)"
      subtitle="Verified official, competency, case-study, assertion-reason, numerical, MCQ & subjective questions"
    >
      <div className="space-y-5">
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-6">
          <select
            value={classLevel}
            onChange={(e) => setClassLevel(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="All Classes">All Classes</option>
            {SCHOOL_CLASSES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>

          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="All Subjects">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </select>

          <select
            value={questionType}
            onChange={(e) => setQuestionType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Question Types</option>
            <option value="mcq">MCQ</option>
            <option value="msq">Multiple-Select (MSQ)</option>
            <option value="assertion_reason">Assertion &amp; Reason</option>
            <option value="case_study">Case-Study</option>
            <option value="competency">Competency-Based</option>
            <option value="numerical">Numerical</option>
            <option value="short_answer">Short Answer</option>
            <option value="long_answer">Long Answer</option>
          </select>

          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="mixed">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <select
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">All Origins</option>
            <option value="official">Official CBSE / NCERT</option>
            <option value="verified_imported">Verified Imported</option>
            <option value="ai_generated">AI-Generated</option>
          </select>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={topicQuery}
              onChange={(e) => setTopicQuery(e.target.value)}
              placeholder="Topic keyword…"
              className="w-full bg-transparent text-xs outline-none"
            />
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-xs text-slate-400">Loading verified questions…</p>
        ) : questions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
            <HelpCircle className="mx-auto mb-2 h-8 w-8 text-slate-400" />
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              No verified questions match these filters yet.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((q, idx) => {
              const shown = Boolean(revealedIds[q.id]);
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        #{idx + 1} • {q.question_type.replace("_", " ").toUpperCase()}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium dark:bg-slate-800">
                        {formatClassLabel(q.class_level || "All Classes")} • {q.subject_name} • {q.topic_name}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          q.question_origin === "official"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : q.question_origin === "verified_imported"
                            ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                        }`}
                      >
                        {(q.question_origin || "verified_imported").replace("_", " ")}
                      </span>
                    </div>
                    <span className="font-semibold text-slate-500">
                      {q.difficulty} • {q.marks} Marks
                    </span>
                  </div>

                  <p className="mt-3 whitespace-pre-line text-sm font-medium text-slate-900 dark:text-white">
                    {q.prompt}
                  </p>

                  {Array.isArray(q.options) && q.options.length > 0 && (
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => (
                        <li
                          key={opt}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-300"
                        >
                          {opt}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">
                      Source: {q.source_reference || "CBSE Verified Repository"}
                    </span>
                    <button
                      onClick={() => setRevealedIds((p) => ({ ...p, [q.id]: !p[q.id] }))}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {shown ? "Hide Answer & Rubric" : "View Answer & Rubric"}
                    </button>
                  </div>

                  {shown && (
                    <div className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-xs dark:border-emerald-900 dark:bg-emerald-950/20">
                      <p className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" /> Correct Answer:{" "}
                        {Array.isArray(q.correct_answer) ? q.correct_answer.join(", ") : String(q.correct_answer)}
                      </p>
                      <p className="text-slate-700 dark:text-slate-200">
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                      {q.model_answer && q.model_answer !== q.explanation && (
                        <p className="text-slate-700 dark:text-slate-200">
                          <strong>Model Answer:</strong> {q.model_answer}
                        </p>
                      )}
                      {Array.isArray(q.rubric) && q.rubric.length > 0 && (
                        <div>
                          <strong>CBSE Step-Wise Rubric:</strong>
                          <ul className="mt-1 list-disc pl-5">
                            {q.rubric.map((r, rIdx) => (
                              <li key={rIdx}>
                                {r.step} ({r.marks} marks)
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
