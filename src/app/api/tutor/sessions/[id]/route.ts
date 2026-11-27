import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    const session = await dbRepo.getChatSession(userId, id);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
    const messages = await dbRepo.listChatMessages(userId, id);
    return NextResponse.json({ session, messages });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load session" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    const body = await req.json();
    await dbRepo.updateChatSession(userId, id, {
      title: body.title,
      teaching_mode: body.teaching_mode,
      subject_name: body.subject_name,
      material_id: body.material_id,
    });
    const updated = await dbRepo.getChatSession(userId, id);
    return NextResponse.json({ session: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update session" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    await dbRepo.deleteChatSession(userId, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to delete session" }, { status: 500 });
  }
}
