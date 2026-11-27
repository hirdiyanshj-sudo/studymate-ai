import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { computeStudentAnalytics } from "@/lib/analytics";

export async function GET() {
  try {
    const { userId } = await requireAuth();
    const [goals, sessions] = await Promise.all([
      dbRepo.listStudyGoals(userId),
      dbRepo.listStudySessions(userId),
    ]);
    return NextResponse.json({ goals, sessions });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load study planner" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId, profile } = await requireAuth();
    const body = await req.json();

    // Log a completed study timer session
    if (body.kind === "session") {
      const session = await dbRepo.createStudySession(userId, {
        subject_name: String(body.subject_name || "General Studies"),
        topic_name: String(body.topic_name || "Focused Study"),
        duration_minutes: Math.max(1, Number(body.duration_minutes) || 25),
        session_type: body.session_type || "focus",
        notes: String(body.notes || ""),
      });
      return NextResponse.json({ session }, { status: 201 });
    }

    // AI-recommended study plan based on exam date, daily available time & weak areas
    if (body.kind === "ai_plan") {
      const examDate = String(body.exam_date || "");
      const dailyHours = Math.max(1, Math.min(10, Number(body.daily_hours) || 2));
      const targetMins = Math.round(dailyHours * 60);
      const analytics = await computeStudentAnalytics(userId);
      const subjects = profile.subjects.length > 0 ? profile.subjects : ["Mathematics", "Physics", "Computer Science"];
      const weakSet = new Set(analytics.weakTopics.map((w) => w.subject));

      const orderedSubjects = [
        ...subjects.filter((s) => weakSet.has(s) || s === analytics.weakestSubject),
        ...subjects.filter((s) => !weakSet.has(s) && s !== analytics.weakestSubject),
      ];

      const createdGoals = [];
      for (let dayOffset = 0; dayOffset < 5; dayOffset++) {
        const dt = new Date();
        dt.setDate(dt.getDate() + dayOffset);
        const dateStr = dt.toISOString().slice(0, 10);
        const sub = orderedSubjects[dayOffset % orderedSubjects.length];
        const weakTopic = analytics.weakTopics.find((w) => w.subject === sub)?.topic;
        const isRevisionDay = dayOffset === 4 || weakSet.has(sub);

        const g = await dbRepo.createStudyGoal(userId, {
          title: weakTopic
            ? `Targeted Study & Practice: ${weakTopic}`
            : `${isRevisionDay ? "Revision & Mock Practice" : "Core Concept Mastery"}: ${sub}`,
          subject_name: sub,
          target_minutes: targetMins,
          scheduled_date: dateStr,
          start_time: dayOffset % 2 === 0 ? "09:00" : "17:00",
          goal_type: isRevisionDay ? "revision_reminder" : "exam_prep",
          exam_date: examDate || null,
          is_completed: false,
        });
        createdGoals.push(g);
      }
      return NextResponse.json({ goals: createdGoals }, { status: 201 });
    }

    // Create a manual goal
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Goal title is required." }, { status: 400 });
    }
    const goal = await dbRepo.createStudyGoal(userId, {
      title,
      subject_name: String(body.subject_name || "General Studies"),
      target_minutes: Math.max(10, Number(body.target_minutes) || 45),
      scheduled_date: String(body.scheduled_date || new Date().toISOString().slice(0, 10)),
      start_time: String(body.start_time || "09:00"),
      goal_type: body.goal_type || "daily",
      exam_date: body.exam_date || null,
      is_completed: false,
    });
    return NextResponse.json({ goal }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to save study plan item" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const body = await req.json();
    await dbRepo.toggleStudyGoal(userId, String(body.id), Boolean(body.is_completed));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update goal" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing goal id" }, { status: 400 });
    await dbRepo.deleteStudyGoal(userId, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to delete goal" }, { status: 500 });
  }
}
