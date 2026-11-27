import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { validateQuestionItem } from "@/lib/questions/validator";
import { generateEmbedding } from "@/lib/ai/embeddings";
import type { QuestionOrigin, QuestionType, DifficultyLevel, UserRole } from "@/types";

function authErrorResponse(err: unknown) {
  if (err instanceof Error && err.message === "UNAUTHORIZED") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (err instanceof Error && err.message === "FORBIDDEN") {
    return NextResponse.json({ error: "Admin permissions required" }, { status: 403 });
  }
  return NextResponse.json({ error: err instanceof Error ? err.message : "Admin request failed" }, { status: 500 });
}

export async function GET() {
  try {
    await requireAdmin();
    const [textbooks, chapters, questions, users, pendingReviews, aiLogs, academicSessions] = await Promise.all([
      dbRepo.listTextbooks(),
      dbRepo.listChapters(),
      dbRepo.listQuestionBank({ limit: 150 }),
      dbRepo.listAllUsersAdmin(),
      dbRepo.listPendingManualReviews(),
      dbRepo.listAiUsageLogs(100),
      dbRepo.listAcademicSessions(),
    ]);

    return NextResponse.json({
      textbooks,
      chapters,
      questions,
      users,
      pendingReviews,
      aiLogs,
      academicSessions,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "create_textbook") {
      const textbook = await dbRepo.createTextbook({
        class_level: String(body.class_level || "Class 10"),
        subject_name: String(body.subject_name || "Mathematics"),
        title: String(body.title || "").trim(),
        publisher: String(body.publisher || "NCERT"),
        academic_year: String(body.academic_year || "2025-26"),
        edition: String(body.edition || "Rationalised NCERT Edition"),
        source_url: String(body.source_url || "https://ncert.nic.in/textbook.php"),
        license_note: String(body.license_note || "Official NCERT Educational Reference"),
        is_verified: true,
      });
      return NextResponse.json({ textbook }, { status: 201 });
    }

    if (action === "create_chapter") {
      const chapter = await dbRepo.createChapter({
        textbook_id: String(body.textbook_id),
        class_level: String(body.class_level || "Class 10"),
        subject_name: String(body.subject_name || "Mathematics"),
        chapter_number: Number(body.chapter_number) || 1,
        title: String(body.title || "").trim(),
        topics: Array.isArray(body.topics)
          ? body.topics.map(String)
          : String(body.topics || "").split(",").map((s) => s.trim()).filter(Boolean),
        notes: String(body.notes || ""),
        exercises: Array.isArray(body.exercises) ? body.exercises : [],
        solutions: Array.isArray(body.solutions) ? body.solutions : [],
        page_range: String(body.page_range || ""),
        source_url: String(body.source_url || ""),
      });

      const contentText = `${chapter.title}\nTopics: ${chapter.topics.join(", ")}\n${chapter.notes}`;
      if (contentText.trim().length > 20) {
        const emb = await generateEmbedding(contentText);
        await dbRepo.insertEmbedding({
          material_id: null,
          chapter_id: chapter.id,
          user_id: null,
          class_level: chapter.class_level,
          subject_name: chapter.subject_name,
          chapter_label: `Ch ${chapter.chapter_number}: ${chapter.title}`,
          page_number: 1,
          chunk_index: 0,
          chunk_text: contentText,
          embedding: emb.vector,
          embedding_model: emb.model,
        });
      }

      return NextResponse.json({ chapter }, { status: 201 });
    }

    if (action === "create_question") {
      const qInput = {
        subject_name: String(body.subject_name || "Mathematics"),
        class_level: String(body.class_level || "Class 10"),
        chapter_name: String(body.chapter_name || ""),
        topic_name: String(body.topic_name || "Core Concepts"),
        question_type: (body.question_type || "mcq") as QuestionType,
        difficulty: (body.difficulty || "medium") as DifficultyLevel,
        prompt: String(body.prompt || "").trim(),
        options: Array.isArray(body.options) ? body.options.map(String) : [],
        correct_answer: body.correct_answer ?? "",
        explanation: String(body.explanation || ""),
        marks: Number(body.marks) || 1,
        source_reference: String(body.source_reference || "Admin Verified Entry"),
        question_origin: (body.question_origin || "verified_imported") as QuestionOrigin,
        validation_status: "verified" as const,
        rubric: Array.isArray(body.rubric) ? body.rubric : [],
        model_answer: String(body.model_answer || body.explanation || ""),
      };
      const check = validateQuestionItem(qInput);
      if (!check.valid) {
        return NextResponse.json({ error: check.errors.join(" ") }, { status: 400 });
      }
      const question = await dbRepo.createBankQuestion(userId, qInput);
      return NextResponse.json({ question }, { status: 201 });
    }

    if (action === "review_question") {
      const status = body.status as "verified" | "pending_review" | "rejected";
      await dbRepo.updateQuestionValidation(String(body.question_id), status);
      return NextResponse.json({ ok: true });
    }

    if (action === "delete_question") {
      await dbRepo.deleteQuestion(String(body.question_id));
      return NextResponse.json({ ok: true });
    }

    if (action === "submit_manual_review") {
      const ok = await dbRepo.submitManualReview(
        String(body.answer_id),
        Number(body.manual_score) || 0,
        String(body.reviewer_notes || "")
      );
      return NextResponse.json({ ok });
    }

    if (action === "update_user_role") {
      const role: UserRole = body.role === "admin" ? "admin" : "student";
      await dbRepo.updateUserRoleAdmin(String(body.user_id), role);
      return NextResponse.json({ ok: true });
    }

    if (action === "create_session") {
      const session = await dbRepo.createAcademicSession({
        name: String(body.name || "").trim(),
        start_date: body.start_date || undefined,
        end_date: body.end_date || undefined,
        is_active: Boolean(body.is_active),
      });
      return NextResponse.json({ session }, { status: 201 });
    }

    if (action === "activate_session") {
      await dbRepo.setActiveAcademicSession(String(body.session_id));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
