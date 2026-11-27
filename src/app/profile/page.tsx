"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Save, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import { SCHOOL_CLASSES } from "@/lib/classes";

export default function ProfilePage() {
  const { profile, subjects, refreshSession } = useApp();
  const [name, setName] = useState("");
  const [educationLevel, setEducationLevel] = useState("Undergraduate");
  const [classOrSemester, setClassOrSemester] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [examGoals, setExamGoals] = useState("");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(120);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setEducationLevel(profile.education_level);
      setClassOrSemester(profile.class_or_semester);
      setSelectedSubjects(profile.subjects ?? []);
      setExamGoals(profile.exam_goals);
      setDailyGoalMinutes(profile.daily_goal_minutes || 120);
    }
  }, [profile]);

  function toggleSubject(s: string) {
    setSelectedSubjects((prev) =>
      prev.includes(s) ? prev.filter((item) => item !== s) : [...prev, s]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          education_level: educationLevel,
          class_or_semester: classOrSemester,
          subjects: selectedSubjects,
          exam_goals: examGoals,
          daily_goal_minutes: dailyGoalMinutes,
        }),
      });
      if (res.ok) {
        await refreshSession();
        setSavedMsg("Profile updated successfully.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title="Student Profile"
      subtitle="Personalize your academic level, enrolled subjects & examination goals"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white">
            {(profile?.name || "S").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-bold">{profile?.name}</h2>
            <p className="text-xs text-slate-500">
              {profile?.email} • {profile?.study_streak ?? 0}-day active study streak
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <User className="h-4 w-4 text-indigo-600" />
              Academic Details
            </h3>
            {savedMsg && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" /> {savedMsg}
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Email (Account ID)</label>
              <input
                disabled
                value={profile?.email || ""}
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-800/50"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Education Level</label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option>Primary School (1st–5th Class)</option>
                <option>Middle School (6th–8th Class)</option>
                <option>Secondary School (9th–10th Class)</option>
                <option>Senior Secondary (11th–12th Class)</option>
                <option>School (1st–12th Class)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Class (1st–12th)</label>
              <select
                value={classOrSemester}
                onChange={(e) => setClassOrSemester(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {SCHOOL_CLASSES.map((cls) => (
                  <option key={cls.value} value={cls.value}>{cls.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold">Subjects</label>
            <div className="flex flex-wrap gap-1.5">
              {subjects.map((s) => {
                const active = selectedSubjects.includes(s.name);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSubject(s.name)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      active
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Examination Goals</label>
              <input
                value={examGoals}
                onChange={(e) => setExamGoals(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Daily Target (Minutes)</label>
              <input
                type="number"
                min={15}
                max={720}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Profile Changes
          </button>
        </form>
      </div>
    </AppShell>
  );
}
