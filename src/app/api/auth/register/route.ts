import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { z } from "zod";
import { dbRepo, isSupabaseConfigured } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  education_level: z.string().trim().min(1).default("Undergraduate"),
  class_or_semester: z.string().trim().min(1).default("Semester 1"),
  subjects: z.array(z.string()).min(1).default(["Mathematics", "Physics", "Computer Science"]),
  exam_goals: z.string().trim().default("Master core subjects and excel in exams"),
});

export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(getClientKey(req, "auth:register"), 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: `Too many requests. Retry in ${rl.retryAfterSeconds}s.` }, { status: 429 });
    }
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    const existing = await dbRepo.findUserByEmail(parsed.data.email);
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const verifyToken = crypto.randomBytes(16).toString("hex");
    const verifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { userId, profile } = await dbRepo.createUserWithProfile({
      email: parsed.data.email,
      password_hash: passwordHash,
      name: parsed.data.name,
      education_level: parsed.data.education_level,
      class_or_semester: parsed.data.class_or_semester,
      subjects: parsed.data.subjects,
      exam_goals: parsed.data.exam_goals,
      role: "student",
      email_verified: false,
      verification_token: verifyToken,
      verification_expires_at: verifyExpires,
    });

    const res = NextResponse.json(
      {
        user: { id: userId, email: profile.email, role: "student", email_verified: false },
        profile,
        devVerificationToken: !process.env.SMTP_HOST && !isSupabaseConfigured() ? verifyToken : undefined,
      },
      { status: 201 }
    );
    await setSessionCookie(res, userId, profile.email, "student");
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
