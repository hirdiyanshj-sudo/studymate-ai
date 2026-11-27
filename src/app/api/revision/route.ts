import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { computeStudentAnalytics } from "@/lib/analytics";
import { generateAssessmentQuestions } from "@/lib/ai/generators";

export async function GET() {
  try {
    const { userId } = await requireAuth();
    const [analytics, incorrectQuestions, history, flashcards, chapterProgress] = await Promise.all([
      computeStudentAnalytics(userId),
      dbRepo.listIncorrectQuestionsForUser(userId),
      dbRepo.listRevisionHistory(userId),
      dbRepo.listFlashcards(userId),
      dbRepo.listChapterProgress(userId),
    ]);

    const dueFlashcards = flashcards.filter(
      (c) => c.next_review_at <= new Date().toISOString() || c.status === "need_revision"
    );

    const recommendations = analytics.weakTopics.map((w) => ({
      subject: w.subject,
      topic: w.topic,
      accuracy: w.accuracy,
      priority: w.accuracy < 50 ? "High" : "Medium",
      reason: `Accuracy is ${w.accuracy}% across recent assessments — spaced repetition recommended.`,
    }));

    return NextResponse.json({
      recommendations,
      incorrectCount: incorrectQuestions.length,
      dueFlashcardsCount: dueFlashcards.length,
      history,
      chapterProgress,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load revision dashboard" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const body = await req.json();

    // Record completed revision session
    if (body.action === "complete") {
      const intervalDays = body.accuracy_percent >= 80 ? 7 : body.accuracy_percent >= 60 ? 3 : 1;
      const rec = await dbRepo.addRevisionRecord(userId, {
        subject_name: String(body.subject_name || "Mixed"),
        topic_name: String(body.topic_name || "Revision Set"),
        revision_type: String(body.revision_type || "daily"),
        accuracy_percent: Number(body.accuracy_percent) || 0,
        questions_count: Number(body.questions_count) || 0,
        interval_days: intervalDays,
      });
      return NextResponse.json({ record: rec });
    }

    // Generate a Revision Quiz (from incorrect answers, weak topics, or schedule cadence)
    const revisionType = String(body.revision_type || "daily");
    let subject = String(body.subject_name || "");
    let topic = String(body.topic_name || "");

    if (revisionType === "incorrect_answers") {
      const wrongQs = await dbRepo.listIncorrectQuestionsForUser(userId);
      if (wrongQs.length > 0) {
        const created = await dbRepo.createQuizWithQuestions(
          userId,
          {
            subject_name: wrongQs[0].subject_name,
            topic_name: "Previously Missed Questions",
            title: "Mistake Recovery Revision Test",
            quiz_mode: "practice",
            difficulty: "medium",
            time_limit_seconds: 0,
            total_questions: wrongQs.length,
          },
          wrongQs.map((q) => ({
            subject_name: q.subject_name,
            topic_name: q.topic_name,
            question_type: q.question_type,
            difficulty: q.difficulty,
            prompt: q.prompt,
            options: q.options,
            correct_answer: q.correct_answer,
            explanation: q.explanation,
            marks: q.marks,
          }))
        );
        return NextResponse.json({ quiz: created.quiz, questions: created.questions }, { status: 201 });
      }
    }

    if (!subject || !topic) {
      const analytics = await computeStudentAnalytics(userId);
      if (analytics.weakTopics.length > 0) {
        subject = subject || analytics.weakTopics[0].subject;
        topic = topic || analytics.weakTopics[0].topic;
      } else {
        subject = subject || analytics.strongestSubject || "Mathematics";
        topic = topic || "Core Concepts Revision";
      }
    }

    const count = revisionType === "monthly" ? 10 : revisionType === "weekly" ? 7 : 5;
    const questions = await generateAssessmentQuestions({
      subject,
      topic,
      difficulty: "medium",
      count,
      formats: ["mcq", "numerical"],
      totalMarks: count,
    });

    const created = await dbRepo.createQuizWithQuestions(
      userId,
      {
        subject_name: subject,
        topic_name: topic,
        title: `${revisionType.replace("_", " ").toUpperCase()} Revision: ${subject} — ${topic}`,
        quiz_mode: "practice",
        difficulty: "medium",
        time_limit_seconds: revisionType === "monthly" ? 600 : 0,
        total_questions: questions.length,
      },
      questions
    );

    return NextResponse.json({ quiz: created.quiz, questions: created.questions }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to build revision test" }, { status: 500 });
  }
}
