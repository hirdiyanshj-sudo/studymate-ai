import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { dbRepo, isSupabaseConfigured } from "@/lib/db";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(getClientKey(req, "auth:reset"), 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: `Rate limit exceeded. Retry in ${rl.retryAfterSeconds}s.` }, { status: 429 });
    }
    const body = await req.json();
    // Step 2: Complete reset with token
    if (body.token && body.newPassword) {
      if (String(body.newPassword).length < 6) {
        return NextResponse.json({ error: "New password must be at least 6 characters." }, { status: 400 });
      }
      const hash = await bcrypt.hash(String(body.newPassword), 10);
      const ok = await dbRepo.resetPasswordWithToken(String(body.token), hash);
      if (!ok) {
        return NextResponse.json({ error: "Reset token is invalid or has expired." }, { status: 400 });
      }
      return NextResponse.json({ ok: true, message: "Password updated successfully. You can now sign in." });
    }

    // Step 1: Request reset token
    const email = String(body.email || "").trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Email address is required." }, { status: 400 });
    }

    const user = await dbRepo.findUserByEmail(email);
    if (!user) {
      // Avoid account enumeration
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a password reset token has been generated.",
      });
    }

    const token = crypto.randomBytes(16).toString("hex");
    const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    await dbRepo.setResetToken(email, token, expires);

    return NextResponse.json({
      ok: true,
      message: "Password reset token generated (valid for 30 minutes).",
      // Included only in local SQLite non-SMTP mode so users can verify the flow locally
      devResetToken: !process.env.SMTP_HOST && !isSupabaseConfigured() ? token : undefined,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Password reset failed" },
      { status: 500 }
    );
  }
}
