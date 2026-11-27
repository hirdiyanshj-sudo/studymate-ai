import { callConfiguredLLM } from "@/lib/ai/provider";
import type { QuestionItem, RubricStep } from "@/types";

export interface RubricEvaluationBreakdown {
  step: string;
  maxMarks: number;
  awardedMarks: number;
  reason: string;
}

export interface AdvancedEvaluationResult {
  isCorrect: boolean;
  marksAwarded: number;
  maxMarks: number;
  feedback: string;
  deductionReason: string;
  missingConcepts: string[];
  modelAnswer: string;
  rubricBreakdown: RubricEvaluationBreakdown[];
  needsManualReview: boolean;
}

const UNIT_ALIASES: Record<string, string[]> = {
  n: ["n", "newton", "newtons"],
  j: ["j", "joule", "joules"],
  pa: ["pa", "pascal", "pascals", "n/m2", "n/m^2"],
  w: ["w", "watt", "watts"],
  v: ["v", "volt", "volts"],
  a: ["a", "amp", "ampere", "amperes"],
  m: ["m", "meter", "meters", "metre", "metres"],
  cm: ["cm", "centimeter", "centimeters"],
  km: ["km", "kilometer", "kilometers"],
  s: ["s", "sec", "second", "seconds"],
  kg: ["kg", "kilogram", "kilograms"],
  g: ["g", "gram", "grams"],
  "m/s": ["m/s", "ms-1", "m s-1"],
  "m/s2": ["m/s2", "m/s^2", "ms-2"],
  "km/h": ["km/h", "kmph", "km/hr"],
  hz: ["hz", "hertz"],
  ohm: ["ohm", "ohms", "ω"],
};

function parseNumericAndUnit(raw: string): { num: number | null; unit: string } {
  const s = raw.trim().replace(/,/g, "");
  // Handle simple fractions like "3/4" or "-5/2"
  const fracMatch = s.match(/^([-+]?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)(.*)$/);
  if (fracMatch) {
    const den = parseFloat(fracMatch[2]);
    if (den !== 0) {
      return {
        num: parseFloat(fracMatch[1]) / den,
        unit: fracMatch[3].trim().toLowerCase(),
      };
    }
  }
  const numMatch = s.match(/^([-+]?\d*\.?\d+)(.*)$/);
  if (numMatch) {
    const parsed = parseFloat(numMatch[1]);
    return {
      num: Number.isNaN(parsed) ? null : parsed,
      unit: numMatch[2].trim().toLowerCase(),
    };
  }
  return { num: null, unit: "" };
}

function unitsEquivalent(expectedUnit: string, givenUnit: string): boolean {
  if (!expectedUnit) return true;
  if (!givenUnit) return false;
  const e = expectedUnit.toLowerCase().replace(/\s+/g, "");
  const g = givenUnit.toLowerCase().replace(/\s+/g, "");
  if (e === g) return true;
  for (const aliases of Object.values(UNIT_ALIASES)) {
    if (aliases.includes(e) && aliases.includes(g)) return true;
  }
  return false;
}

export async function evaluateAnswerAdvanced(params: {
  question: QuestionItem;
  submittedAnswer: unknown;
}): Promise<AdvancedEvaluationResult> {
  const q = params.question;
  const maxMarks = q.marks || 1;
  const modelAnswer =
    q.model_answer ||
    (Array.isArray(q.correct_answer) ? q.correct_answer.join(", ") : String(q.correct_answer));

  // 1. MCQ / Assertion-Reason
  if (q.question_type === "mcq" || q.question_type === "assertion_reason") {
    const correct = String(q.correct_answer).trim().toLowerCase();
    const given = String(params.submittedAnswer ?? "").trim().toLowerCase();
    const isCorrect = Boolean(given) && given === correct;
    return {
      isCorrect,
      marksAwarded: isCorrect ? maxMarks : 0,
      maxMarks,
      feedback: isCorrect
        ? `Correct! ${q.explanation}`
        : `Incorrect. Expected "${q.correct_answer}". ${q.explanation}`,
      deductionReason: isCorrect ? "None — full marks awarded." : "Selected incorrect option.",
      missingConcepts: isCorrect ? [] : [q.topic_name],
      modelAnswer,
      rubricBreakdown: [
        {
          step: "Option Selection",
          maxMarks,
          awardedMarks: isCorrect ? maxMarks : 0,
          reason: isCorrect ? "Exact match" : `Expected: ${q.correct_answer}`,
        },
      ],
      needsManualReview: false,
    };
  }

  // 2. MSQ (Partial marking supported!)
  if (q.question_type === "msq") {
    const expected = Array.isArray(q.correct_answer)
      ? q.correct_answer.map((v) => String(v).trim().toLowerCase())
      : [String(q.correct_answer).trim().toLowerCase()];
    const given = Array.isArray(params.submittedAnswer)
      ? params.submittedAnswer.map((v) => String(v).trim().toLowerCase())
      : [];

    const rightPicks = given.filter((g) => expected.includes(g)).length;
    const wrongPicks = given.filter((g) => !expected.includes(g)).length;
    const exactMatch = rightPicks === expected.length && wrongPicks === 0;
    const partialRatio =
      wrongPicks === 0 && expected.length > 0 ? rightPicks / expected.length : Math.max(0, (rightPicks - wrongPicks) / expected.length);
    const marksAwarded = exactMatch
      ? maxMarks
      : Number((Math.max(0, partialRatio) * maxMarks).toFixed(2));

    return {
      isCorrect: exactMatch,
      marksAwarded,
      maxMarks,
      feedback: exactMatch
        ? `All correct options selected! ${q.explanation}`
        : `Partial/incomplete selection (${rightPicks}/${expected.length} correct, ${wrongPicks} incorrect). Expected: ${modelAnswer}. ${q.explanation}`,
      deductionReason: exactMatch
        ? "None — full marks awarded."
        : wrongPicks > 0
        ? `Deducted for ${wrongPicks} incorrect option(s) selected.`
        : `Missed ${expected.length - rightPicks} correct option(s).`,
      missingConcepts: exactMatch ? [] : [q.topic_name],
      modelAnswer,
      rubricBreakdown: [
        {
          step: "Correct Options Identified",
          maxMarks,
          awardedMarks: marksAwarded,
          reason: `${rightPicks}/${expected.length} right, ${wrongPicks} wrong`,
        },
      ],
      needsManualReview: false,
    };
  }

  // 3. Numerical (Fraction/Decimal equivalence + Unit checking + Step-wise partial credit)
  if (q.question_type === "numerical") {
    const exp = parseNumericAndUnit(String(q.correct_answer));
    const giv = parseNumericAndUnit(String(params.submittedAnswer ?? ""));
    if (exp.num === null || giv.num === null) {
      return {
        isCorrect: false,
        marksAwarded: 0,
        maxMarks,
        feedback: `Invalid or missing numerical answer. Expected ${modelAnswer}. ${q.explanation}`,
        deductionReason: "No valid numeric value supplied.",
        missingConcepts: [q.topic_name],
        modelAnswer,
        rubricBreakdown: [
          { step: "Numeric Evaluation", maxMarks, awardedMarks: 0, reason: "Missing/non-numeric response" },
        ],
        needsManualReview: false,
      };
    }

    const tolerance = Math.max(0.01, Math.abs(exp.num) * 0.02);
    const numOk = Math.abs(exp.num - giv.num) <= tolerance;
    const unitOk = !exp.unit || !giv.unit ? true : unitsEquivalent(exp.unit, giv.unit);
    const explicitUnitMissing = Boolean(exp.unit && !giv.unit);

    let marksAwarded = 0;
    let deductionReason = "None — full marks awarded.";
    if (numOk && unitOk && !explicitUnitMissing) {
      marksAwarded = maxMarks;
    } else if (numOk && (explicitUnitMissing || !unitOk)) {
      // Partial mark deduction for missing/wrong SI unit
      marksAwarded = Number((maxMarks * 0.75).toFixed(2));
      deductionReason = explicitUnitMissing
        ? `Numeric value is correct, but expected unit "${exp.unit}" was omitted (-25%).`
        : `Numeric value is correct, but unit "${giv.unit}" does not match expected "${exp.unit}" (-25%).`;
    } else {
      deductionReason = `Computed ${giv.num}, expected ${exp.num}${exp.unit ? ` ${exp.unit}` : ""}.`;
    }

    const isCorrect = numOk && unitOk && !explicitUnitMissing;
    return {
      isCorrect,
      marksAwarded,
      maxMarks,
      feedback: isCorrect
        ? `Accurate numerical answer! ${q.explanation}`
        : `${deductionReason} ${q.explanation}`,
      deductionReason,
      missingConcepts: isCorrect ? [] : [q.topic_name],
      modelAnswer,
      rubricBreakdown: [
        {
          step: "Numerical Value",
          maxMarks: Number((maxMarks * 0.75).toFixed(2)),
          awardedMarks: numOk ? Number((maxMarks * 0.75).toFixed(2)) : 0,
          reason: numOk ? "Within tolerance" : `Expected ${exp.num}`,
        },
        {
          step: "Units & Representation",
          maxMarks: Number((maxMarks * 0.25).toFixed(2)),
          awardedMarks: numOk && unitOk && !explicitUnitMissing ? Number((maxMarks * 0.25).toFixed(2)) : 0,
          reason: !exp.unit ? "Dimensionless" : unitOk && !explicitUnitMissing ? `Unit "${exp.unit}" verified` : deductionReason,
        },
      ],
      needsManualReview: false,
    };
  }

  // 4. Subjective / Competency / Case-Study / Short & Long Answers (Step-wise Rubric + AI Grading)
  const givenText = String(params.submittedAnswer ?? "").trim();
  if (!givenText) {
    return {
      isCorrect: false,
      marksAwarded: 0,
      maxMarks,
      feedback: `No answer submitted. Model solution: ${modelAnswer}`,
      deductionReason: "Blank response.",
      missingConcepts: [q.topic_name],
      modelAnswer,
      rubricBreakdown: [],
      needsManualReview: false,
    };
  }

  const rubricSteps: RubricStep[] =
    Array.isArray(q.rubric) && q.rubric.length > 0
      ? q.rubric
      : [
          { step: "Core Concept / Definition", marks: Math.max(1, Math.round(maxMarks * 0.5)) },
          {
            step: "Reasoning / Formula / Example",
            marks: Math.max(0, maxMarks - Math.max(1, Math.round(maxMarks * 0.5))),
          },
        ].filter((s) => s.marks > 0);

  const llm = await callConfiguredLLM(
    [
      {
        role: "system",
        content: `You are an expert CBSE step-wise examiner for ${q.subject_name} (${q.class_level || "School"}).
Grade the student's answer strictly against the marking rubric and model answer.
Return JSON ONLY with keys:
- "marksAwarded": number (0 to ${maxMarks})
- "isCorrect": boolean
- "feedback": string (constructive, clear)
- "deductionReason": string (exact reason for any marks deducted, or "None — full marks awarded.")
- "missingConcepts": string[]
- "needsManualReview": boolean (true if handwriting/ambiguity/borderline reasoning merits human review)
- "rubricBreakdown": [{"step": string, "maxMarks": number, "awardedMarks": number, "reason": string}]`,
      },
      {
        role: "user",
        content: `Question (${maxMarks} marks): ${q.prompt}
Model Answer: ${modelAnswer}
Marking Rubric: ${JSON.stringify(rubricSteps)}
Student Answer: ${givenText}`,
      },
    ],
    { jsonMode: true, temperature: 0.15, maxTokens: 700 }
  );

  if (llm && !llm.usedFallback && llm.text) {
    try {
      const cleaned = llm.text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
      const parsed = JSON.parse(cleaned.slice(cleaned.indexOf("{"), cleaned.lastIndexOf("}") + 1));
      if (typeof parsed.marksAwarded === "number") {
        const clamped = Math.min(maxMarks, Math.max(0, Number(parsed.marksAwarded)));
        return {
          isCorrect: Boolean(parsed.isCorrect ?? clamped >= maxMarks * 0.6),
          marksAwarded: Number(clamped.toFixed(2)),
          maxMarks,
          feedback: String(parsed.feedback || q.explanation),
          deductionReason: String(
            parsed.deductionReason ||
              (clamped >= maxMarks ? "None — full marks awarded." : "Partial concept or step missing.")
          ),
          missingConcepts: Array.isArray(parsed.missingConcepts) ? parsed.missingConcepts.map(String) : [],
          modelAnswer,
          rubricBreakdown: Array.isArray(parsed.rubricBreakdown) ? parsed.rubricBreakdown : [],
          needsManualReview: Boolean(parsed.needsManualReview ?? (clamped > 0 && clamped < maxMarks)),
        };
      }
    } catch {
      // fall back to rubric keyword scoring
    }
  }

  // Deterministic step-wise rubric scoring fallback (marks uncertain subjective answers for optional manual review)
  const ansLower = givenText.toLowerCase();
  const refWords = modelAnswer
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 3);
  const matchedWords = refWords.filter((w) => ansLower.includes(w));
  const coverage = refWords.length > 0 ? Math.min(1, matchedWords.length / Math.max(3, Math.ceil(refWords.length * 0.5))) : 0.65;

  const rubricBreakdown: RubricEvaluationBreakdown[] = rubricSteps.map((step) => {
    const stepKeywords = step.keywords?.length
      ? step.keywords
      : step.step.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const stepRatio =
      stepKeywords.length > 0
        ? Math.min(1, (stepKeywords.filter((kw) => ansLower.includes(kw.toLowerCase())).length + coverage) / 1.5)
        : coverage;
    const awarded = Number((Math.min(1, stepRatio) * step.marks).toFixed(2));
    return {
      step: step.step,
      maxMarks: step.marks,
      awardedMarks: awarded,
      reason: awarded >= step.marks * 0.8 ? "Key points addressed" : "Missing full explanation or terminology",
    };
  });

  const marksAwarded = Math.min(
    maxMarks,
    Number(rubricBreakdown.reduce((s, r) => s + r.awardedMarks, 0).toFixed(2))
  );
  const isCorrect = marksAwarded >= maxMarks * 0.6;
  const missing = refWords.filter((w) => !ansLower.includes(w)).slice(0, 4);

  return {
    isCorrect,
    marksAwarded,
    maxMarks,
    feedback: `${isCorrect ? "Good conceptual coverage." : "Incomplete conceptual coverage."} Model answer: ${modelAnswer}`,
    deductionReason:
      marksAwarded >= maxMarks
        ? "None — full marks awarded."
        : `Missing expected key points/terminology (${missing.join(", ") || q.topic_name}).`,
    missingConcepts: missing.length > 0 ? missing : isCorrect ? [] : [q.topic_name],
    modelAnswer,
    rubricBreakdown,
    needsManualReview: true,
  };
}
