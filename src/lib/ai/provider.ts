import fs from "node:fs";
import path from "node:path";

export type AIProviderName =
  | "gemini"
  | "openai"
  | "anthropic"
  | "groq"
  | "openrouter"
  | "ollama";

export interface AIStatus {
  configured: boolean;
  provider: AIProviderName;
  model: string;
  searchProvider: string;
}

/**
 * Reads .env.local if the user added keys manually while the server is running.
 */
function syncDotEnvLocal(): void {
  try {
    const envPath = path.join(process.cwd(), ".env.local");
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (val && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // ignore fs read errors
  }
}

export function getAIStatus(): AIStatus {
  syncDotEnvLocal();
  const provider = (process.env.AI_PROVIDER || "gemini").toLowerCase() as AIProviderName;
  const defaultModelMap: Record<AIProviderName, string> = {
    gemini: "gemini-3.6-flash",
    openai: "gpt-4o-mini",
    anthropic: "claude-3-5-sonnet-latest",
    groq: "llama-3.3-70b-versatile",
    openrouter: "google/gemini-2.0-flash-001",
    ollama: "llama3.1",
  };
  const model = process.env.AI_MODEL || defaultModelMap[provider] || "gemini-3.6-flash";

  let configured = false;
  if (provider === "gemini") configured = Boolean(process.env.GEMINI_API_KEY);
  else if (provider === "openai") configured = Boolean(process.env.OPENAI_API_KEY);
  else if (provider === "anthropic") configured = Boolean(process.env.ANTHROPIC_API_KEY);
  else if (provider === "groq") configured = Boolean(process.env.GROQ_API_KEY);
  else if (provider === "openrouter") configured = Boolean(process.env.OPENROUTER_API_KEY);
  else if (provider === "ollama") configured = Boolean(process.env.AI_BASE_URL);

  return {
    configured,
    provider,
    model,
    searchProvider: process.env.SEARCH_PROVIDER || "wikipedia",
  };
}

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export interface LLMCompletionResult {
  text: string;
  provider: string;
  model: string;
  usedFallback: boolean;
  error?: string;
}

async function discoverAvailableGeminiModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(10000) }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const models = (data?.models ?? [])
      .filter((m: any) =>
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes("generateContent")
      )
      .map((m: any) => String(m.name || "").replace(/^models\//, ""))
      .filter((name: string) => name.includes("gemini") && !name.includes("embedding") && !name.includes("tts") && !name.includes("image"));

    // Prefer flash models (newest first), then pro models
    return models.sort((a: string, b: string) => {
      const aFlash = a.includes("flash") ? 1 : 0;
      const bFlash = b.includes("flash") ? 1 : 0;
      if (aFlash !== bFlash) return bFlash - aFlash;
      return b.localeCompare(a);
    });
  } catch {
    return [];
  }
}

async function callGeminiWithModels(
  apiKey: string,
  models: string[],
  messages: LLMMessage[],
  temperature: number,
  maxTokens: number,
  jsonMode?: boolean
): Promise<{ text: string; model: string }> {
  const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      const parts: any[] = [{ text: m.content }];
      if (m.imageBase64 && m.imageMimeType) {
        parts.push({
          inline_data: {
            mime_type: m.imageMimeType,
            data: m.imageBase64,
          },
        });
      }
      return {
        role: m.role === "assistant" ? "model" : "user",
        parts,
      };
    });

  const tryList = async (
    candidateModels: string[]
  ): Promise<
    { ok: true; text: string; model: string } | { ok: false; error: string; shouldDiscover: boolean }
  > => {
    let lastErr = "Unknown Gemini error";
    let shouldDiscover = false;
    for (const modelName of Array.from(new Set(candidateModels.filter(Boolean)))) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const body: any = {
        contents,
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          ...(jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      };
      if (systemMsg) {
        body.systemInstruction = { parts: [{ text: systemMsg }] };
      }

      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
        });

        if (!res.ok) {
          const errText = await res.text();
          lastErr = `Gemini API (${modelName}) HTTP ${res.status}: ${errText.slice(0, 220)}`;
          // Automatically fall back to next healthy model on 404, 429, or 5xx high-demand spikes
          if (res.status === 404 || res.status === 429 || res.status >= 500) {
            shouldDiscover = true;
            continue;
          }
          throw new Error(lastErr);
        }

        const data = await res.json();
        const text = String(
          data?.candidates?.[0]?.content?.parts
            ?.map((p: any) => p.text ?? "")
            .join("") ?? ""
        );
        if (!text) {
          lastErr = `Gemini (${modelName}) returned an empty response.`;
          shouldDiscover = true;
          continue;
        }
        return { ok: true, text, model: modelName };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError" || /timeout|aborted|fetch failed/i.test(msg))) {
          lastErr = `Gemini (${modelName}) timed out; switching model.`;
          shouldDiscover = true;
          continue;
        }
        throw err;
      }
    }
    return { ok: false, error: lastErr, shouldDiscover };
  };

  const firstAttempt = await tryList(models);
  if (firstAttempt.ok) return { text: firstAttempt.text, model: firstAttempt.model };

  // Dynamically discover available models on the user's API key if static candidates failed transiently
  if (firstAttempt.shouldDiscover) {
    const discovered = await discoverAvailableGeminiModels(apiKey);
    const remaining = discovered.filter((m) => !models.includes(m));
    if (remaining.length > 0) {
      const secondAttempt = await tryList(remaining.slice(0, 6));
      if (secondAttempt.ok) return { text: secondAttempt.text, model: secondAttempt.model };
      throw new Error(secondAttempt.error);
    }
  }

  throw new Error(firstAttempt.error);
}

export async function callConfiguredLLM(
  messages: LLMMessage[],
  options?: { temperature?: number; maxTokens?: number; jsonMode?: boolean }
): Promise<LLMCompletionResult | null> {
  const status = getAIStatus();
  if (!status.configured) return null;

  const temperature = options?.temperature ?? 0.25;
  const maxTokens = options?.maxTokens ?? 4096;

  try {
    if (status.provider === "gemini") {
      const apiKey = process.env.GEMINI_API_KEY!;
      const res = await callGeminiWithModels(
        apiKey,
        [
          status.model,
          "gemini-3.6-flash",
          "gemini-3.5-flash",
          "gemini-flash-lite-latest",
          "gemini-3.1-flash-lite",
          "gemini-3-flash-preview",
        ],
        messages,
        temperature,
        maxTokens,
        options?.jsonMode
      );
      return { text: res.text, provider: "gemini", model: res.model, usedFallback: false };
    }

    if (status.provider === "anthropic") {
      const apiKey = process.env.ANTHROPIC_API_KEY!;
      const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
      const anthropicMsgs = messages
        .filter((m) => m.role !== "system")
        .map((m) => {
          if (m.imageBase64 && m.imageMimeType) {
            return {
              role: m.role,
              content: [
                {
                  type: "image",
                  source: {
                    type: "base64",
                    media_type: m.imageMimeType,
                    data: m.imageBase64,
                  },
                },
                { type: "text", text: m.content },
              ],
            };
          }
          return { role: m.role, content: m.content };
        });

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: status.model,
          max_tokens: maxTokens,
          temperature,
          system: systemMsg,
          messages: anthropicMsgs,
        }),
        signal: AbortSignal.timeout(35000),
      });
      if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
      const data = await res.json();
      const text = data?.content?.[0]?.text ?? "";
      if (!text) throw new Error("Empty Anthropic response");
      return { text, provider: "anthropic", model: status.model, usedFallback: false };
    }

    // OpenAI-compatible providers: openai | groq | openrouter | ollama
    const baseMap: Record<string, string> = {
      openai: "https://api.openai.com/v1",
      groq: "https://api.groq.com/openai/v1",
      openrouter: "https://openrouter.ai/api/v1",
      ollama: "http://localhost:11434/v1",
    };
    const keyMap: Record<string, string | undefined> = {
      openai: process.env.OPENAI_API_KEY,
      groq: process.env.GROQ_API_KEY,
      openrouter: process.env.OPENROUTER_API_KEY,
      ollama: "ollama",
    };
    const baseUrl = (process.env.AI_BASE_URL || baseMap[status.provider] || baseMap.openai).replace(/\/$/, "");
    const apiKey = keyMap[status.provider] || process.env.OPENAI_API_KEY || "";
    if (!apiKey && status.provider !== "ollama") return null;

    const oaiMsgs = messages.map((m) => {
      if (m.imageBase64 && m.imageMimeType) {
        return {
          role: m.role,
          content: [
            { type: "text", text: m.content },
            {
              type: "image_url",
              image_url: { url: `data:${m.imageMimeType};base64,${m.imageBase64}` },
            },
          ],
        };
      }
      return { role: m.role, content: m.content };
    });

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: status.model,
        temperature,
        max_tokens: maxTokens,
        messages: oaiMsgs,
        ...(options?.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(35000),
    });
    if (!res.ok) throw new Error(`${status.provider} API ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content ?? "";
    if (!text) throw new Error("Empty completion");
    return { text, provider: status.provider, model: status.model, usedFallback: false };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[AI Provider Error]", msg);
    return { text: "", provider: status.provider, model: status.model, usedFallback: true, error: msg };
  }
}

export async function verifyGeminiKey(
  apiKey: string,
  preferredModel = "gemini-3.8-flash"
): Promise<{ ok: boolean; model: string; error?: string }> {
  try {
    // 1. Fast ListModels check (~500ms) validates key & discovers exact available models
    const listRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!listRes.ok) {
      const errJson = await listRes.json().catch(() => ({}));
      const msg = errJson?.error?.message || `HTTP ${listRes.status}`;
      return { ok: false, model: preferredModel, error: msg };
    }

    const listData = await listRes.json();
    const available = (listData?.models ?? [])
      .filter(
        (m: any) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent")
      )
      .map((m: any) => String(m.name || "").replace(/^models\//, ""))
      .filter(
        (n: string) =>
          n.includes("gemini") &&
          !n.includes("embedding") &&
          !n.includes("tts") &&
          !n.includes("image")
      );

    if (available.length === 0) {
      return {
        ok: false,
        model: preferredModel,
        error: "No Gemini text generation models are enabled on this API key.",
      };
    }

    const chosenModel = available.includes(preferredModel)
      ? preferredModel
      : available.find((m: string) => m.includes("flash")) || available[0];

    // 2. Single quick generateContent verification with 256 maxOutputTokens (room for thinking tokens)
    const genRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        chosenModel
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: "Reply with: OK" }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 256 },
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!genRes.ok) {
      const errJson = await genRes.json().catch(() => ({}));
      const msg = errJson?.error?.message || `HTTP ${genRes.status}`;
      return { ok: false, model: chosenModel, error: msg };
    }

    return { ok: true, model: chosenModel };
  } catch (err) {
    return {
      ok: false,
      model: preferredModel,
      error: err instanceof Error ? err.message : "Failed to verify Gemini API key.",
    };
  }
}
