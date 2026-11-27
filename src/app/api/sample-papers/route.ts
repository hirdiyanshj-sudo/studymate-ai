import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { generateAssessmentQuestions } from "@/lib/ai/generators";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import type { DifficultyLevel, QuestionType } from "@/types";

export async function GET() {
  try {
    const { userId } = await requireAuth();
    const [papers, attempts] = await Promise.all([
      dbRepo.listSamplePapers(userId),
      dbRepo.listTestAttempts(userId),
    ]);
    return NextResponse.json({ papers, attempts });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load sample papers" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const started = Date.now();
  try {
    const { userId } = await requireAuth();
    const rl = checkRateLimit(getClientKey(req, "sample-papers:create", userId), 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` }, { status: 429 });
    }
    const body = await req.json();

    const subject = String(body.subject_name || "Mathematics");
    const classLevel = String(body.class_level || "Class 10");
    const academicYear = String(body.academic_year || "2025-26");
    const chapterName = String(body.chapter_name || "Complete Syllabus");
    const topic = String(body.topic_name || chapterName || "Core Concepts");
    const difficulty = (body.difficulty || "medium") as DifficultyLevel;
    const count = Math.min(Math.max(Number(body.question_count) || 5, 2), 20);
    const durationMinutes = Math.min(Math.max(Number(body.duration_minutes) || 30, 5), 180);
    const totalMarks = Math.max(count, Number(body.total_marks) || count * 2);
    const paperType = body.paper_type || "school";
    const formats: QuestionType[] =
      Array.isArray(body.formats) && body.formats.length > 0
        ? body.formats
        : ["mcq", "msq", "short_answer", "numerical", "assertion_reason", "competency"];

    const questions = await generateAssessmentQuestions({
      subject,
      topic: `${chapterName} — ${topic}`,
      classLevel,
      difficulty,
      count,
      formats,
      totalMarks,
    });

    const computedMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);
    const created = await dbRepo.createSamplePaperWithQuestions(
      userId,
      {
        subject_name: subject,
        class_level: classLevel,
        academic_year: academicYear,
        chapter_name: chapterName,
        topic_name: topic,
        title: String(body.title || `${classLevel} ${subject} (${academicYear} • ${difficulty.toUpperCase()}) — ${chapterName}`),
        paper_type: paperType,
        difficulty,
        duration_minutes: durationMinutes,
        total_marks: computedMarks,
        formats,
      },
      questions
    );

    await dbRepo.logAiUsage({
      user_id: userId,
      endpoint: "/api/sample-papers",
      provider: "system",
      model: "paper-generator",
      status: "success",
      prompt_chars: topic.length,
      response_chars: questions.length * 150,
      latency_ms: Date.now() - started,
      error_message: "",
    });

    return NextResponse.json({ paper: created.paper }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate sample paper" },
      { status: 500 }
    );
  }
}
