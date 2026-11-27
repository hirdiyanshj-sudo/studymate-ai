import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { parseStudyFile } from "@/lib/rag/parser";
import { generateMaterialStudyPack } from "@/lib/ai/generators";
import { generateEmbedding } from "@/lib/ai/embeddings";
import { dbRepo } from "@/lib/db";

const ALLOWED_INGESTION_HOSTS = new Set([
  "cbseacademic.nic.in",
  "www.cbse.gov.in",
  "cbse.gov.in",
  "ncert.nic.in",
  "epathshala.nic.in",
  "diksha.gov.in",
  "nroer.gov.in",
  "swayam.gov.in",
  "pmevidya.education.gov.in",
]);

export function isLegalOfficialSource(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  try {
    const u = new URL(rawUrl);
    if (!["https:", "http:"].includes(u.protocol)) {
      return { ok: false, error: "Only HTTP/HTTPS official URLs are permitted." };
    }
    if (!ALLOWED_INGESTION_HOSTS.has(u.hostname.toLowerCase())) {
      return {
        ok: false,
        error: `Domain "${u.hostname}" is not on the verified CBSE/NCERT/MoE official allowlist. Use file upload for private materials.`,
      };
    }
    return { ok: true, url: u };
  } catch {
    return { ok: false, error: "Invalid source URL." };
  }
}

export async function ingestDocumentAndIndex(params: {
  userId: string | null;
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  title: string;
  classLevel: string;
  subjectName: string;
  academicYear?: string;
  textbookId?: string | null;
  chapterId?: string | null;
  sourceUrl?: string;
  isSystem?: boolean;
}) {
  const parsed = await parseStudyFile(params.buffer, params.fileName, params.mimeType);

  const folder = params.userId || "system-library";
  const uploadDir = path.join(process.cwd(), "uploads", folder);
  fs.mkdirSync(uploadDir, { recursive: true });
  const safeName = `${crypto.randomUUID()}-${params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const storagePath = path.join(uploadDir, safeName);
  fs.writeFileSync(storagePath, params.buffer);

  const studyPack = await generateMaterialStudyPack({
    title: params.title,
    subject: params.subjectName,
    extractedText: parsed.extractedText,
  });

  const material = await dbRepo.createMaterial({
    user_id: params.userId,
    subject_name: params.subjectName,
    class_level: params.classLevel,
    is_system: Boolean(params.isSystem),
    textbook_id: params.textbookId ?? null,
    chapter_id: params.chapterId ?? null,
    academic_year: params.academicYear || "2025-26",
    page_count: parsed.pageCount,
    source_url: params.sourceUrl || "",
    extraction_method: parsed.extractionMethod,
    title: params.title,
    file_name: parsed.fileName,
    file_type: parsed.fileType,
    file_size: parsed.fileSize,
    storage_path: storagePath,
    extracted_text: parsed.extractedText,
    chunks: parsed.chunks,
    ...studyPack,
  });

  // Generate & store vector embeddings for each chunk (up to 40 chunks per ingestion)
  let indexedChunks = 0;
  for (const chunk of parsed.chunks.slice(0, 40)) {
    const emb = await generateEmbedding(chunk.text);
    await dbRepo.insertEmbedding({
      material_id: material.id,
      chapter_id: params.chapterId ?? null,
      user_id: params.userId,
      class_level: params.classLevel,
      subject_name: params.subjectName,
      chapter_label: chunk.chapterLabel || parsed.detectedChapters[0] || "",
      page_number: chunk.pageNumber || 1,
      chunk_index: chunk.index,
      chunk_text: chunk.text,
      embedding: emb.vector,
      embedding_model: emb.model,
    });
    indexedChunks += 1;
  }

  return {
    material,
    parsedMeta: {
      pageCount: parsed.pageCount,
      extractionMethod: parsed.extractionMethod,
      detectedChapters: parsed.detectedChapters,
      detectedEquations: parsed.detectedEquations,
      indexedChunks,
    },
  };
}

export async function ingestOfficialUrl(params: {
  adminUserId: string;
  sourceUrl: string;
  title: string;
  classLevel: string;
  subjectName: string;
  academicYear?: string;
  textbookId?: string | null;
}) {
  const check = isLegalOfficialSource(params.sourceUrl);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const res = await fetch(check.url.toString(), {
    headers: { "User-Agent": "StudyMateAI/1.0 (Official Educational Ingestion)" },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    throw new Error(`Official server returned HTTP ${res.status} for ${params.sourceUrl}`);
  }

  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  const isPdf = contentType.includes("pdf") || params.sourceUrl.toLowerCase().endsWith(".pdf");
  const isText = contentType.includes("text/plain") || contentType.includes("markdown");

  if (!isPdf && !isText) {
    throw new Error(
      `URL returned "${contentType || "HTML portal"}". Only direct PDF or plain-text documents can be ingested; HTML portals should be linked in the Official Resources Hub.`
    );
  }

  const arrayBuf = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  const fileName =
    path.basename(check.url.pathname) ||
    `${params.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${isPdf ? "pdf" : "txt"}`;

  return ingestDocumentAndIndex({
    userId: null,
    buffer,
    fileName,
    mimeType: isPdf ? "application/pdf" : "text/plain",
    title: params.title,
    classLevel: params.classLevel,
    subjectName: params.subjectName,
    academicYear: params.academicYear || "2025-26",
    textbookId: params.textbookId ?? null,
    sourceUrl: params.sourceUrl,
    isSystem: true,
  });
}
