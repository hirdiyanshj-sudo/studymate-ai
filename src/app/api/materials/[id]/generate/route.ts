import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { generateAssessmentQuestions, generateFlashcardsAI } from "@/lib/ai/generators";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const rl = checkRateLimit(getClientKey(req, "materials:generate", userId), 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: `Rate limit exceeded. Wait ${rl.retryAfterSeconds}s.` }, { status: 429 });
    }

    const { id } = await context.params;
    const material = await dbRepo.getMaterial(userId, id);
    if (!material) {
      return NextResponse.json({ error: "Study material not found." }, { status: 404 });
    }

    const body = await req.json();
    const target = String(body.target || "quiz") as "quiz" | "flashcards" | "sample_paper";
    const topicHint = `${material.title} — ${material.extracted_text.slice(0, 600)}`;

    if (target === "flashcards") {
      const cards = await generateFlashcardsAI({
        subject: material.subject_name,
        topic: material.title,
        sourceText: material.extracted_text,
        count: Math.min(Math.max(Number(body.count) || 6, 2), 12),
      });
      const created = [];
      for (const c of cards) {
        created.push(
          await dbRepo.createFlashcard(userId, {
            subject_name: material.subject_name,
            deck_name: `${material.title} Deck`,
            front: c.front,
            back: c.back,
            hint: c.hint,
          })
        );
      }
      return NextResponse.json({ target: "flashcards", count: created.length, flashcards: created }, { status: 201 });
    }

    if (target === "sample_paper") {
      const questions = await generateAssessmentQuestions({
        subject: material.subject_name,
        topic: topicHint,
        classLevel: material.class_level || "All Classes",
        difficulty: "medium",
        count: Math.min(Math.max(Number(body.count) || 5, 2), 10),
        formats: ["mcq", "short_answer", "numerical", "competency"],
      });
      const totalMarks = questions.reduce((s, q) => s + (q.marks || 1), 0);
      const { paper } = await dbRepo.createSamplePaperWithQuestions(
        userId,
        {
          subject_name: material.subject_name,
          class_level: material.class_level || "All Classes",
          academic_year: material.academic_year || "2025-26",
          chapter_name: material.title,
          topic_name: material.title,
          title: `${material.title} — Document Practice Paper`,
          paper_type: "custom",
          difficulty: "medium",
          duration_minutes: 30,
          total_marks: totalMarks,
          formats: ["mcq", "short_answer", "numerical", "competency"],
        },
        questions
      );
      return NextResponse.json({ target: "sample_paper", paper }, { status: 201 });
    }

    // Default: quiz
    const questions = await generateAssessmentQuestions({
      subject: material.subject_name,
      topic: topicHint,
      classLevel: material.class_level || "All Classes",
      difficulty: "medium",
      count: Math.min(Math.max(Number(body.count) || 5, 3), 10),
      formats: ["mcq"],
      totalMarks: 5,
    });
    const { quiz } = await dbRepo.createQuizWithQuestions(
      userId,
      {
        subject_name: material.subject_name,
        class_level: material.class_level || "All Classes",
        topic_name: material.title,
        title: `${material.title} — Document Quiz`,
        quiz_mode: "ai_generated",
        difficulty: "medium",
        time_limit_seconds: 0,
        total_questions: questions.length,
      },
      questions
    );
    return NextResponse.json({ target: "quiz", quiz }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate content from material." },
      { status: 500 }
    );
  }
}
