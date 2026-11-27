import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const { searchParams } = new URL(req.url);
    const classLevel = searchParams.get("class_level") || undefined;
    const subject = searchParams.get("subject") || undefined;
    const textbookId = searchParams.get("textbook_id") || undefined;

    const [textbooks, chapters, chapterProgress, academicSessions] = await Promise.all([
      dbRepo.listTextbooks({ classLevel, subject }),
      dbRepo.listChapters(textbookId, { classLevel, subject }),
      dbRepo.listChapterProgress(userId),
      dbRepo.listAcademicSessions(),
    ]);

    return NextResponse.json({
      textbooks,
      chapters,
      chapterProgress,
      academicSessions,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load CBSE library" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const body = await req.json();
    if (body.action === "mark_progress") {
      await dbRepo.upsertChapterProgress(userId, {
        chapter_id: body.chapter_id ?? null,
        class_level: String(body.class_level || "All Classes"),
        subject_name: String(body.subject_name || "General Studies"),
        chapter_name: String(body.chapter_name || "Chapter"),
        completion_percent: Math.min(100, Math.max(0, Number(body.completion_percent) || 100)),
        accuracy_percent: Math.min(100, Math.max(0, Number(body.accuracy_percent) || 100)),
      });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unsupported library action" }, { status: 400 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update chapter progress" }, { status: 500 });
  }
}
