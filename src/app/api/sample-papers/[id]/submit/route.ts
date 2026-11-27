import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { evaluateAnswer } from "@/lib/ai/generators";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    const attemptId = String(body.attemptId || "");
    const answersMap = (body.answers || {}) as Record<string, unknown>;
    const timeTakenSeconds = Math.max(0, Number(body.timeTakenSeconds) || 0);

    if (!attemptId) {
      return NextResponse.json({ error: "Missing attemptId" }, { status: 400 });
    }

    const existingAttempt = await dbRepo.getTestAttempt(userId, attemptId);
    if (!existingAttempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }
    if (existingAttempt.status === "submitted") {
      return NextResponse.json(
        { error: "This test attempt has already been submitted.", attempt: existingAttempt },
        { status: 409 }
      );
    }

    const paperData = await dbRepo.getSamplePaperWithQuestions(userId, id);
    if (!paperData) {
      return NextResponse.json({ error: "Sample paper not found" }, { status: 404 });
    }

    let score = 0;
    let maxScore = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    const weakTopicSet = new Set<string>();
    const strongTopicSet = new Set<string>();
    const detailedResults = [];
    const answerRecords = [];

    for (const q of paperData.questions) {
      const submitted = answersMap[q.id];
      const evaluation = await evaluateAnswer({ question: q, submittedAnswer: submitted });
      const maxMarks = q.marks || 1;
      maxScore += maxMarks;
      score += evaluation.marksAwarded;

      if (evaluation.isCorrect) {
        correctCount += 1;
        strongTopicSet.add(q.topic_name);
      } else {
        incorrectCount += 1;
        weakTopicSet.add(q.topic_name);
      }

      answerRecords.push({
        question_id: q.id,
        subject_name: q.subject_name,
        topic_name: q.topic_name,
        submitted_answer: submitted ?? "",
        is_correct: evaluation.isCorrect,
        marks_awarded: evaluation.marksAwarded,
        max_marks: maxMarks,
        ai_feedback: evaluation.feedback,
        rubric_breakdown: evaluation.rubricBreakdown.map((r) => ({
          step: r.step,
          awarded: r.awardedMarks,
          max: r.maxMarks,
          note: r.reason,
        })),
        needs_manual_review: evaluation.needsManualReview,
      });

      detailedResults.push({
        questionId: q.id,
        prompt: q.prompt,
        topicName: q.topic_name,
        questionType: q.question_type,
        submittedAnswer: submitted ?? "",
        correctAnswer: q.correct_answer,
        isCorrect: evaluation.isCorrect,
        marksAwarded: evaluation.marksAwarded,
        maxMarks,
        explanation: q.explanation,
        feedback: evaluation.feedback,
        deductionReason: evaluation.deductionReason,
        missingConcepts: evaluation.missingConcepts,
        modelAnswer: evaluation.modelAnswer,
        rubricBreakdown: evaluation.rubricBreakdown,
        needsManualReview: evaluation.needsManualReview,
      });
    }

    const percentage = maxScore > 0 ? Number(((score / maxScore) * 100).toFixed(1)) : 0;
    const weakTopics = Array.from(weakTopicSet);
    const strengths = Array.from(strongTopicSet).filter((t) => !weakTopicSet.has(t));

    const analysis = {
      strengths,
      weakTopics,
      recommendations:
        weakTopics.length > 0
          ? [
              `Revise ${weakTopics.join(", ")} using AI Tutor's Detailed or Exam Mode.`,
              `Launch a targeted Revision Test for your missed questions in ${paperData.paper.subject_name}.`,
            ]
          : ["Excellent performance! Try a Hard difficulty paper next."],
    };

    const finalized = await dbRepo.finalizeTestAttempt(userId, attemptId, {
      score: Number(score.toFixed(2)),
      max_score: maxScore,
      percentage,
      correct_count: correctCount,
      incorrect_count: incorrectCount,
      time_taken_seconds: timeTakenSeconds,
      analysis,
      answers: answerRecords,
    });

    if (!finalized) {
      return NextResponse.json({ error: "Duplicate submission prevented." }, { status: 409 });
    }

    // Also record study time & chapter accuracy
    if (timeTakenSeconds >= 30) {
      await dbRepo.createStudySession(userId, {
        subject_name: paperData.paper.subject_name,
        topic_name: paperData.paper.topic_name,
        duration_minutes: Math.max(1, Math.round(timeTakenSeconds / 60)),
        session_type: "revision",
        notes: `Completed sample paper: ${paperData.paper.title}`,
      });
    }
    await dbRepo.upsertChapterProgress(userId, {
      class_level: paperData.paper.class_level || "All Classes",
      subject_name: paperData.paper.subject_name,
      chapter_name: paperData.paper.chapter_name || paperData.paper.topic_name,
      completion_percent: percentage >= 75 ? 100 : Math.max(40, Math.round(percentage)),
      accuracy_percent: percentage,
    });

    const savedAnswers = await dbRepo.listStudentAnswers(userId);
    const attemptAnswers = savedAnswers.filter((a) => a.test_attempt_id === attemptId);
    const ansIdByQ = new Map(attemptAnswers.map((a) => [a.question_id, a.id]));
    const enrichedResults = detailedResults.map((r) => ({ ...r, answerId: ansIdByQ.get(r.questionId) || null }));

    return NextResponse.json({
      attempt: finalized,
      results: enrichedResults,
      analysis,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to submit sample paper" }, { status: 500 });
  }
}
