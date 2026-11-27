import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function GET() {
  try {
    const { userId } = await requireAuth();
    const sessions = await dbRepo.listChatSessions(userId);
    return NextResponse.json({ sessions });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load chat sessions" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId, profile } = await requireAuth();
    const body = await req.json();
    const session = await dbRepo.createChatSession({
      userId,
      subject_name: body.subject_name || "General Studies",
      teaching_mode: body.teaching_mode || profile.preferred_teaching_mode || "detailed",
      material_id: body.material_id ?? null,
      title: body.title || `${body.subject_name || "Study"} Session`,
    });
    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to create chat session" }, { status: 500 });
  }
}
