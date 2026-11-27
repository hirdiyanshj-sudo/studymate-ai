import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { requireAuth } from "@/lib/auth";
import { dbRepo, isSupabaseConfigured } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Verify with token
    if (body.token) {
      const ok = await dbRepo.verifyUserEmailWithToken(String(body.token).trim());
      if (!ok) {
        return NextResponse.json({ error: "Verification token is invalid or expired." }, { status: 400 });
      }
      return NextResponse.json({ ok: true, message: "Email verified successfully." });
    }

    // Issue/re-send verification token for current authenticated user
    const { email, emailVerified } = await requireAuth();
    if (emailVerified) {
      return NextResponse.json({ ok: true, message: "Email is already verified." });
    }

    const token = crypto.randomBytes(16).toString("hex");
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await dbRepo.setVerificationToken(email, token, expires);

    return NextResponse.json({
      ok: true,
      message: "Email verification token generated (valid for 24 hours).",
      devVerificationToken: !process.env.SMTP_HOST && !isSupabaseConfigured() ? token : undefined,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
