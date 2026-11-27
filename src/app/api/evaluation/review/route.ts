import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const body = await req.json();
    const answerId = String(body.answerId || "");
    if (!answerId) {
      return NextResponse.json({ error: "Missing answerId" }, { status: 400 });
    }
    const ok = await dbRepo.requestManualReview(userId, answerId);
    if (!ok) {
      return NextResponse.json({ error: "Answer record not found for this student." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, message: "Submitted for manual academic review." });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to request manual review" }, { status: 500 });
  }
}
