"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  Pause,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import type { StudyGoal, StudySession } from "@/types";

export default function PlannerPage() {
  const { subjects } = useApp();
  const [goals, setGoals] = useState<StudyGoal[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);

  // New goal form
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Mathematics");
  const [minutes, setMinutes] = useState(45);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("10:00");
  const [goalType, setGoalType] = useState<StudyGoal["goal_type"]>("daily");

  // AI Schedule Builder
  const [examDate, setExamDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [dailyHours, setDailyHours] = useState(2);
  const [buildingPlan, setBuildingPlan] = useState(false);

  // Study Session Focus Timer
  const [timerSubject, setTimerSubject] = useState("Mathematics");
  const [timerTopic, setTimerTopic] = useState("Practice Set");
  const [presetMins, setPresetMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  const loadPlanner = useCallback(async () => {
    const res = await fetch("/api/planner");
    if (res.ok) {
      const data = await res.json();
      setGoals(data.goals ?? []);
      setSessions(data.sessions ?? []);
    }
  }, []);

  useEffect(() => {
    loadPlanner();
  }, [loadPlanner]);

  const completeTimerSession = useCallback(async (elapsedMins: number) => {
    setRunning(false);
    const res = await fetch("/api/planner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "session",
        subject_name: timerSubject,
        topic_name: timerTopic,
        duration_minutes: Math.max(1, elapsedMins),
        session_type: "focus",
      }),
    });
    if (res.ok) {
      await loadPlanner();
      setSecondsLeft(presetMins * 60);
    }
  }, [loadPlanner, presetMins, timerSubject, timerTopic]);

  useEffect(() => {
    if (!running) return;
    if (secondsLeft <= 0) {
      completeTimerSession(presetMins);
      return;
    }
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [running, secondsLeft, presetMins, completeTimerSession]);

  async function addGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await fetch("/api/planner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        subject_name: subject,
        target_minutes: minutes,
        scheduled_date: date,
        start_time: time,
        goal_type: goalType,
      }),
    });
    if (res.ok) {
      setTitle("");
      await loadPlanner();
    }
  }

  async function toggleGoal(goal: StudyGoal) {
    await fetch("/api/planner", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: goal.id, is_completed: !goal.is_completed }),
    });
    setGoals((prev) =>
      prev.map((g) => (g.id === goal.id ? { ...g, is_completed: !g.is_completed } : g))
    );
  }

  async function deleteGoal(id: string) {
    await fetch(`/api/planner?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }

  async function generateAISchedule(e: React.FormEvent) {
    e.preventDefault();
    setBuildingPlan(true);
    try {
      const res = await fetch("/api/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "ai_plan",
          exam_date: examDate,
          daily_hours: dailyHours,
        }),
      });
      if (res.ok) await loadPlanner();
    } finally {
      setBuildingPlan(false);
    }
  }

  function downloadCalendarICS() {
    const events = goals
      .map((g) => {
        const dt = g.scheduled_date.replace(/-/g, "");
        const hm = (g.start_time || "09:00").replace(":", "") + "00";
        return [
          "BEGIN:VEVENT",
          `SUMMARY:${g.title} (${g.subject_name})`,
          `DTSTART:${dt}T${hm}`,
          `DESCRIPTION:StudyMate AI ${g.goal_type} (${g.target_minutes} mins)`,
          "END:VEVENT",
        ].join("\n");
      })
      .join("\n");
    const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//StudyMate AI//Planner//EN\n${events}\nEND:VCALENDAR`;
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "studymate-schedule.ics";
    a.click();
    URL.revokeObjectURL(url);
  }

  // Group subject time allocation from goals
  const allocation = new Map<string, number>();
  for (const g of goals) {
    allocation.set(g.subject_name, (allocation.get(g.subject_name) ?? 0) + g.target_minutes);
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <AppShell
      title="Personalised Study Planner"
      subtitle="AI exam schedules, daily goals, calendar export (.ics) & focus session timer"
    >
      <div className="space-y-6">
        {/* Top Row: Focus Timer + AI Exam Planner */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Study Session Timer */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Clock className="h-4 w-4 text-indigo-600" />
              Study Session Focus Timer
            </h2>
            <div className="mt-4 flex flex-col items-center rounded-2xl bg-slate-50 p-6 dark:bg-slate-800/60">
              <span className="font-mono text-4xl font-extrabold tracking-tight text-indigo-600 dark:text-indigo-400">
                {mm}:{ss}
              </span>
              <div className="mt-4 grid w-full gap-2 sm:grid-cols-3">
                <select
                  value={timerSubject}
                  onChange={(e) => setTimerSubject(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
                <input
                  value={timerTopic}
                  onChange={(e) => setTimerTopic(e.target.value)}
                  placeholder="Topic…"
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <select
                  value={presetMins}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    setPresetMins(m);
                    if (!running) setSecondsLeft(m * 60);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value={15}>15 mins</option>
                  <option value={25}>25 mins (Pomodoro)</option>
                  <option value={45}>45 mins</option>
                  <option value={60}>60 mins</option>
                </select>
              </div>
              <div className="mt-4 flex gap-2.5">
                <button
                  onClick={() => setRunning((r) => !r)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {running ? "Pause" : "Start Focus"}
                </button>
                <button
                  onClick={() => {
                    const spent = Math.max(1, Math.round((presetMins * 60 - secondsLeft) / 60));
                    completeTimerSession(spent);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900"
                >
                  <Square className="h-3.5 w-3.5" /> Log &amp; Finish
                </button>
              </div>
            </div>
          </div>

          {/* AI Schedule Generator */}
          <form
            onSubmit={generateAISchedule}
            className="flex flex-col justify-between rounded-2xl border border-indigo-200 bg-white p-5 dark:border-indigo-900 dark:bg-slate-900"
          >
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                AI Exam Preparation Schedule Generator
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Prioritizes your weakest subjects and schedules spaced revision blocks automatically.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Target Exam Date</label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Available Study Hours / Day</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={dailyHours}
                    onChange={(e) => setDailyHours(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={buildingPlan}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {buildingPlan && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Generate 5-Day Smart Plan
              </button>
              <button
                type="button"
                onClick={downloadCalendarICS}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Calendar className="h-3.5 w-3.5" /> Export Calendar (.ics)
              </button>
            </div>
          </form>
        </div>

        {/* Add Manual Goal */}
        <form
          onSubmit={addGoal}
          className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="mb-3 text-sm font-bold">Add Study Goal or Revision Reminder</h3>
          <div className="grid gap-3 sm:grid-cols-6">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Goal title (e.g., Revise Thermodynamics laws)"
              className="sm:col-span-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex gap-1.5">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-1/2 rounded-xl border border-slate-300 bg-slate-50 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="number"
                min={10}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="w-1/2 rounded-xl border border-slate-300 bg-slate-50 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="flex gap-1.5">
              <select
                value={goalType}
                onChange={(e) => setGoalType(e.target.value as any)}
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="exam_prep">Exam Prep</option>
                <option value="revision_reminder">Reminder</option>
              </select>
              <button type="submit" className="rounded-xl bg-indigo-600 px-3 text-white hover:bg-indigo-700" aria-label="Add goal">
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </form>

        {/* Weekly Schedule & Subject Time Allocation */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            <h3 className="mb-3 text-sm font-bold">Scheduled Goals &amp; Reminders ({goals.length})</h3>
            <div className="space-y-2">
              {goals.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800"
                >
                  <button onClick={() => toggleGoal(g)} className="flex flex-1 items-start gap-2.5 text-left">
                    {g.is_completed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <div>
                      <p className={`text-xs font-semibold ${g.is_completed ? "line-through text-slate-400" : ""}`}>
                        {g.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {g.subject_name} • {g.scheduled_date} at {g.start_time} • {g.target_minutes} mins •{" "}
                        <span className="uppercase">{g.goal_type.replace("_", " ")}</span>
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => deleteGoal(g.id)}
                    className="rounded p-1 text-slate-400 hover:text-rose-500"
                    aria-label="Delete goal"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-sm font-bold">Subject Time Allocation</h3>
              <div className="space-y-2.5">
                {Array.from(allocation.entries()).map(([sub, mins]) => (
                  <div key={sub}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium">{sub}</span>
                      <span className="font-bold">{mins} mins</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-indigo-600" style={{ width: `${Math.min(100, (mins / 180) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-sm font-bold">Logged Focus Sessions ({sessions.length})</h3>
              <div className="space-y-2">
                {sessions.slice(0, 5).map((s) => (
                  <div key={s.id} className="flex justify-between text-xs">
                    <span className="truncate font-medium">{s.subject_name}: {s.topic_name}</span>
                    <span className="shrink-0 font-bold text-indigo-600">{s.duration_minutes}m</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
