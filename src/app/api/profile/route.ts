import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";

export async function GET() {
  try {
    const { profile } = await requireAuth();
    return NextResponse.json({ profile });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const body = await req.json();

    if (body.currentPassword && body.newPassword) {
      const user = await dbRepo.findUserById(userId);
      if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
      const valid = await bcrypt.compare(String(body.currentPassword), user.password_hash);
      if (!valid) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
      }
      if (String(body.newPassword).length < 6) {
        return NextResponse.json({ error: "New password must be at least 6 characters." }, { status: 400 });
      }
      const newHash = await bcrypt.hash(String(body.newPassword), 10);
      await dbRepo.updatePassword(userId, newHash);
      return NextResponse.json({ ok: true, message: "Password updated successfully." });
    }

    const updated = await dbRepo.updateProfile(userId, {
      name: body.name,
      education_level: body.education_level,
      class_or_semester: body.class_or_semester,
      subjects: Array.isArray(body.subjects) ? body.subjects : undefined,
      exam_goals: body.exam_goals,
      daily_goal_minutes: body.daily_goal_minutes ? Number(body.daily_goal_minutes) : undefined,
      preferred_teaching_mode: body.preferred_teaching_mode,
      theme_preference: body.theme_preference,
    });

    return NextResponse.json({ profile: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
