import { dbRepo } from "./db";
import { callConfiguredLLM } from "./ai/provider";
import type { ProgressReport } from "@/types";

export interface DashboardAnalytics {
  totalStudyMinutes: number;
  totalStudyHours: number;
  totalQuizzesCompleted: number;
  totalTestsAttempted: number;
  averageQuizScore: number;
  averageTestScore: number;
  highestMarksPercent: number;
  lowestMarksPercent: number;
  overallProgressPercent: number;
  studyStreak: number;
  strongestSubject: string;
  weakestSubject: string;
  quizCompletionRate: number;
  revisionCompletionRate: number;
  subjectPerformance: Array<{
    subject: string;
    averageScore: number;
    attempts: number;
    knowledgeLevel: number;
    studyMinutes: number;
  }>;
  performanceOverTime: Array<{
    date: string;
    label: string;
    score: number;
    type: string;
  }>;
  answerBreakdown: Array<{ name: string; value: number }>;
  dailyStudyTime: Array<{ date: string; day: string; minutes: number }>;
  topicProgress: Array<{
    topic: string;
    subject: string;
    accuracy: number;
    attempts: number;
  }>;
  weakTopics: Array<{ topic: string; subject: string; accuracy: number; wrongCount: number }>;
  chapterProgress: Array<{
    chapter_name: string;
    subject_name: string;
    class_level: string;
    completion_percent: number;
    accuracy_percent: number;
  }>;
  recentActivities: Array<{
    id: string;
    title: string;
    kind: "quiz" | "test" | "study" | "revision";
    meta: string;
    timestamp: string;
  }>;
}

export async function computeStudentAnalytics(userId: string): Promise<DashboardAnalytics> {
  const [profile, quizAttempts, testAttempts, sessions, answers, revisions, goals, chapterProgress] = await Promise.all([
    dbRepo.getProfile(userId),
    dbRepo.listQuizAttempts(userId),
    dbRepo.listTestAttempts(userId),
    dbRepo.listStudySessions(userId),
    dbRepo.listStudentAnswers(userId),
    dbRepo.listRevisionHistory(userId),
    dbRepo.listStudyGoals(userId),
    dbRepo.listChapterProgress(userId),
  ]);

  const submittedTests = testAttempts.filter((t) => t.status === "submitted");
  const totalStudyMinutes = sessions.reduce((acc, s) => acc + (s.duration_minutes || 0), 0);
  const totalStudyHours = Number((totalStudyMinutes / 60).toFixed(1));

  const quizPercentages = quizAttempts.map((q) => Number(q.percentage) || 0);
  const testPercentages = submittedTests.map((t) => Number(t.percentage) || 0);
  const allPercentages = [...quizPercentages, ...testPercentages];

  const averageQuizScore =
    quizPercentages.length > 0
      ? Number((quizPercentages.reduce((a, b) => a + b, 0) / quizPercentages.length).toFixed(1))
      : 0;
  const averageTestScore =
    testPercentages.length > 0
      ? Number((testPercentages.reduce((a, b) => a + b, 0) / testPercentages.length).toFixed(1))
      : 0;
  const highestMarksPercent = allPercentages.length > 0 ? Number(Math.max(...allPercentages).toFixed(1)) : 0;
  const lowestMarksPercent = allPercentages.length > 0 ? Number(Math.min(...allPercentages).toFixed(1)) : 0;

  // Subject-wise aggregation
  const subjectMap = new Map<string, { scores: number[]; minutes: number }>();
  for (const s of profile?.subjects ?? ["Mathematics", "Physics", "Computer Science"]) {
    subjectMap.set(s, { scores: [], minutes: 0 });
  }
  for (const q of quizAttempts) {
    const entry = subjectMap.get(q.subject_name) ?? { scores: [], minutes: 0 };
    entry.scores.push(Number(q.percentage) || 0);
    subjectMap.set(q.subject_name, entry);
  }
  for (const t of submittedTests) {
    const entry = subjectMap.get(t.subject_name) ?? { scores: [], minutes: 0 };
    entry.scores.push(Number(t.percentage) || 0);
    subjectMap.set(t.subject_name, entry);
  }
  for (const ss of sessions) {
    const entry = subjectMap.get(ss.subject_name) ?? { scores: [], minutes: 0 };
    entry.minutes += ss.duration_minutes || 0;
    subjectMap.set(ss.subject_name, entry);
  }

  const subjectPerformance = Array.from(subjectMap.entries()).map(([subject, val]) => {
    const avg = val.scores.length > 0 ? Number((val.scores.reduce((a, b) => a + b, 0) / val.scores.length).toFixed(1)) : 0;
    const knowledgeLevel = val.scores.length > 0 ? avg : Math.min(100, Math.round((val.minutes / 60) * 20));
    return {
      subject,
      averageScore: avg,
      attempts: val.scores.length,
      knowledgeLevel,
      studyMinutes: val.minutes,
    };
  });

  const scoredSubjects = subjectPerformance.filter((s) => s.attempts > 0).sort((a, b) => b.averageScore - a.averageScore);
  const strongestSubject = scoredSubjects[0]?.subject ?? (profile?.subjects[0] || "Not assessed yet");
  const weakestSubject =
    scoredSubjects.length > 1
      ? scoredSubjects[scoredSubjects.length - 1].subject
      : scoredSubjects[0]?.averageScore < 70
      ? scoredSubjects[0].subject
      : "None identified yet";

  // Performance over time
  const timeline = [
    ...quizAttempts.map((q) => ({
      date: q.completed_at,
      label: q.completed_at.slice(5, 10),
      score: Number(q.percentage),
      type: `Quiz: ${q.subject_name}`,
    })),
    ...submittedTests.map((t) => ({
      date: t.submitted_at || t.started_at,
      label: (t.submitted_at || t.started_at).slice(5, 10),
      score: Number(t.percentage),
      type: `Test: ${t.subject_name}`,
    })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  // Correct vs incorrect breakdown
  const totalCorrect =
    quizAttempts.reduce((a, q) => a + q.correct_count, 0) +
    submittedTests.reduce((a, t) => a + t.correct_count, 0);
  const totalIncorrect =
    quizAttempts.reduce((a, q) => a + q.incorrect_count, 0) +
    submittedTests.reduce((a, t) => a + t.incorrect_count, 0);

  const answerBreakdown = [
    { name: "Correct Answers", value: totalCorrect },
    { name: "Incorrect Answers", value: totalIncorrect },
  ];

  // Daily study time (last 7 days)
  const dailyStudyTime: Array<{ date: string; day: string; minutes: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const isoDate = d.toISOString().slice(0, 10);
    const dayLabel = d.toLocaleDateString("en-US", { weekday: "short" });
    const mins = sessions
      .filter((s) => s.started_at.slice(0, 10) === isoDate)
      .reduce((a, s) => a + (s.duration_minutes || 0), 0);
    dailyStudyTime.push({ date: isoDate, day: dayLabel, minutes: mins });
  }

  // Topic-wise accuracy from student_answers
  const topicMap = new Map<string, { subject: string; total: number; correct: number }>();
  for (const ans of answers) {
    const key = `${ans.subject_name}::${ans.topic_name}`;
    const entry = topicMap.get(key) ?? { subject: ans.subject_name, total: 0, correct: 0 };
    entry.total += 1;
    if (ans.is_correct) entry.correct += 1;
    topicMap.set(key, entry);
  }
  const topicProgress = Array.from(topicMap.entries()).map(([key, v]) => ({
    topic: key.split("::")[1],
    subject: v.subject,
    accuracy: Math.round((v.correct / v.total) * 100),
    attempts: v.total,
  }));

  const weakTopics = topicProgress
    .filter((t) => t.accuracy < 75)
    .map((t) => ({
      topic: t.topic,
      subject: t.subject,
      accuracy: t.accuracy,
      wrongCount: Math.max(1, Math.round(t.attempts * (1 - t.accuracy / 100))),
    }))
    .sort((a, b) => a.accuracy - b.accuracy);

  const completedGoals = goals.filter((g) => g.is_completed).length;
  const quizCompletionRate =
    quizAttempts.length > 0
      ? Math.round((quizAttempts.filter((q) => q.status === "completed").length / quizAttempts.length) * 100)
      : 0;
  const revisionReminders = goals.filter((g) => g.goal_type === "revision_reminder").length;
  const revisionCompletionRate =
    revisions.length > 0
      ? Math.min(100, Math.round((revisions.length / Math.max(1, revisions.length + revisionReminders)) * 100))
      : 0;

  const overallProgressPercent = Math.min(
    100,
    Math.round(
      (allPercentages.length > 0 ? allPercentages.reduce((a, b) => a + b, 0) / allPercentages.length : 0) * 0.6 +
        (goals.length > 0 ? (completedGoals / goals.length) * 100 : 0) * 0.25 +
        Math.min(100, totalStudyHours * 10) * 0.15
    )
  );

  const recentActivities = [
    ...quizAttempts.slice(0, 4).map((q) => ({
      id: q.id,
      title: `Completed ${q.subject_name} Quiz`,
      kind: "quiz" as const,
      meta: `${q.percentage}% (${q.correct_count}/${q.correct_count + q.incorrect_count} correct)`,
      timestamp: q.completed_at,
    })),
    ...submittedTests.slice(0, 4).map((t) => ({
      id: t.id,
      title: t.title,
      kind: "test" as const,
      meta: `${t.score}/${t.max_score} marks (${t.percentage}%)`,
      timestamp: t.submitted_at || t.started_at,
    })),
    ...sessions.slice(0, 4).map((s) => ({
      id: s.id,
      title: `${s.subject_name}: ${s.topic_name || "Focus Study"}`,
      kind: "study" as const,
      meta: `${s.duration_minutes} mins (${s.session_type})`,
      timestamp: s.started_at,
    })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 8);

  return {
    totalStudyMinutes,
    totalStudyHours,
    totalQuizzesCompleted: quizAttempts.length,
    totalTestsAttempted: submittedTests.length,
    averageQuizScore,
    averageTestScore,
    highestMarksPercent,
    lowestMarksPercent,
    overallProgressPercent,
    studyStreak: profile?.study_streak ?? 0,
    strongestSubject,
    weakestSubject,
    quizCompletionRate,
    revisionCompletionRate,
    subjectPerformance,
    performanceOverTime: timeline,
    answerBreakdown,
    dailyStudyTime,
    topicProgress,
    weakTopics,
    chapterProgress: chapterProgress.map((c: any) => ({
      chapter_name: String(c.chapter_name || ""),
      subject_name: String(c.subject_name || ""),
      class_level: String(c.class_level || ""),
      completion_percent: Number(c.completion_percent || 0),
      accuracy_percent: Number(c.accuracy_percent || 0),
    })),
    recentActivities,
  };
}

export async function generateSelfAnalysisReport(userId: string): Promise<ProgressReport> {
  const analytics = await computeStudentAnalytics(userId);
  const profile = await dbRepo.getProfile(userId);

  const llm = await callConfiguredLLM(
    [
      {
        role: "system",
        content:
          "You are an academic performance mentor. Analyze the student's real metrics and return JSON ONLY: {summary: string, strengths: string[], weak_subjects: string[], weak_topics: string[], repeated_mistakes: string[], consistency_note: string, recommendations: string[]}. Be actionable and concrete.",
      },
      {
        role: "user",
        content: JSON.stringify({
          student: profile?.name,
          examGoals: profile?.exam_goals,
          totalStudyHours: analytics.totalStudyHours,
          studyStreak: analytics.studyStreak,
          averageQuizScore: analytics.averageQuizScore,
          averageTestScore: analytics.averageTestScore,
          strongestSubject: analytics.strongestSubject,
          weakestSubject: analytics.weakestSubject,
          subjectPerformance: analytics.subjectPerformance,
          weakTopics: analytics.weakTopics,
          dailyStudyTime: analytics.dailyStudyTime,
        }),
      },
    ],
    { jsonMode: true, temperature: 0.35, maxTokens: 1200 }
  );

  if (llm && !llm.usedFallback && llm.text) {
    try {
      const cleaned = llm.text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      if (parsed?.summary) {
        return dbRepo.createProgressReport(userId, {
          summary: String(parsed.summary),
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
          weak_subjects: Array.isArray(parsed.weak_subjects) ? parsed.weak_subjects.map(String) : [],
          weak_topics: Array.isArray(parsed.weak_topics) ? parsed.weak_topics.map(String) : [],
          repeated_mistakes: Array.isArray(parsed.repeated_mistakes) ? parsed.repeated_mistakes.map(String) : [],
          consistency_note: String(parsed.consistency_note || ""),
          recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.map(String) : [],
          metrics_snapshot: {
            averageQuizScore: analytics.averageQuizScore,
            averageTestScore: analytics.averageTestScore,
            totalStudyHours: analytics.totalStudyHours,
          },
        });
      }
    } catch {
      // fall through to deterministic analysis
    }
  }

  const weakSubs = analytics.subjectPerformance
    .filter((s) => s.attempts > 0 && s.averageScore < 75)
    .map((s) => `${s.subject} (${s.averageScore}%)`);
  const strongSubs = analytics.subjectPerformance
    .filter((s) => s.attempts > 0 && s.averageScore >= 75)
    .map((s) => `${s.subject} (${s.averageScore}%)`);
  const weakTops = analytics.weakTopics.map((w) => `${w.topic} in ${w.subject} (${w.accuracy}% accuracy)`);
  const activeDays = analytics.dailyStudyTime.filter((d) => d.minutes > 0).length;

  return dbRepo.createProgressReport(userId, {
    summary: `Across ${analytics.totalQuizzesCompleted} quizzes and ${analytics.totalTestsAttempted} sample tests (${analytics.totalStudyHours}h total study time), your strongest subject is ${analytics.strongestSubject} while ${analytics.weakestSubject !== "None identified yet" ? analytics.weakestSubject : "new unexplored subjects"} offers the highest score improvement opportunity.`,
    strengths:
      strongSubs.length > 0
        ? strongSubs
        : [`Consistent engagement (${analytics.studyStreak}-day study streak)`],
    weak_subjects: weakSubs.length > 0 ? weakSubs : ["No major subject deficits recorded yet — keep testing across subjects."],
    weak_topics: weakTops.length > 0 ? weakTops : ["Complete more topic quizzes to isolate micro-topic gaps."],
    repeated_mistakes:
      analytics.weakTopics.length > 0
        ? analytics.weakTopics.slice(0, 3).map((w) => `Errors recurring in ${w.topic} (${w.subject}) — review core formulas & boundary conditions.`)
        : ["No recurring error clusters detected yet."],
    consistency_note: `Studied on ${activeDays} of the last 7 days with a ${analytics.studyStreak}-day streak.`,
    recommendations: [
      analytics.weakTopics[0]
        ? `Schedule a 30-minute Revision Test focused on ${analytics.weakTopics[0].topic} (${analytics.weakTopics[0].subject}).`
        : "Take a mixed-subject Sample Test Paper to establish baseline topic mastery.",
      `Use AI Tutor's Numerical or Exam Mode on ${analytics.weakestSubject !== "None identified yet" ? analytics.weakestSubject : "your target exam subject"} to strengthen step-by-step problem solving.`,
      "Review due Flashcards daily using spaced repetition to lock in long-term retention.",
    ],
    metrics_snapshot: {
      averageQuizScore: analytics.averageQuizScore,
      averageTestScore: analytics.averageTestScore,
      totalStudyHours: analytics.totalStudyHours,
    },
  });
}
