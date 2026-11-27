import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { generateMaterialStudyPack } from "@/lib/ai/generators";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    const material = await dbRepo.getMaterial(userId, id);
    if (!material) return NextResponse.json({ error: "Material not found" }, { status: 404 });
    return NextResponse.json({ material });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load material" }, { status: 500 });
  }
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    const material = await dbRepo.getMaterial(userId, id);
    if (!material) return NextResponse.json({ error: "Material not found" }, { status: 404 });

    const studyPack = await generateMaterialStudyPack({
      title: material.title,
      subject: material.subject_name,
      extractedText: material.extracted_text,
    });
    const updated = await dbRepo.updateMaterialNotes(userId, id, studyPack);
    return NextResponse.json({ material: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to regenerate study notes" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth();
    const { id } = await context.params;
    await dbRepo.deleteMaterial(userId, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to delete material" }, { status: 500 });
  }
}
