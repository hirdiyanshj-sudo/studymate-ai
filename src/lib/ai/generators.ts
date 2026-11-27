import { callConfiguredLLM } from "./provider";
import { buildTutorSystemPrompt, TEACHING_MODE_META } from "./prompts";
import { searchExternalKnowledge } from "@/lib/rag/retriever";
import { filterValidQuestions } from "@/lib/questions/validator";
import { evaluateAnswerAdvanced, type AdvancedEvaluationResult } from "@/lib/evaluation/engine";
import { dbRepo } from "@/lib/db";
import type { Citation, DifficultyLevel, QuestionItem, QuestionType, TeachingMode } from "@/types";

function extractJsonBlock(raw: string): any {
  const cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  const start = cleaned.search(/[\[{]/);
  const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

export async function generateTutorReply(params: {
  userMessage: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  subject: string;
  mode: TeachingMode;
  studentName?: string;
  educationLevel?: string;
  classLevel?: string;
  ragCitations: Citation[];
  webCitations: Citation[];
  imageBase64?: string;
  imageMimeType?: string;
  actionHint?: "simplify" | "regenerate";
}): Promise<{
  content: string;
  checkQuestion: string | null;
  provider: string;
  model: string;
  usedFallback: boolean;
}> {
  const systemPrompt = buildTutorSystemPrompt(params);
  const llmMessages = [
    { role: "system" as const, content: systemPrompt },
    ...params.history.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    {
      role: "user" as const,
      content: params.userMessage,
      imageBase64: params.imageBase64,
      imageMimeType: params.imageMimeType,
    },
  ];

  const llmRes = await callConfiguredLLM(llmMessages, { temperature: 0.25, maxTokens: 4096 });
  if (llmRes && !llmRes.usedFallback && llmRes.text) {
    const checkMatch = llmRes.text.match(/\*\*Check Your Understanding\*\*[:\s]*([\s\S]+)$/i);
    return {
      content: llmRes.text,
      checkQuestion: checkMatch ? checkMatch[1].trim() : null,
      provider: llmRes.provider,
      model: llmRes.model,
      usedFallback: false,
    };
  }

  // Hybrid RAG + Verified External Knowledge response when no LLM key is configured
  const modeLabel = TEACHING_MODE_META[params.mode]?.label ?? "Detailed Mode";
  const sections: string[] = [];
  const webCits =
    params.webCitations.length > 0
      ? params.webCitations
      : await searchExternalKnowledge(params.userMessage, params.subject);

  if (webCits.length > 0) {
    const primary = webCits[0];
    const cleanTitle = primary.title.replace(/^Wikipedia:\s*/i, "");
    if (params.mode === "quick_revision") {
      const bullets = primary.snippet
        .split(/(?<=[.!?])\s+/)
        .filter((s) => s.trim().length > 12)
        .slice(0, 4)
        .map((s) => `- ${s.trim()}`)
        .join("\n");
      sections.push(`### Quick Revision: ${cleanTitle}\n\n${bullets || primary.snippet}`);
    } else if (params.mode === "exam") {
      sections.push(
        `### ${cleanTitle} (${modeLabel})\n\n**Definition & Core Concept:**\n${primary.snippet}\n\n**Key Exam Tip:** State the formal definition clearly, include relevant formulas/units where applicable, and illustrate with a concrete example.`
      );
    } else if (params.mode === "beginner") {
      sections.push(
        `### Understanding ${cleanTitle} (Simple Explanation)\n\n${primary.snippet}\n\n*Think of it in everyday terms: connect the definition above to a real-life example you see around you.*`
      );
    } else {
      sections.push(`### ${cleanTitle} (${modeLabel})\n\n${primary.snippet}`);
    }

    if (webCits.length > 1) {
      sections.push(
        `### Related Concept: ${webCits[1].title.replace(/^Wikipedia:\s*/i, "")}\n\n${webCits[1].snippet}`
      );
    }
  }

  if (params.ragCitations.length > 0) {
    sections.push("### From Your Study Materials");
    params.ragCitations.forEach((c, idx) => {
      sections.push(`**${idx + 1}. ${c.title}**\n> ${c.snippet.replace(/\n/g, "\n> ")}`);
    });
  }

  if (params.ragCitations.length === 0 && webCits.length === 0) {
    sections.push(
      `### ${params.subject} — Needs External LLM or Uploaded Notes\nI could not find a matching excerpt in your uploaded study materials or Wikipedia lookup for *"${params.userMessage.slice(0, 120)}"*, and no live LLM API key is configured yet so I will not guess.\n\n**How to unlock full answers:**\n1. Open **Settings → AI Provider Configuration** and paste a free **Gemini** or **Groq** API key (or set it in \`.env.local\`).\n2. Or upload your chapter PDF/DOCX/notes in **Study Materials** so I can answer directly from your syllabus.`
    );
  }

  const checkQuestion = `In your own words, how would you explain or apply "${params.userMessage.slice(0, 60)}" in ${params.subject}?`;
  sections.push(`**Check Your Understanding**\n${checkQuestion}`);
  sections.push(
    `*Mode: Built-in Wikipedia + RAG Knowledge (${modeLabel}). Configure a Gemini, OpenAI, Anthropic, or Groq API key in **Settings** for full conversational derivations, numerical solving, and code debugging.*`
  );

  return {
    content: sections.join("\n\n"),
    checkQuestion,
    provider: "hybrid-rag+wikipedia",
    model: "local-rag+wikipedia",
    usedFallback: true,
  };
}

export async function generateMaterialStudyPack(params: {
  title: string;
  subject: string;
  extractedText: string;
}): Promise<{
  summary: string;
  short_notes: string;
  long_notes: string;
  formula_sheet: string;
  key_definitions: string;
  important_concepts: string;
  important_questions: string[];
}> {
  const excerpt = params.extractedText.slice(0, 9000);
  const llm = await callConfiguredLLM(
    [
      {
        role: "system",
        content:
          "You are an academic note-taking assistant. Return valid JSON ONLY with keys: summary, short_notes, long_notes, formula_sheet, key_definitions, important_concepts (all markdown strings), and important_questions (array of 5-8 strings). Base everything strictly on the provided study material.",
      },
      {
        role: "user",
        content: `Subject: ${params.subject}\nDocument Title: ${params.title}\n\nContent:\n${excerpt}`,
      },
    ],
    { jsonMode: true, temperature: 0.3, maxTokens: 2500 }
  );

  if (llm && !llm.usedFallback && llm.text) {
    const parsed = extractJsonBlock(llm.text);
    if (parsed && typeof parsed.summary === "string") {
      return {
        summary: parsed.summary,
        short_notes: parsed.short_notes ?? "",
        long_notes: parsed.long_notes ?? "",
        formula_sheet: parsed.formula_sheet ?? "",
        key_definitions: parsed.key_definitions ?? "",
        important_concepts: parsed.important_concepts ?? "",
        important_questions: Array.isArray(parsed.important_questions)
          ? parsed.important_questions.map(String)
          : [],
      };
    }
  }

  // Deterministic extractive fallback directly from the uploaded text
  const sentences = excerpt
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25);
  const topSentences = sentences.slice(0, 6);
  const formulaLines = excerpt
    .split("\n")
    .filter((l) => /[=∑∫√±×÷→≤≥]/.test(l) && l.trim().length > 4 && l.trim().length < 140)
    .slice(0, 10);

  return {
    summary:
      topSentences.length > 0
        ? `### Chapter Summary: ${params.title}\n\n${topSentences.slice(0, 4).join(" ")}`
        : `Uploaded material **${params.title}** (${params.subject}) has been indexed for RAG Q&A.`,
    short_notes:
      topSentences.length > 0
        ? topSentences.map((s) => `- ${s}`).join("\n")
        : `- Review key sections of **${params.title}** in ${params.subject}.`,
    long_notes: `## Detailed Notes: ${params.title}\n\n${excerpt.slice(0, 2200)}`,
    formula_sheet:
      formulaLines.length > 0
        ? formulaLines.map((f) => `- \`${f.trim()}\``).join("\n")
        : `No explicit equation lines detected automatically. Ask the AI Tutor to extract formulas from **${params.title}**.`,
    key_definitions:
      sentences
        .filter((s) => /\b(is defined as|refers to|means|denotes|is a)\b/i.test(s))
        .slice(0, 6)
        .map((s) => `- ${s}`)
        .join("\n") || `- Key terms extracted from **${params.title}** are ready for Q&A in AI Tutor.`,
    important_concepts:
      sentences
        .slice(0, 5)
        .map((s, i) => `${i + 1}. ${s}`)
        .join("\n") || `1. Core fundamentals of ${params.title}`,
    important_questions: [
      `Explain the core principles covered in "${params.title}" with an example.`,
      `List and define the key terms introduced in ${params.title}.`,
      `What are the real-world applications of the concepts in ${params.title}?`,
      `Compare the main methods or theories discussed in ${params.subject} (${params.title}).`,
    ],
  };
}

export async function generateAssessmentQuestions(params: {
  subject: string;
  topic: string;
  classLevel?: string;
  difficulty: DifficultyLevel;
  count: number;
  formats: QuestionType[];
  totalMarks?: number;
}): Promise<Array<Omit<QuestionItem, "id">>> {
  const count = Math.min(Math.max(params.count, 1), 20);
  const marksEach = params.totalMarks ? Math.max(1, Math.round(params.totalMarks / count)) : 2;
  const classTag = params.classLevel && params.classLevel !== "All Classes" ? params.classLevel : "School/General";

  const llm = await callConfiguredLLM(
    [
      {
        role: "system",
        content: `You are an expert CBSE & school board exam paper setter for Classes 1 to 12. Never invent false facts or generic templates. Return ONLY a JSON object {"questions": [...]} where each question has:
- subject_name (string)
- topic_name (string)
- question_type (one of: ${params.formats.join(", ")})
- difficulty ("easy" | "medium" | "hard")
- prompt (clear grade-appropriate question text for ${classTag})
- options (array of 4 distinct strings for mcq/msq/assertion_reason, or [] for short_answer/long_answer/numerical/competency/case_study)
- correct_answer (exact option string for mcq/assertion_reason, array of exact option strings for msq, numeric value with unit if applicable for numerical, or concise reference answer string)
- explanation (detailed step-by-step NCERT-aligned solution)
- model_answer (step-wise CBSE marking scheme model answer)
- marks (integer, roughly ${marksEach})`,
      },
      {
        role: "user",
        content: `Generate ${count} ${params.difficulty} difficulty questions strictly calibrated for ${classTag}, Subject: "${params.subject}", Topic: "${params.topic}". Allowed question formats: ${params.formats.join(", ")}.`,
      },
    ],
    { jsonMode: true, temperature: 0.35, maxTokens: 3600 }
  );

  if (llm && !llm.usedFallback && llm.text) {
    const parsed = extractJsonBlock(llm.text);
    const arr = Array.isArray(parsed) ? parsed : parsed?.questions;
    if (Array.isArray(arr) && arr.length > 0) {
      const mapped: Array<Omit<QuestionItem, "id">> = arr.slice(0, count).map((q: any) => ({
        subject_name: String(q.subject_name || params.subject),
        class_level: classTag,
        topic_name: String(q.topic_name || params.topic),
        question_type: params.formats.includes(q.question_type) ? q.question_type : params.formats[0],
        difficulty: (["easy", "medium", "hard"].includes(q.difficulty) ? q.difficulty : params.difficulty === "mixed" ? "medium" : params.difficulty) as DifficultyLevel,
        prompt: String(q.prompt || ""),
        options: Array.isArray(q.options) ? q.options.map(String) : [],
        correct_answer: q.correct_answer ?? "",
        explanation: String(q.explanation || q.model_answer || ""),
        model_answer: String(q.model_answer || q.explanation || ""),
        source_reference: `${llm.provider} (${llm.model})`,
        question_origin: "ai_generated",
        validation_status: "verified",
        marks: Number(q.marks) || marksEach,
      }));
      const { valid } = filterValidQuestions(mapped);
      if (valid.length > 0) {
        return valid;
      }
    }
  }

  // Fallback to verified stored Question Bank items ONLY — never generic meaningless template questions
  const storedStrict = await dbRepo.listQuestionBank({
    subject: params.subject,
    classLevel: params.classLevel,
    validationStatus: "verified",
    limit: count * 3,
  });
  const storedBroad =
    storedStrict.length >= Math.min(count, 2)
      ? storedStrict
      : await dbRepo.listQuestionBank({
          subject: params.subject,
          validationStatus: "verified",
          limit: count * 3,
        });
  const matching = filterValidQuestions(storedBroad).valid.filter(
    (q) => params.formats.length === 0 || params.formats.includes(q.question_type) || storedBroad.length <= count
  );
  if (matching.length > 0) {
    return matching.slice(0, count).map(({ id: _omit, ...rest }) => rest);
  }

  throw new Error(
    `AI question generation is currently unavailable and no verified stored questions match ${params.subject} (${params.classLevel || "All Classes"}). Configure an active AI provider key in Settings or import verified questions via Admin / Question Bank.`
  );
}

export async function evaluateAnswer(params: {
  question: QuestionItem;
  submittedAnswer: unknown;
}): Promise<AdvancedEvaluationResult & { feedback: string }> {
  return evaluateAnswerAdvanced(params);
}

export async function generateFlashcardsAI(params: {
  subject: string;
  topic: string;
  sourceText?: string;
  count?: number;
}): Promise<Array<{ front: string; back: string; hint: string }>> {
  const count = Math.min(Math.max(params.count ?? 5, 2), 12);
  const llm = await callConfiguredLLM(
    [
      {
        role: "system",
        content: `Create ${count} high-yield academic flashcards. Return JSON ONLY: {"cards": [{"front": "...", "back": "...", "hint": "..."}]}`,
      },
      {
        role: "user",
        content: `Subject: ${params.subject}\nTopic: ${params.topic}\n${params.sourceText ? `Material:\n${params.sourceText.slice(0, 5000)}` : ""}`,
      },
    ],
    { jsonMode: true, temperature: 0.4, maxTokens: 1600 }
  );

  if (llm && !llm.usedFallback && llm.text) {
    const parsed = extractJsonBlock(llm.text);
    if (Array.isArray(parsed?.cards) && parsed.cards.length > 0) {
      return parsed.cards.map((c: any) => ({
        front: String(c.front || ""),
        back: String(c.back || ""),
        hint: String(c.hint || ""),
      }));
    }
  }

  // Extract factual sentence pairs if real sourceText was provided
  if (params.sourceText && params.sourceText.trim().length > 40) {
    const defs = params.sourceText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 25 && s.length < 240 && /\b(is|are|means|defined as|equals|states|formula)\b/i.test(s))
      .slice(0, count);
    if (defs.length > 0) {
      return defs.map((sentence, idx) => {
        const splitIdx = sentence.search(/\b(is|are|means|equals|states)\b/i);
        const front = splitIdx > 4 ? `Explain: ${sentence.slice(0, splitIdx).trim()}?` : `Key point ${idx + 1} (${params.topic})`;
        return {
          front,
          back: sentence,
          hint: `Extracted directly from ${params.subject} source material.`,
        };
      });
    }
  }

  throw new Error("AI flashcard generation is unavailable without an active AI key or uploaded study material text.");
}
