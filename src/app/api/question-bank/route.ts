import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    await requireAuth();
    const { searchParams } = new URL(req.url);
    const questions = await dbRepo.listQuestionBank({
      classLevel: searchParams.get("class_level") || undefined,
      subject: searchParams.get("subject") || undefined,
      chapter: searchParams.get("chapter") || undefined,
      topic: searchParams.get("topic") || undefined,
      difficulty: searchParams.get("difficulty") || undefined,
      questionType: searchParams.get("question_type") || undefined,
      origin: searchParams.get("origin") || undefined,
      validationStatus: "verified",
      limit: Number(searchParams.get("limit")) || 120,
    });
    return NextResponse.json({ questions });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load question bank" }, { status: 500 });
  }
}
