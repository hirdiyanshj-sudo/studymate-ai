import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { dbRepo } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(getClientKey(req, "auth:login"), 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: `Too many login attempts. Retry in ${rl.retryAfterSeconds}s.` }, { status: 429 });
    }
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const user = await dbRepo.findUserByEmail(parsed.data.email);
    if (!user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const profile = await dbRepo.getProfile(user.id);
    if (profile) {
      profile.role = user.role;
      profile.email_verified = user.email_verified;
    }
    const res = NextResponse.json({
      user: { id: user.id, email: user.email, role: user.role, email_verified: user.email_verified },
      profile,
    });
    await setSessionCookie(res, user.id, user.email, user.role);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
