import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { requireAuth } from "@/lib/auth";
import { dbRepo } from "@/lib/db";
import { parseStudyFile } from "@/lib/rag/parser";
import { retrieveMaterialChunks, retrieveSemanticEmbeddings, searchExternalKnowledge } from "@/lib/rag/retriever";
import { generateMaterialStudyPack, generateTutorReply } from "@/lib/ai/generators";
import { getAIStatus } from "@/lib/ai/provider";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { generateEmbedding } from "@/lib/ai/embeddings";
import type { Citation, TeachingMode } from "@/types";

export async function POST(req: NextRequest) {
  const started = Date.now();
  try {
    const { userId, profile } = await requireAuth();
    const rl = checkRateLimit(getClientKey(req, "tutor:chat", userId), 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: `Rate limit exceeded. Wait ${rl.retryAfterSeconds}s.` }, { status: 429 });
    }
    const contentType = req.headers.get("content-type") || "";

    let sessionId = "";
    let message = "";
    let subject = "All Subjects";
    let mode: TeachingMode = (profile.preferred_teaching_mode as TeachingMode) || "detailed";
    let materialId: string | null = null;
    let useLibraryRag = false;
    let actionHint: "simplify" | "regenerate" | undefined;
    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;
    let uploadedFileName: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      sessionId = String(formData.get("sessionId") || "");
      message = String(formData.get("message") || "").trim();
      subject = String(formData.get("subject") || "All Subjects");
      mode = (String(formData.get("mode") || mode) as TeachingMode);
      materialId = formData.get("materialId") ? String(formData.get("materialId")) : null;
      useLibraryRag = String(formData.get("useLibraryRag") || "false") === "true";
      const file = formData.get("file");

      if (file && file instanceof File && file.size > 0) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const parsed = await parseStudyFile(buffer, file.name, file.type);
        uploadedFileName = parsed.fileName;

        const uploadDir = path.join(process.cwd(), "uploads", userId);
        fs.mkdirSync(uploadDir, { recursive: true });
        const safeName = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const storagePath = path.join(uploadDir, safeName);
        fs.writeFileSync(storagePath, buffer);

        if (parsed.isImage) {
          imageBase64 = parsed.base64Image;
          imageMimeType = parsed.mimeType;
        }

        const pack = await generateMaterialStudyPack({
          title: file.name,
          subject,
          extractedText: parsed.extractedText,
        });

        const savedMat = await dbRepo.createMaterial({
          user_id: userId,
          subject_name: subject,
          title: file.name,
          file_name: parsed.fileName,
          file_type: parsed.fileType,
          file_size: parsed.fileSize,
          storage_path: storagePath,
          extracted_text: parsed.extractedText,
          chunks: parsed.chunks,
          ...pack,
        });
        materialId = savedMat.id;
        for (const chunk of parsed.chunks.slice(0, 20)) {
          const emb = await generateEmbedding(chunk.text);
          await dbRepo.insertEmbedding({
            material_id: savedMat.id,
            chapter_id: null,
            user_id: userId,
            class_level: profile.class_or_semester || "All Classes",
            subject_name: subject,
            chapter_label: chunk.chapterLabel || file.name,
            page_number: chunk.pageNumber ?? 1,
            chunk_index: chunk.index,
            chunk_text: chunk.text,
            embedding: emb.vector,
            embedding_model: emb.model,
          });
        }

        if (!message) {
          message = parsed.isImage
            ? `Please analyze and explain the content in this uploaded image (${parsed.fileName}).`
            : `Please summarize and explain the key concepts in "${parsed.fileName}".`;
        }
      }
    } else {
      const body = await req.json();
      sessionId = String(body.sessionId || "");
      message = String(body.message || "").trim();
      subject = String(body.subject || "All Subjects");
      mode = (body.mode as TeachingMode) || mode;
      materialId = body.materialId ?? null;
      useLibraryRag = Boolean(body.useLibraryRag);
      actionHint = body.actionHint;
    }

    if (!message) {
      return NextResponse.json({ error: "Please enter a question or attach a study file." }, { status: 400 });
    }

    // Ensure or create session
    let session = sessionId ? await dbRepo.getChatSession(userId, sessionId) : null;
    if (!session) {
      session = await dbRepo.createChatSession({
        userId,
        subject_name: subject,
        teaching_mode: mode,
        material_id: materialId,
        title: message.slice(0, 48) + (message.length > 48 ? "…" : ""),
      });
    } else {
      await dbRepo.updateChatSession(userId, session.id, {
        subject_name: subject,
        teaching_mode: mode,
        material_id: materialId,
        ...(session.title === "New Study Session" || session.title.endsWith("Session")
          ? { title: message.slice(0, 48) + (message.length > 48 ? "…" : "") }
          : {}),
      });
    }

    const existingMessages = await dbRepo.listChatMessages(userId, session.id);

    // Save user message unless it's a pure simplify/regenerate on an existing prompt
    let userMsg = null;
    if (!actionHint) {
      userMsg = await dbRepo.addChatMessage({
        session_id: session.id,
        user_id: userId,
        role: "user",
        content: message,
        teaching_mode: mode,
        citations: [],
        check_question: null,
        metadata: {
          hasImage: Boolean(imageBase64),
          fileName: uploadedFileName,
        },
      });
    }

    // Direct AI Chat by default; fetch semantic embeddings / uploaded document chunks when a document is attached OR CBSE Library RAG is toggled on
    const activeMatId = materialId || null;
    let ragCitations: Citation[] = [];
    if ((activeMatId || useLibraryRag) && !imageBase64) {
      ragCitations = await retrieveSemanticEmbeddings({
        query: message,
        userId,
        materialId: activeMatId,
        subject,
        classLevel: profile.class_or_semester,
        topK: 4,
      });
      if (ragCitations.length === 0 && activeMatId) {
        const materials = await dbRepo.listMaterials(userId);
        ragCitations = retrieveMaterialChunks(message, materials, {
          materialId: activeMatId,
          subject,
          classLevel: profile.class_or_semester,
          topK: 4,
        });
      }
    }

    // Use live LLM directly when configured (only query external Wikipedia if no LLM key is active)
    const aiStatus = getAIStatus();
    const webCitations = aiStatus.configured
      ? []
      : await searchExternalKnowledge(message, subject);

    const history = existingMessages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

    const reply = await generateTutorReply({
      userMessage: message,
      history,
      subject,
      mode,
      studentName: profile.name,
      educationLevel: profile.education_level,
      classLevel: profile.class_or_semester,
      ragCitations,
      webCitations,
      imageBase64,
      imageMimeType,
      actionHint,
    });

    const citations = [...ragCitations, ...webCitations];
    const assistantMsg = await dbRepo.addChatMessage({
      session_id: session.id,
      user_id: userId,
      role: "assistant",
      content: reply.content,
      teaching_mode: mode,
      citations,
      check_question: reply.checkQuestion,
      metadata: {
        provider: reply.provider,
        model: reply.model,
        usedFallback: reply.usedFallback,
      },
    });

    await dbRepo.touchStudyStreak(userId);
    await dbRepo.logAiUsage({
      user_id: userId,
      endpoint: "/api/tutor/chat",
      provider: reply.provider,
      model: reply.model,
      status: reply.usedFallback ? "fallback" : "success",
      prompt_chars: message.length,
      response_chars: reply.content.length,
      latency_ms: Date.now() - started,
      error_message: "",
    });

    return NextResponse.json({
      sessionId: session.id,
      session: await dbRepo.getChatSession(userId, session.id),
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process tutor request" },
      { status: 500 }
    );
  }
}
