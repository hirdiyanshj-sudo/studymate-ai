import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    const data = await dbRepo.getSamplePaperWithQuestions(userId, id);
    if (!data) return NextResponse.json({ error: "Sample paper not found" }, { status: 404 });

    const maxScore = data.questions.reduce((acc, q) => acc + (q.marks || 1), 0);
    const attempt = await dbRepo.createTestAttempt({
      userId,
      sample_paper_id: data.paper.id,
      attempt_type: "sample_paper",
      title: data.paper.title,
      subject_name: data.paper.subject_name,
      max_score: maxScore,
    });

    // Omit correct_answer & explanation while exam is active
    const safeQuestions = data.questions.map((q) => ({
      id: q.id,
      subject_name: q.subject_name,
      topic_name: q.topic_name,
      question_type: q.question_type,
      difficulty: q.difficulty,
      prompt: q.prompt,
      options: q.options,
      marks: q.marks,
    }));

    return NextResponse.json({
      attempt,
      paper: data.paper,
      questions: safeQuestions,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to start sample paper" }, { status: 500 });
  }
}
