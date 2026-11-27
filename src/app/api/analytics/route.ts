import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { computeStudentAnalytics, generateSelfAnalysisReport } from "@/lib/analytics";

export async function GET() {
  try {
    const { userId } = await requireAuth();
    const [analytics, reports, quizAttempts, testAttempts] = await Promise.all([
      computeStudentAnalytics(userId),
      dbRepo.listProgressReports(userId),
      dbRepo.listQuizAttempts(userId),
      dbRepo.listTestAttempts(userId),
    ]);
    return NextResponse.json({
      analytics,
      reports,
      quizAttempts,
      testAttempts,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to compute analytics" }, { status: 500 });
  }
}

export async function POST() {
  try {
    const { userId } = await requireAuth();
    const report = await generateSelfAnalysisReport(userId);
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to generate AI self-analysis report" }, { status: 500 });
  }
}
