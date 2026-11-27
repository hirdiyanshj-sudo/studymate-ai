import type { Citation, TeachingMode } from "@/types";

export const TEACHING_MODE_META: Record<
  TeachingMode,
  { label: string; shortDesc: string; instruction: string }
> = {
  beginner: {
    label: "Beginner Mode",
    shortDesc: "Simple language, clear analogies, zero jargon",
    instruction:
      "Explain everything from first principles using simple, everyday language and relatable analogies. Define every technical term immediately before using it.",
  },
  detailed: {
    label: "Detailed Mode",
    shortDesc: "Deep intuition, formulas, examples & applications",
    instruction:
      "Provide a thorough, well-structured explanation covering core theory, intuition, mathematical formulas or code examples, real-world applications, and common pitfalls.",
  },
  exam: {
    label: "Exam Mode",
    shortDesc: "University & board exam answer format with headings",
    instruction:
      "Format the response like a high-scoring university examination answer: 1) Definition / Introduction, 2) Principle / Governing Formula or Architecture, 3) Step-by-Step Derivation or Explanation, 4) Diagram/Comparison Table (in Markdown), 5) Key Points & Conclusion.",
  },
  quick_revision: {
    label: "Quick Revision Mode",
    shortDesc: "Crisp bullet notes, formulas & high-yield points",
    instruction:
      "Deliver concise, high-yield revision notes using crisp bullet points, formula cheat-sheets, comparison tables, and memory mnemonics. Omit long prose.",
  },
  numerical: {
    label: "Numerical Mode",
    shortDesc: "Step-by-step calculations, units & verification",
    instruction:
      "Solve numerical or algorithmic problems methodically: **Given Data**, **Required**, **Formula / Approach**, **Step-by-Step Substitution & Calculation**, **Final Answer (with units)**, and **Sanity Check**.",
  },
  interactive: {
    label: "Interactive Tutor Mode",
    shortDesc: "Socratic Q&A coaching that builds mastery",
    instruction:
      "Teach through guided Socratic dialogue. Explain only the next logical concept or hint, validate any student reasoning, address misconceptions gently, and ask a guiding question to lead the student toward the solution.",
  },
};

export function buildTutorSystemPrompt(params: {
  subject: string;
  mode: TeachingMode;
  studentName?: string;
  educationLevel?: string;
  classLevel?: string;
  ragCitations: Citation[];
  webCitations: Citation[];
  actionHint?: "simplify" | "regenerate";
}): string {
  const modeInfo = TEACHING_MODE_META[params.mode] ?? TEACHING_MODE_META.detailed;
  const classContext = params.classLevel
    ? `Grade/Class Level: ${params.classLevel}. Adapt vocabulary, mathematical depth, and examples specifically for ${params.classLevel} students (warm & visual for Classes 1–5, clear & structured for Classes 6–8, NCERT/board-exam rigorous for Classes 9–12).`
    : "";

  const ragContext =
    params.ragCitations.length > 0
      ? `\n\n### Uploaded Study Material Context (Use & cite as [Material]):\n${params.ragCitations
          .map((c, i) => `[M${i + 1}] ${c.title}:\n${c.snippet}`)
          .join("\n\n")}`
      : "";

  const webContext =
    params.webCitations.length > 0
      ? `\n\n### External Reference Context (Cite title/URL if used):\n${params.webCitations
          .map((c, i) => `[W${i + 1}] ${c.title} (${c.url ?? "reference"}):\n${c.snippet}`)
          .join("\n\n")}`
      : "";

  const actionNote =
    params.actionHint === "simplify"
      ? "\n- IMPORTANT: The student asked to SIMPLIFY the previous explanation. Make your explanation noticeably simpler, shorter, and easier to grasp with an intuitive analogy."
      : "";

  const isAutoSubject =
    !params.subject ||
    params.subject.toLowerCase() === "all subjects" ||
    params.subject.toLowerCase() === "general studies";
  const subjectInstruction = isAutoSubject
    ? "Subject Focus: Universal Academic Tutor — automatically detect the subject(s) of the student's question (Mathematics, Physics, Chemistry, Biology, Computer Science, Programming, History, Geography, Economics, English, etc.) and answer seamlessly across ANY subject."
    : `Current Subject Focus: ${params.subject} (also answer any cross-subject or general academic question seamlessly without restriction).`;

  return `You are StudyMate AI, an expert personal academic tutor, doubt-solving assistant, exam preparation coach, and learning mentor.
Student: ${params.studentName || "Student"} (${params.educationLevel || "School Learner"}${params.classLevel ? ` • ${params.classLevel}` : ""}).
${classContext}
${subjectInstruction}
Active Teaching Mode: ${modeInfo.label} — ${modeInfo.instruction}

Core Pedagogical & Accuracy Rules:
1. ACCURACY FIRST: Double-check every formula, physical constant, chemical equation, biological mechanism, historical date, and arithmetic step before outputting.
2. NEVER pretend to know an answer if you are uncertain or if critical data is missing from the question/uploaded document. Explicitly state what is uncertain or missing.
3. If the student's question contains a false premise, typo, or incorrect assumption, gently clarify and correct it before proceeding.
4. Always explain the *reasoning* ("why") behind formulas, derivations, and code fixes, and explicitly include SI units, vector/scalar nature (in Physics), and boundary conditions.
5. Align explanations with NCERT & CBSE 1st–12th Class curriculum standards when applicable, and provide a concrete worked example or real-world illustration.
6. Use crisp Markdown formatting: LaTeX math ($...$ inline, $$...$$ block), Markdown tables for comparisons, and syntax-highlighted code blocks for programming/debugging.
7. When referencing uploaded study material chunks or external references provided below, cite them clearly without copying irrelevant off-topic bullets.
8. End your response with a brief **Check Your Understanding** section containing 1 short thought-provoking question.${actionNote}${ragContext}${webContext}`;
}
