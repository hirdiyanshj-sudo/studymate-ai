import { getAIStatus } from "./provider";

const VECTOR_DIM = 96;

/**
 * Deterministic lightweight feature-hashed n-gram vector fallback (always available offline).
 */
export function computeLocalFeatureVector(text: string): number[] {
  const vec = new Array<number>(VECTOR_DIM).fill(0);
  const clean = text.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
  const words = clean.split(/\s+/).filter((w) => w.length > 1);
  if (words.length === 0) return vec;

  const addFeature = (token: string, weight: number) => {
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % VECTOR_DIM;
    vec[idx] += weight;
  };

  for (let i = 0; i < words.length; i++) {
    addFeature(words[i], 1.0);
    if (i + 1 < words.length) {
      addFeature(`${words[i]}_${words[i + 1]}`, 0.7);
    }
  }

  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(5)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom > 0 ? dot / denom : 0;
}

let cachedGeminiEmbedModel: string | null = null;

async function getGeminiEmbeddingModel(apiKey: string): Promise<string | null> {
  if (cachedGeminiEmbedModel) return cachedGeminiEmbedModel;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const embedModel = (data?.models ?? []).find(
      (m: any) =>
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes("embedContent")
    );
    if (embedModel?.name) {
      cachedGeminiEmbedModel = String(embedModel.name).replace(/^models\//, "");
      return cachedGeminiEmbedModel;
    }
  } catch {
    // ignore discovery error
  }
  return null;
}

/**
 * Generates semantic vector embedding via Gemini / OpenAI when configured,
 * falling back cleanly to deterministic feature vectors.
 */
export async function generateEmbedding(
  text: string
): Promise<{ vector: number[]; model: string }> {
  const trimmed = text.slice(0, 4000).trim();
  if (!trimmed) {
    return { vector: computeLocalFeatureVector(""), model: "local-ngram" };
  }

  const status = getAIStatus();
  try {
    if (status.provider === "gemini" && process.env.GEMINI_API_KEY) {
      const apiKey = process.env.GEMINI_API_KEY;
      const modelName = (await getGeminiEmbeddingModel(apiKey)) || "gemini-embedding-001";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:embedContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: `models/${modelName}`,
            content: { parts: [{ text: trimmed }] },
          }),
          signal: AbortSignal.timeout(8000),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const values = json?.embedding?.values;
        if (Array.isArray(values) && values.length > 0) {
          return { vector: values.map(Number), model: modelName };
        }
      }
    }

    if (status.provider === "openai" && process.env.OPENAI_API_KEY) {
      const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: trimmed,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const json = await res.json();
        const values = json?.data?.[0]?.embedding;
        if (Array.isArray(values) && values.length > 0) {
          return { vector: values.map(Number), model: "text-embedding-3-small" };
        }
      }
    }
  } catch {
    // Fall back to deterministic semantic vector
  }

  return { vector: computeLocalFeatureVector(trimmed), model: "local-ngram-96" };
}
