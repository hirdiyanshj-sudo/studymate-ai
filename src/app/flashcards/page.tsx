"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/context/AppContext";
import type { Flashcard, StudyMaterial } from "@/types";

export default function FlashcardsPage() {
  const { subjects } = useApp();
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [deckFilter, setDeckFilter] = useState("all");
  const [dueOnly, setDueOnly] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Manual create
  const [showCreate, setShowCreate] = useState(false);
  const [subject, setSubject] = useState("Mathematics");
  const [deckName, setDeckName] = useState("Core Formulas");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [hint, setHint] = useState("");

  // AI Generate
  const [showAI, setShowAI] = useState(false);
  const [aiSubject, setAiSubject] = useState("Data Structures");
  const [aiTopic, setAiTopic] = useState("Trees & Graph Algorithms");
  const [aiMaterialId, setAiMaterialId] = useState("");
  const [aiCount, setAiCount] = useState(5);
  const [generating, setGenerating] = useState(false);

  const loadAll = useCallback(async () => {
    const [fRes, mRes] = await Promise.all([fetch("/api/flashcards"), fetch("/api/materials")]);
    if (fRes.ok) {
      const d = await fRes.json();
      setCards(d.cards ?? []);
    }
    if (mRes.ok) {
      const m = await mRes.json();
      setMaterials(m.materials ?? []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const nowIso = new Date().toISOString();
  const decks = Array.from(new Set(cards.map((c) => c.deck_name)));
  const visibleCards = cards.filter((c) => {
    const matchDeck = deckFilter === "all" || c.deck_name === deckFilter;
    const matchDue = !dueOnly || c.next_review_at <= nowIso || c.status === "need_revision";
    return matchDeck && matchDue;
  });

  const activeCard = visibleCards[currentIndex] ?? visibleCards[0] ?? null;
  const dueCount = cards.filter((c) => c.next_review_at <= nowIso || c.status === "need_revision").length;

  async function handleReview(outcome: "known" | "need_revision") {
    if (!activeCard) return;
    const res = await fetch(`/api/flashcards/${activeCard.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outcome }),
    });
    if (res.ok) {
      const data = await res.json();
      setCards((prev) => prev.map((c) => (c.id === activeCard.id ? data.card : c)));
      setFlipped(false);
      setCurrentIndex((idx) => (idx + 1 < visibleCards.length ? idx + 1 : 0));
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/flashcards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject_name: subject,
        deck_name: deckName,
        front,
        back,
        hint,
      }),
    });
    if (res.ok) {
      setFront("");
      setBack("");
      setHint("");
      setShowCreate(false);
      await loadAll();
    }
  }

  async function handleAIGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "ai_generate",
          subject_name: aiSubject,
          topic: aiTopic,
          material_id: aiMaterialId || undefined,
          count: aiCount,
        }),
      });
      if (res.ok) {
        setShowAI(false);
        await loadAll();
      }
    } finally {
      setGenerating(false);
    }
  }

  async function deleteCard(id: string) {
    await fetch(`/api/flashcards/${id}`, { method: "DELETE" });
    setCards((prev) => prev.filter((c) => c.id !== id));
    setCurrentIndex(0);
  }

  return (
    <AppShell
      title="Flashcards & Memory Training"
      subtitle="SM-2 spaced repetition decks, 3D flip cards & AI deck generation"
    >
      <div className="space-y-6">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deckFilter}
              onChange={(e) => {
                setDeckFilter(e.target.value);
                setCurrentIndex(0);
                setFlipped(false);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900"
            >
              <option value="all">All Decks ({cards.length})</option>
              {decks.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <button
              onClick={() => {
                setDueOnly((v) => !v);
                setCurrentIndex(0);
              }}
              className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                dueOnly
                  ? "bg-amber-600 text-white"
                  : "border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300"
              }`}
            >
              Due for Review ({dueCount})
            </button>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowCreate((v) => !v);
                setShowAI(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
            >
              <Plus className="h-3.5 w-3.5" /> New Card
            </button>
            <button
              onClick={() => {
                setShowAI((v) => !v);
                setShowCreate(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Sparkles className="h-3.5 w-3.5" /> AI Generate Deck
            </button>
          </div>
        </div>

        {/* Manual Form */}
        {showCreate && (
          <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-bold">Create Flashcard</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <select value={subject} onChange={(e) => setSubject(e.target.value)} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
              <input value={deckName} onChange={(e) => setDeckName(e.target.value)} placeholder="Deck name…" className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              <textarea required value={front} onChange={(e) => setFront(e.target.value)} placeholder="Front (Question / Concept)…" rows={2} className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800" />
              <textarea required value={back} onChange={(e) => setBack(e.target.value)} placeholder="Back (Answer / Formula)…" rows={2} className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Optional memory hint…" className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            <button type="submit" className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Save Flashcard</button>
          </form>
        )}

        {/* AI Deck Generator */}
        {showAI && (
          <form onSubmit={handleAIGenerate} className="rounded-2xl border border-indigo-200 bg-white p-5 dark:border-indigo-900 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-bold">AI Flashcard Generator</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <select value={aiSubject} onChange={(e) => setAiSubject(e.target.value)} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
              <input required value={aiTopic} onChange={(e) => setAiTopic(e.target.value)} placeholder="Topic…" className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
              <select value={aiMaterialId} onChange={(e) => setAiMaterialId(e.target.value)} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
                <option value="">From Topic Knowledge</option>
                {materials.map((m) => <option key={m.id} value={m.id}>Doc: {m.title}</option>)}
              </select>
              <input type="number" min={2} max={12} value={aiCount} onChange={(e) => setAiCount(Number(e.target.value))} className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <button type="submit" disabled={generating} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
              {generating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Generate Flashcards
            </button>
          </form>
        )}

        {/* Interactive 3D Flip Stage */}
        {activeCard ? (
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                Card {currentIndex + 1} of {visibleCards.length} • {activeCard.subject_name} ({activeCard.deck_name})
              </span>
              <span>
                Next review: {new Date(activeCard.next_review_at).toLocaleDateString()} • Interval: {activeCard.interval_days}d
              </span>
            </div>

            <div
              onClick={() => setFlipped((f) => !f)}
              className="perspective-1000 h-72 cursor-pointer select-none"
            >
              <div
                className={`transform-style-3d relative h-full w-full transition-transform duration-500 ${
                  flipped ? "rotate-y-180" : ""
                }`}
              >
                {/* Front */}
                <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase text-indigo-600">
                    <span>Question</span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <RotateCw className="h-3.5 w-3.5" /> Click to flip
                    </span>
                  </div>
                  <p className="text-center text-lg font-bold text-slate-900 dark:text-white">
                    {activeCard.front}
                  </p>
                  <p className="text-center text-xs text-slate-400">
                    {activeCard.hint ? `Hint: ${activeCard.hint}` : "Tap card to reveal answer"}
                  </p>
                </div>

                {/* Back */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-indigo-300 bg-indigo-50/70 p-7 shadow-sm dark:border-indigo-800 dark:bg-indigo-950/50">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase text-indigo-700 dark:text-indigo-300">
                    <span>Answer &amp; Explanation</span>
                    <span className="capitalize">{activeCard.status.replace("_", " ")}</span>
                  </div>
                  <p className="text-center text-base font-medium text-slate-900 dark:text-slate-100">
                    {activeCard.back}
                  </p>
                  <p className="text-center text-xs text-slate-500">Rate your recall below</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setFlipped(false);
                    setCurrentIndex((i) => (i - 1 + visibleCards.length) % visibleCards.length);
                  }}
                  className="rounded-xl border border-slate-300 p-2.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  aria-label="Previous card"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    setFlipped(false);
                    setCurrentIndex((i) => (i + 1) % visibleCards.length);
                  }}
                  className="rounded-xl border border-slate-300 p-2.5 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  aria-label="Next card"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex gap-2.5">
                <button
                  onClick={() => handleReview("need_revision")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Need Revision
                </button>
                <button
                  onClick={() => handleReview("known")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark as Known
                </button>
                <button
                  onClick={() => deleteCard(activeCard.id)}
                  className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:text-rose-500 dark:border-slate-700"
                  aria-label="Delete flashcard"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <Layers className="mx-auto mb-2 h-8 w-8 text-slate-400" />
            <p className="text-sm text-slate-500">No flashcards match this filter. Create one or generate an AI deck!</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
