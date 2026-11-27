import type { Citation, StudyMaterial } from "@/types";
import { computeLocalFeatureVector, cosineSimilarity, generateEmbedding } from "@/lib/ai/embeddings";
import { dbRepo } from "@/lib/db";

const STOP_WORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "can", "had", "her",
  "was", "one", "our", "out", "has", "his", "how", "man", "new", "now", "old",
  "see", "two", "way", "who", "did", "its", "let", "put", "say", "she", "too",
  "use", "what", "wht", "wat", "why", "when", "where", "which", "whom", "whose",
  "this", "that", "these", "those", "with", "from", "into", "about", "explain",
  "define", "describe", "tell", "give", "mean", "means", "meaning", "solve",
  "calculate", "derive", "please", "pls", "plz", "help", "know", "does", "have",
  "been", "being", "will", "would", "could", "should", "there", "their", "they",
  "them", "then", "than", "also", "more", "most", "some", "such", "only", "very",
  "general", "studies", "subject", "class", "question", "answer",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/**
 * Word-boundary BM25-style retriever over uploaded study materials.
 * Prevents false substring matches (e.g. "for" matching "force").
 */
export function retrieveMaterialChunks(
  query: string,
  materials: StudyMaterial[],
  options?: { materialId?: string | null; subject?: string; classLevel?: string; topK?: number }
): Citation[] {
  const topK = options?.topK ?? 3;
  const targetMaterials = options?.materialId
    ? materials.filter((m) => m.id === options.materialId)
    : materials;

  if (targetMaterials.length === 0) return [];

  const queryTokens = Array.from(new Set(tokenize(query)));
  if (queryTokens.length === 0) {
    if (!options?.materialId) return [];
    const first = targetMaterials[0];
    return (first.chunks ?? []).slice(0, 2).map((c) => ({
      sourceType: "study_material",
      title: `${first.title} (Section ${c.index + 1})`,
      snippet: c.text.slice(0, 380),
      materialId: first.id,
    }));
  }

  const activeSubject = options?.subject?.toLowerCase() ?? "";
  const isSpecificSubject = Boolean(
    activeSubject && activeSubject !== "general studies" && activeSubject !== "all subjects"
  );

  const scored: Array<{ score: number; citation: Citation }> = [];
  for (const mat of targetMaterials) {
    const matSubj = mat.subject_name.toLowerCase();
    const subjectMatches =
      !isSpecificSubject ||
      matSubj === activeSubject ||
      matSubj === "general studies" ||
      activeSubject.includes(matSubj);
    const isPinned = Boolean(options?.materialId && mat.id === options.materialId);

    // Do not inject unrelated-subject study materials unless the student pinned the document
    if (!isPinned && !subjectMatches) continue;

    const chunks = mat.chunks?.length
      ? mat.chunks
      : [{ index: 0, text: mat.extracted_text.slice(0, 900) }];

    for (const chunk of chunks) {
      const words = chunk.text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter(Boolean);
      const freq = new Map<string, number>();
      for (const w of words) {
        freq.set(w, (freq.get(w) ?? 0) + 1);
      }

      let matchedTerms = 0;
      let score = 0;
      for (const tok of queryTokens) {
        const count = freq.get(tok) ?? 0;
        if (count > 0) {
          matchedTerms += 1;
          score += 1.2 + Math.min(count, 4) * 0.35;
        }
      }

      if (isPinned && score > 0) score += 1.0;
      if (isSpecificSubject && matSubj === activeSubject && score > 0) score += 0.6;
      if (options?.classLevel && mat.class_level === options.classLevel && score > 0) score += 0.4;

      if (matchedTerms > 0 && (isPinned || score >= 1.5)) {
        // Extract only relevant lines/sentences when not pinned so unrelated bullets (e.g. Plant cells) are excluded
        let snippet = chunk.text.slice(0, 450);
        if (!isPinned) {
          const relevantLines = chunk.text
            .split(/\r?\n|(?<=[.!?])\s+/)
            .filter((line) => {
              const lowerLine = line.toLowerCase();
              return queryTokens.some((tok) => new RegExp(`\\b${tok}\\b`, "i").test(lowerLine));
            });
          if (relevantLines.length > 0) {
            snippet = relevantLines.slice(0, 4).join("\n").slice(0, 450);
          }
        }
        scored.push({
          score,
          citation: {
            sourceType: "study_material",
            title: `${mat.title} (${mat.file_name} • Part ${chunk.index + 1})`,
            snippet,
            materialId: mat.id,
          },
        });
      }
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((item) => item.citation);
}

/**
 * Semantic vector search over document_embeddings (cosine similarity + keyword hybrid).
 */
export async function retrieveSemanticEmbeddings(params: {
  query: string;
  userId: string;
  materialId?: string | null;
  subject?: string;
  classLevel?: string;
  topK?: number;
}): Promise<Citation[]> {
  const rows = await dbRepo.listEmbeddings(params.userId, {
    materialId: params.materialId ?? undefined,
    subject: params.subject,
    classLevel: params.classLevel,
  });
  if (rows.length === 0) return [];

  const qEmb = await generateEmbedding(params.query);
  const qLocal = computeLocalFeatureVector(params.query);
  const queryTokens = new Set(tokenize(params.query));

  const scored = rows.map((row) => {
    const embVec = Array.isArray(row.embedding) ? row.embedding : [];
    const vecSim =
      embVec.length === qEmb.vector.length
        ? cosineSimilarity(qEmb.vector, embVec)
        : embVec.length === qLocal.length
        ? cosineSimilarity(qLocal, embVec)
        : 0;

    let kwHits = 0;
    const lower = row.chunk_text.toLowerCase();
    for (const tok of queryTokens) {
      if (lower.includes(tok)) kwHits += 1;
    }
    const kwScore = queryTokens.size > 0 ? kwHits / queryTokens.size : 0;
    const hybrid = vecSim * 0.7 + kwScore * 0.3;

    return { row, hybrid };
  });

  return scored
    .filter((s) => s.hybrid >= 0.18 || Boolean(params.materialId))
    .sort((a, b) => b.hybrid - a.hybrid)
    .slice(0, params.topK ?? 4)
    .map((s) => ({
      sourceType: s.row.chapter_id ? ("cbse_chapter" as const) : ("study_material" as const),
      title: s.row.chapter_label
        ? `${s.row.subject_name} (${s.row.class_level}) — ${s.row.chapter_label}`
        : `${s.row.subject_name} (${s.row.class_level})`,
      snippet: s.row.chunk_text.slice(0, 480),
      materialId: s.row.material_id ?? undefined,
      chapterId: s.row.chapter_id ?? undefined,
      pageNumber: s.row.page_number,
      similarity: Number(s.hybrid.toFixed(3)),
    }));
}

/**
 * External academic search retrieval using Tavily, Serper, or Wikipedia REST + Search API.
 */
export async function searchExternalKnowledge(
  query: string,
  subject?: string
): Promise<Citation[]> {
  const provider = (process.env.SEARCH_PROVIDER || "wikipedia").toLowerCase();
  const cleanTokens = tokenize(query);
  const subjectPrefix =
    subject &&
    subject.toLowerCase() !== "general studies" &&
    subject.toLowerCase() !== "all subjects"
      ? `${subject} `
      : "";
  const searchQuery =
    cleanTokens.length > 0 ? `${subjectPrefix}${cleanTokens.slice(0, 6).join(" ")}` : query;

  try {
    if (provider === "tavily" && process.env.TAVILY_API_KEY) {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: searchQuery,
          search_depth: "basic",
          max_results: 3,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        return (data.results ?? []).slice(0, 3).map((r: any) => ({
          sourceType: "external_web" as const,
          title: r.title || "External Reference",
          snippet: (r.content || "").slice(0, 420),
          url: r.url,
        }));
      }
    }

    if (provider === "serper" && process.env.SERPER_API_KEY) {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": process.env.SERPER_API_KEY,
        },
        body: JSON.stringify({ q: searchQuery, num: 3 }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        return (data.organic ?? []).slice(0, 3).map((r: any) => ({
          sourceType: "external_web" as const,
          title: r.title || "Web Source",
          snippet: (r.snippet || "").slice(0, 420),
          url: r.link,
        }));
      }
    }

    // Wikipedia MediaWiki Search + REST Summary API (with required User-Agent)
    const wikiTerm = cleanTokens.slice(0, 5).join(" ") || query.trim();
    if (!wikiTerm) return [];

    const headers = { "User-Agent": "StudyMateAI/1.0 (https://localhost; edu@studymate.local)" };
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      searchQuery
    )}&format=json&srlimit=2`;

    let hits: Array<{ title: string; snippet: string }> = [];
    const res = await fetch(searchUrl, { headers, signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const json = await res.json();
      hits = json?.query?.search ?? [];
    }

    // Retry without subject prefix if subject-qualified search returned no hits
    if (hits.length === 0 && subjectPrefix) {
      const retryUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        wikiTerm
      )}&format=json&srlimit=2`;
      const r2 = await fetch(retryUrl, { headers, signal: AbortSignal.timeout(5000) });
      if (r2.ok) {
        const j2 = await r2.json();
        hits = j2?.query?.search ?? [];
      }
    }

    const citations: Citation[] = [];
    const filteredHits = hits.filter((h) => !/\(disambiguation\)/i.test(h.title));
    for (const hit of (filteredHits.length > 0 ? filteredHits : hits).slice(0, 2)) {
      let extract = String(hit.snippet || "").replace(/<[^>]+>/g, "");
      let pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(
        String(hit.title).replace(/\s+/g, "_")
      )}`;

      try {
        const sumRes = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
            String(hit.title).replace(/\s+/g, "_")
          )}`,
          { headers, signal: AbortSignal.timeout(4000) }
        );
        if (sumRes.ok) {
          const sumJson = await sumRes.json();
          if (sumJson?.extract) extract = String(sumJson.extract).slice(0, 750);
          if (sumJson?.content_urls?.desktop?.page) {
            pageUrl = sumJson.content_urls.desktop.page;
          }
        }
      } catch {
        // Keep search snippet if summary call fails
      }

      citations.push({
        sourceType: "external_web",
        title: `Wikipedia: ${hit.title}`,
        snippet: extract,
        url: pageUrl,
      });
    }

    return citations;
  } catch {
    return [];
  }
}
