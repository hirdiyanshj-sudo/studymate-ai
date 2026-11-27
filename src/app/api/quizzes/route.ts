import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { generateAssessmentQuestions } from "@/lib/ai/generators";
import type { DifficultyLevel, QuizItem } from "@/types";

export async function GET() {
  try {
    const { userId } = await requireAuth();
    const [quizzes, attempts] = await Promise.all([
      dbRepo.listQuizzes(userId),
      dbRepo.listQuizAttempts(userId),
    ]);
    return NextResponse.json({ quizzes, attempts });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load quizzes" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const body = await req.json();

    const subject = String(body.subject_name || "Mathematics");
    const classLevel = String(body.class_level || "Class 10");
    const topic = String(body.topic_name || "Mixed Concepts");
    const quizMode = (body.quiz_mode || "ai_generated") as QuizItem["quiz_mode"];
    const difficulty = (body.difficulty || "medium") as DifficultyLevel;
    const count = Math.min(Math.max(Number(body.total_questions) || 5, 3), 15);
    const timed = Boolean(body.timed);
    const timeLimitSeconds = timed ? Math.max(60, Number(body.time_limit_seconds) || count * 60) : 0;

    const questions = await generateAssessmentQuestions({
      subject,
      topic,
      classLevel,
      difficulty,
      count,
      formats: ["mcq"],
      totalMarks: count,
    });

    const created = await dbRepo.createQuizWithQuestions(
      userId,
      {
        subject_name: subject,
        class_level: classLevel,
        topic_name: topic,
        title: String(body.title || `${classLevel} ${subject}: ${topic} Quiz`),
        quiz_mode: quizMode,
        difficulty,
        time_limit_seconds: timeLimitSeconds,
        total_questions: questions.length,
      },
      questions
    );

    return NextResponse.json({ quiz: created.quiz }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create quiz" },
      { status: 500 }
    );
  }
}
