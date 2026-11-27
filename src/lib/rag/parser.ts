import JSZip from "jszip";
import mammoth from "mammoth";
import { callConfiguredLLM, getAIStatus } from "@/lib/ai/provider";
import type { MaterialChunk } from "@/types";

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "docx",
  "pptx",
  "txt",
  "md",
  "png",
  "jpg",
  "jpeg",
  "webp",
]);

export interface ParsedDocument {
  fileName: string;
  fileType: string;
  fileSize: number;
  pageCount: number;
  extractionMethod: "text" | "ocr_vision" | "xml";
  extractedText: string;
  detectedChapters: string[];
  detectedEquations: string[];
  chunks: MaterialChunk[];
  isImage: boolean;
  base64Image?: string;
  mimeType?: string;
}

export function validateUploadedFile(
  fileName: string,
  fileSize: number
): { ok: true; ext: string } | { ok: false; error: string } {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: `Unsupported file type ".${ext}". Allowed: PDF, DOCX, PPTX, TXT, MD, PNG, JPG, WEBP.`,
    };
  }
  if (fileSize <= 0 || fileSize > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: `File size must be between 1 byte and 20 MB.`,
    };
  }
  return { ok: true, ext };
}

export function detectChaptersAndEquations(text: string): {
  chapters: string[];
  equations: string[];
} {
  const lines = text.split(/\r?\n/);
  const chapters: string[] = [];
  const equations: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (
      /^(?:chapter|unit|lesson|section)\s+\d+[:.\-\s]+.{3,90}$/i.test(line) ||
      /^#{1,3}\s+.{3,90}$/.test(line)
    ) {
      const cleanCh = line.replace(/^#{1,3}\s+/, "");
      if (!chapters.includes(cleanCh) && chapters.length < 30) {
        chapters.push(cleanCh);
      }
    }
    if (
      line.length >= 5 &&
      line.length <= 160 &&
      (/[=∑∫√±×÷→⇌≤≥]/.test(line) || /\$\$[\s\S]+\$\$/.test(line))
    ) {
      if (!equations.includes(line) && equations.length < 25) {
        equations.push(line);
      }
    }
  }
  return { chapters, equations };
}

/**
 * Splits extracted document text into overlapping chunks while preserving [Page N] / [Slide N] and Chapter labels.
 */
export function chunkText(
  text: string,
  chunkSize = 900,
  overlap = 150
): MaterialChunk[] {
  const clean = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) return [];

  const chunks: MaterialChunk[] = [];
  let start = 0;
  let index = 0;
  let lastPage = 1;
  let lastChapter = "";

  while (start < clean.length) {
    const end = Math.min(clean.length, start + chunkSize);
    const slice = clean.slice(start, end).trim();
    if (slice) {
      const pageMatches = [...slice.matchAll(/\[(?:Page|Slide)\s+(\d+)\]/gi)];
      if (pageMatches.length > 0) {
        lastPage = parseInt(pageMatches[pageMatches.length - 1][1], 10) || lastPage;
      }
      const chMatch = slice.match(/(?:Chapter|Unit)\s+\d+[^\n]{0,70}/i);
      if (chMatch) {
        lastChapter = chMatch[0].trim();
      }
      chunks.push({
        index,
        text: slice,
        pageNumber: lastPage,
        chapterLabel: lastChapter || undefined,
      });
      index += 1;
    }
    if (end >= clean.length) break;
    start += chunkSize - overlap;
  }
  return chunks;
}

async function extractPptxText(buffer: Buffer): Promise<{ text: string; slideCount: number }> {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] ?? "0", 10);
      const nb = parseInt(b.match(/\d+/)?.[0] ?? "0", 10);
      return na - nb;
    });

  const parts: string[] = [];
  for (const slideName of slideFiles) {
    const xml = await zip.files[slideName].async("string");
    const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
      m[1]
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
    );
    if (matches.length > 0) {
      const slideNum = slideName.match(/\d+/)?.[0] ?? "?";
      parts.push(`[Slide ${slideNum}]\n${matches.join(" ")}`);
    }
  }
  return { text: parts.join("\n\n"), slideCount: Math.max(1, slideFiles.length) };
}

async function extractImageViaVisionOCR(
  base64Image: string,
  mimeType: string,
  fileName: string
): Promise<{ text: string; usedVision: boolean }> {
  if (!getAIStatus().configured) {
    return {
      text: `Uploaded academic image/diagram: ${fileName} (${mimeType}). Configure an AI API key for automatic OCR & diagram text extraction.`,
      usedVision: false,
    };
  }

  const res = await callConfiguredLLM(
    [
      {
        role: "system",
        content:
          "You are an academic OCR and diagram extraction specialist. Extract ALL visible text, mathematical formulas (in LaTeX), tables (in Markdown), and a clear description of any scientific/geometric diagrams from this image.",
      },
      {
        role: "user",
        content: `Perform full academic OCR and diagram transcription for uploaded file "${fileName}".`,
        imageBase64: base64Image,
        imageMimeType: mimeType,
      },
    ],
    { temperature: 0.1, maxTokens: 2048 }
  );

  if (res && !res.usedFallback && res.text.trim()) {
    return { text: `[OCR / Diagram Transcription: ${fileName}]\n\n${res.text.trim()}`, usedVision: true };
  }

  return {
    text: `Uploaded academic image file: ${fileName} (${mimeType}).`,
    usedVision: false,
  };
}

export async function parseStudyFile(
  buffer: Buffer,
  fileName: string,
  mimeType = ""
): Promise<ParsedDocument> {
  const validation = validateUploadedFile(fileName, buffer.length);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  const ext = validation.ext;

  if (["png", "jpg", "jpeg", "webp"].includes(ext)) {
    const resolvedMime =
      mimeType || (ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg");
    const base64Image = buffer.toString("base64");
    const ocr = await extractImageViaVisionOCR(base64Image, resolvedMime, fileName);
    const meta = detectChaptersAndEquations(ocr.text);
    return {
      fileName,
      fileType: ext,
      fileSize: buffer.length,
      pageCount: 1,
      extractionMethod: ocr.usedVision ? "ocr_vision" : "text",
      extractedText: ocr.text,
      detectedChapters: meta.chapters,
      detectedEquations: meta.equations,
      chunks: chunkText(ocr.text),
      isImage: true,
      base64Image,
      mimeType: resolvedMime,
    };
  }

  let extractedText = "";
  let pageCount = 1;
  let extractionMethod: "text" | "ocr_vision" | "xml" = "text";

  if (ext === "pdf") {
    const pdfParseMod = await import("pdf-parse/lib/pdf-parse.js");
    const pdfParse = (pdfParseMod.default ?? pdfParseMod) as unknown as (
      buf: Buffer,
      opts?: Record<string, unknown>
    ) => Promise<{ text?: string; numpages?: number }>;
    let currentPage = 0;
    const parsed = await pdfParse(buffer, {
      pagerender: (pageData: any) =>
        pageData.getTextContent().then((tc: any) => {
          currentPage += 1;
          const items = (tc.items || []).map((it: any) => it.str).join(" ");
          return `\n[Page ${currentPage}]\n${items}\n`;
        }),
    });
    extractedText = parsed?.text ?? "";
    pageCount = Math.max(1, parsed?.numpages || currentPage || 1);

    // Scanned PDF OCR fallback via Gemini Vision when text extraction yields almost nothing
    if (extractedText.replace(/\[Page \d+\]/g, "").trim().length < 40 && getAIStatus().configured) {
      const pdfVision = await callConfiguredLLM(
        [
          {
            role: "system",
            content:
              "Perform OCR on the attached scanned academic PDF. Preserve [Page N] markers, transcribe formulas in LaTeX, tables in Markdown, and describe diagrams.",
          },
          {
            role: "user",
            content: `Extract all readable academic text, formulas, and tables from "${fileName}".`,
            imageBase64: buffer.toString("base64"),
            imageMimeType: "application/pdf",
          },
        ],
        { temperature: 0.1, maxTokens: 4096 }
      );
      if (pdfVision && !pdfVision.usedFallback && pdfVision.text.trim()) {
        extractedText = pdfVision.text.trim();
        extractionMethod = "ocr_vision";
      }
    }
  } else if (ext === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    extractedText = result.value ?? "";
    extractionMethod = "xml";
  } else if (ext === "pptx") {
    const ppt = await extractPptxText(buffer);
    extractedText = ppt.text;
    pageCount = ppt.slideCount;
    extractionMethod = "xml";
  } else {
    extractedText = buffer.toString("utf-8");
  }

  const trimmed =
    extractedText.trim() ||
    `Document "${fileName}" uploaded (scanned/non-text PDF; enable Gemini Vision OCR or upload clear page images for full transcription).`;
  const meta = detectChaptersAndEquations(trimmed);

  return {
    fileName,
    fileType: ext,
    fileSize: buffer.length,
    pageCount,
    extractionMethod,
    extractedText: trimmed.slice(0, 200000),
    detectedChapters: meta.chapters,
    detectedEquations: meta.equations,
    chunks: chunkText(trimmed),
    isImage: false,
  };
}
