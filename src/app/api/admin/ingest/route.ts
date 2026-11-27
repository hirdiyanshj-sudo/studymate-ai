import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ingestDocumentAndIndex, ingestOfficialUrl } from "@/lib/ingestion/pipeline";

function handleAdminErr(err: unknown) {
  if (err instanceof Error && err.message === "UNAUTHORIZED") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (err instanceof Error && err.message === "FORBIDDEN") {
    return NextResponse.json({ error: "Admin permissions required" }, { status: 403 });
  }
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "Official ingestion failed" },
    { status: 400 }
  );
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireAdmin();
    const ct = req.headers.get("content-type") || "";

    if (ct.includes("multipart/form-data")) {
      const fd = await req.formData();
      const file = fd.get("file");
      if (!file || !(file instanceof File) || file.size === 0) {
        return NextResponse.json({ error: "Missing study material file." }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const res = await ingestDocumentAndIndex({
        userId: null,
        buffer,
        fileName: file.name,
        mimeType: file.type,
        title: String(fd.get("title") || file.name.replace(/\.[^.]+$/, "")),
        classLevel: String(fd.get("class_level") || "Class 10"),
        subjectName: String(fd.get("subject_name") || "Mathematics"),
        academicYear: String(fd.get("academic_year") || "2025-26"),
        textbookId: fd.get("textbook_id") ? String(fd.get("textbook_id")) : null,
        sourceUrl: String(fd.get("source_url") || ""),
        isSystem: true,
      });
      return NextResponse.json(res, { status: 201 });
    }

    const body = await req.json();
    const res = await ingestOfficialUrl({
      adminUserId: userId,
      sourceUrl: String(body.source_url || ""),
      title: String(body.title || "Official CBSE Resource"),
      classLevel: String(body.class_level || "Class 10"),
      subjectName: String(body.subject_name || "Mathematics"),
      academicYear: String(body.academic_year || "2025-26"),
      textbookId: body.textbook_id ?? null,
    });
    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    return handleAdminErr(err);
  }
}
