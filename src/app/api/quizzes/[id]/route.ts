import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { evaluateAnswer } from "@/lib/ai/generators";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    const data = await dbRepo.getQuizWithQuestions(userId, id);
    if (!data) return NextResponse.json({ error: "Quiz not found" }, { status: 404 });

    return NextResponse.json({
      quiz: data.quiz,
      questions: data.questions.map((q) => ({
        id: q.id,
        subject_name: q.subject_name,
        topic_name: q.topic_name,
        question_type: q.question_type,
        difficulty: q.difficulty,
        prompt: q.prompt,
        options: q.options,
        marks: q.marks,
      })),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load quiz" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const answersMap = (body.answers || {}) as Record<string, unknown>;
    const timeTakenSeconds = Math.max(0, Number(body.timeTakenSeconds) || 0);

    const data = await dbRepo.getQuizWithQuestions(userId, id);
    if (!data) return NextResponse.json({ error: "Quiz not found" }, { status: 404 });

    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    const weakTopics = new Set<string>();
    const results = [];
    const answerRows = [];

    for (const q of data.questions) {
      const given = answersMap[q.id];
      const evaluation = await evaluateAnswer({ question: q, submittedAnswer: given });
      const marks = q.marks || 1;
      maxScore += marks;
      score += evaluation.marksAwarded;

      if (evaluation.isCorrect) correctCount += 1;
      else {
        incorrectCount += 1;
        weakTopics.add(q.topic_name);
      }

      answerRows.push({
        question_id: q.id,
        subject_name: q.subject_name,
        topic_name: q.topic_name,
        submitted_answer: given ?? "",
        is_correct: evaluation.isCorrect,
        marks_awarded: evaluation.marksAwarded,
        max_marks: marks,
        ai_feedback: evaluation.feedback,
        rubric_breakdown: evaluation.rubricBreakdown.map((r) => ({
          step: r.step,
          awarded: r.awardedMarks,
          max: r.maxMarks,
          note: r.reason,
        })),
        needs_manual_review: evaluation.needsManualReview,
      });

      results.push({
        questionId: q.id,
        prompt: q.prompt,
        topicName: q.topic_name,
        submittedAnswer: given ?? "",
        correctAnswer: q.correct_answer,
        isCorrect: evaluation.isCorrect,
        explanation: q.explanation,
        feedback: evaluation.feedback,
        deductionReason: evaluation.deductionReason,
        modelAnswer: evaluation.modelAnswer,
      });
    }

    const percentage = maxScore > 0 ? Number(((score / maxScore) * 100).toFixed(1)) : 0;
    const attempt = await dbRepo.saveQuizAttempt(userId, {
      quiz_id: data.quiz.id,
      subject_name: data.quiz.subject_name,
      topic_name: data.quiz.topic_name,
      score,
      max_score: maxScore,
      percentage,
      correct_count: correctCount,
      incorrect_count: incorrectCount,
      time_taken_seconds: timeTakenSeconds,
      weak_topics: Array.from(weakTopics),
      answers: answerRows,
    });

    if (timeTakenSeconds >= 20) {
      await dbRepo.createStudySession(userId, {
        subject_name: data.quiz.subject_name,
        topic_name: data.quiz.topic_name,
        duration_minutes: Math.max(1, Math.round(timeTakenSeconds / 60)),
        session_type: "quiz",
        notes: `Completed quiz: ${data.quiz.title}`,
      });
    }

    return NextResponse.json({ attempt, results });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to submit quiz" }, { status: 500 });
  }
}
