import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { generateFlashcardsAI } from "@/lib/ai/generators";

export async function GET() {
  try {
    const { userId } = await requireAuth();
    const cards = await dbRepo.listFlashcards(userId);
    return NextResponse.json({ cards });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load flashcards" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const body = await req.json();

    if (body.mode === "ai_generate") {
      const subject = String(body.subject_name || "General Studies");
      const topic = String(body.topic || "Core Concepts");
      const deck = String(body.deck_name || `${subject}: ${topic}`);
      let sourceText = "";
      if (body.material_id) {
        const mat = await dbRepo.getMaterial(userId, String(body.material_id));
        if (mat) sourceText = mat.extracted_text;
      }

      const generated = await generateFlashcardsAI({
        subject,
        topic,
        sourceText,
        count: Number(body.count) || 5,
      });

      const createdCards = [];
      for (const c of generated) {
        const saved = await dbRepo.createFlashcard(userId, {
          subject_name: subject,
          deck_name: deck,
          front: c.front,
          back: c.back,
          hint: c.hint,
        });
        createdCards.push(saved);
      }
      return NextResponse.json({ cards: createdCards }, { status: 201 });
    }

    const front = String(body.front || "").trim();
    const back = String(body.back || "").trim();
    if (!front || !back) {
      return NextResponse.json({ error: "Question (front) and Answer (back) are required." }, { status: 400 });
    }

    const card = await dbRepo.createFlashcard(userId, {
      subject_name: String(body.subject_name || "General Studies"),
      deck_name: String(body.deck_name || "Custom Deck"),
      front,
      back,
      hint: String(body.hint || ""),
    });
    return NextResponse.json({ card }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to create flashcard" }, { status: 500 });
  }
}
