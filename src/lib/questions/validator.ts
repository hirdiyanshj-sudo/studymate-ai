import type { QuestionItem, QuestionType } from "@/types";

const BANNED_TEMPLATE_PHRASES = [
  "core invariant & governing relationship of",
  "unrelated heuristic with zero boundary constraints",
  "given linear scaling parameters",
  "boundary conditions directly influence the outcome",
  "operates by linking core variables under defined constraints",
];

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateQuestionItem(q: Partial<QuestionItem>): ValidationResult {
  const errors: string[] = [];
  const prompt = String(q.prompt || "").trim();
  if (prompt.length < 8) {
    errors.push("Question prompt must be at least 8 characters.");
  }

  const lowerAll = `${prompt} ${(q.options || []).join(" ")} ${String(q.correct_answer || "")}`.toLowerCase();
  for (const banned of BANNED_TEMPLATE_PHRASES) {
    if (lowerAll.includes(banned)) {
      errors.push("Rejected generic placeholder template question.");
      break;
    }
  }

  const qType = q.question_type as QuestionType;
  if (!["mcq", "msq", "short_answer", "long_answer", "numerical", "competency", "case_study", "assertion_reason"].includes(qType)) {
    errors.push(`Invalid question_type: ${qType}`);
  }

  if (qType === "mcq" || qType === "assertion_reason") {
    const opts = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : [];
    if (opts.length < 2) {
      errors.push("MCQ/Assertion-Reason questions require at least 2 options.");
    }
    if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) {
      errors.push("MCQ options contain duplicates.");
    }
    const ans = String(q.correct_answer ?? "").trim();
    if (!ans || !opts.some((o) => o.toLowerCase() === ans.toLowerCase())) {
      errors.push("Correct answer must match one of the provided options.");
    }
  }

  if (qType === "msq") {
    const opts = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : [];
    const ansArr = Array.isArray(q.correct_answer) ? q.correct_answer.map((a) => String(a).trim()) : [];
    if (opts.length < 3 || ansArr.length === 0) {
      errors.push("MSQ requires at least 3 options and 1+ correct answers.");
    }
    if (!ansArr.every((a) => opts.some((o) => o.toLowerCase() === a.toLowerCase()))) {
      errors.push("All MSQ correct answers must be present in options.");
    }
  }

  if (qType === "numerical") {
    const numMatch = String(q.correct_answer ?? "").match(/[-+]?\d*\.?\d+/);
    if (!numMatch || Number.isNaN(parseFloat(numMatch[0]))) {
      errors.push("Numerical question must have a valid numeric answer.");
    }
  }

  if (!String(q.explanation || "").trim() && !String(q.model_answer || "").trim()) {
    errors.push("Question must include an explanation or model answer.");
  }

  return { valid: errors.length === 0, errors };
}

export function filterValidQuestions<T extends Partial<QuestionItem>>(questions: T[]): {
  valid: T[];
  rejectedCount: number;
} {
  const valid: T[] = [];
  let rejectedCount = 0;
  for (const q of questions) {
    const res = validateQuestionItem(q);
    if (res.valid) valid.push(q);
    else rejectedCount += 1;
  }
  return { valid, rejectedCount };
}
