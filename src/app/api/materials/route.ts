import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { ingestDocumentAndIndex } from "@/lib/ingestion/pipeline";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";

const ALLOWED_EXTENSIONS = new Set(["pdf", "docx", "pptx", "txt", "md", "csv", "png", "jpg", "jpeg", "webp"]);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export async function GET() {
  try {
    const { userId } = await requireAuth();
    const materials = await dbRepo.listMaterials(userId);
    return NextResponse.json({ materials });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load materials" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAuth();
    const rl = checkRateLimit(getClientKey(req, "materials:upload", userId), 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` }, { status: 429 });
    }
    const formData = await req.formData();
    const file = formData.get("file");
    const subject = String(formData.get("subject") || "General Studies");
    const classLevel = String(formData.get("class_level") || "All Classes");
    const academicYear = String(formData.get("academic_year") || "2025-26");
    const customTitle = String(formData.get("title") || "").trim();

    if (!file || !(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Please select a valid PDF, DOCX, PPTX, TXT, PNG, JPG, or WEBP file." }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "File size exceeds 15 MB limit." }, { status: 400 });
    }
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: `Unsupported file type ".${ext}". Allowed: PDF, DOCX, PPTX, TXT, MD, CSV, PNG, JPG, WEBP.` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const title = customTitle || file.name.replace(/\.[^.]+$/, "");
    const { material, parsedMeta } = await ingestDocumentAndIndex({
      userId,
      buffer,
      fileName: file.name,
      mimeType: file.type,
      title,
      classLevel,
      subjectName: subject,
      academicYear,
      isSystem: false,
    });

    return NextResponse.json({ material, ...parsedMeta }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}
