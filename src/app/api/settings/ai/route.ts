import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { requireAuth } from "@/lib/auth";
import { getAIStatus, verifyGeminiKey, type AIProviderName } from "@/lib/ai/provider";

const KEY_ENV_MAP: Record<Exclude<AIProviderName, "ollama">, string> = {
  gemini: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  groq: "GROQ_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

function upsertEnvFile(filePath: string, updates: Record<string, string>) {
  let content = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  for (const [k, v] of Object.entries(updates)) {
    const escaped = v.replace(/"/g, '\\"');
    const line = `${k}="${escaped}"`;
    const regex = new RegExp(`^${k}=.*$`, "m");
    if (regex.test(content)) {
      content = content.replace(regex, line);
    } else {
      content = content.trimEnd() + (content.trim() ? "\n" : "") + line + "\n";
    }
  }
  fs.writeFileSync(filePath, content, "utf8");
}

export async function GET() {
  try {
    await requireAuth();
    return NextResponse.json({ status: getAIStatus() });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth();
    const body = await req.json();
    const provider = String(body.provider || "gemini").toLowerCase() as AIProviderName;
    const model = String(body.model || "").trim();
    const apiKey = String(body.apiKey || "").trim();
    const baseUrl = String(body.baseUrl || "").trim();

    if (!["gemini", "openai", "anthropic", "groq", "openrouter", "ollama"].includes(provider)) {
      return NextResponse.json({ error: "Invalid AI provider selected." }, { status: 400 });
    }

    const updates: Record<string, string> = {
      AI_PROVIDER: provider,
    };
    process.env.AI_PROVIDER = provider;

    if (model) {
      updates.AI_MODEL = model;
      process.env.AI_MODEL = model;
    }

    if (provider !== "ollama" && apiKey) {
      const envVar = KEY_ENV_MAP[provider];
      updates[envVar] = apiKey;
      process.env[envVar] = apiKey;
    }

    if (baseUrl) {
      updates.AI_BASE_URL = baseUrl;
      process.env.AI_BASE_URL = baseUrl;
    }

    if (provider === "gemini" && apiKey) {
      const check = await verifyGeminiKey(apiKey, model || "gemini-3.8-flash");
      if (!check.ok) {
        return NextResponse.json(
          { error: `Gemini API Key Verification Failed: ${check.error}` },
          { status: 400 }
        );
      }
      updates.AI_MODEL = check.model;
      process.env.AI_MODEL = check.model;
    }

    const envPath = path.join(process.cwd(), ".env.local");
    upsertEnvFile(envPath, updates);

    return NextResponse.json({
      ok: true,
      status: getAIStatus(),
      message: `${provider.toUpperCase()} API verified and activated immediately!`,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to save AI configuration" }, { status: 500 });
  }
}
