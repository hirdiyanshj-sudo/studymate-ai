import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getAIStatus } from "@/lib/ai/provider";
import { dbRepo, isSupabaseConfigured } from "@/lib/db";

export async function GET() {
  try {
    const auth = await getAuthenticatedUser();
    const ai = getAIStatus();
    const subjects = await dbRepo.listSubjects(auth?.userId);
    return NextResponse.json({
      authenticated: Boolean(auth),
      user: auth
        ? { id: auth.userId, email: auth.email, role: auth.role, email_verified: auth.emailVerified }
        : null,
      profile: auth?.profile ?? null,
      subjects,
      system: {
        database: isSupabaseConfigured() ? "supabase-postgresql" : "local-sqlite",
        aiConfigured: ai.configured,
        aiProvider: ai.provider,
        aiModel: ai.model,
        searchProvider: ai.searchProvider,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load session" },
      { status: 500 }
    );
  }
}
