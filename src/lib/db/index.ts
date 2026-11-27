import { createClient, SupabaseClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import { getSqliteDb } from "./sqlite-schema";
import { ensureSeeded, SUBJECT_CATALOG } from "./seed";
import type {
  AcademicSession,
  AIUsageLog,
  ChapterItem,
  ChatMessage,
  ChatSession,
  Flashcard,
  ProgressReport,
  QuestionItem,
  QuestionOrigin,
  QuizAttempt,
  QuizItem,
  RubricStep,
  SamplePaper,
  StudentProfile,
  StudyGoal,
  StudyMaterial,
  StudySession,
  TestAttempt,
  Textbook,
  UserRole,
} from "@/types";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

let supabaseAdmin: SupabaseClient | null = null;
export function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return supabaseAdmin;
}

function parseJson<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return val as T;
}

function getDb() {
  ensureSeeded();
  return getSqliteDb();
}

export const dbRepo = {
  // ---------------- USERS & AUTH ----------------
  async findUserByEmail(email: string): Promise<{
    id: string;
    email: string;
    password_hash: string;
    role: UserRole;
    email_verified: boolean;
    verification_token: string | null;
    verification_expires_at: string | null;
    auth_provider: string;
    reset_token: string | null;
    reset_token_expires_at: string | null;
  } | null> {
    const normalized = email.trim().toLowerCase();
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("users")
        .select("*")
        .eq("email", normalized)
        .maybeSingle();
      if (!data) return null;
      return {
        ...data,
        role: (data.role === "admin" ? "admin" : "student") as UserRole,
        email_verified: Boolean(data.email_verified),
      };
    }
    const row = getDb()
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(normalized) as any;
    if (!row) return null;
    return {
      ...row,
      role: (row.role === "admin" ? "admin" : "student") as UserRole,
      email_verified: Boolean(row.email_verified),
    };
  },

  async findUserById(id: string): Promise<{ id: string; email: string; password_hash: string; role: UserRole; email_verified: boolean } | null> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("users")
        .select("id, email, password_hash, role, email_verified")
        .eq("id", id)
        .maybeSingle();
      if (!data) return null;
      return {
        ...data,
        role: (data.role === "admin" ? "admin" : "student") as UserRole,
        email_verified: Boolean(data.email_verified),
      };
    }
    const row = getDb()
      .prepare("SELECT id, email, password_hash, role, email_verified FROM users WHERE id = ?")
      .get(id) as any;
    if (!row) return null;
    return {
      ...row,
      role: (row.role === "admin" ? "admin" : "student") as UserRole,
      email_verified: Boolean(row.email_verified),
    };
  },

  async createUserWithProfile(input: {
    email: string;
    password_hash: string;
    name: string;
    education_level: string;
    class_or_semester: string;
    subjects: string[];
    exam_goals: string;
    auth_provider?: string;
    role?: UserRole;
    email_verified?: boolean;
    verification_token?: string | null;
    verification_expires_at?: string | null;
  }): Promise<{ userId: string; profile: StudentProfile }> {
    const id = crypto.randomUUID();
    const profileId = crypto.randomUUID();
    const now = new Date().toISOString();
    const email = input.email.trim().toLowerCase();
    const role: UserRole = input.role === "admin" ? "admin" : "student";
    const emailVerified = Boolean(input.email_verified);

    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      const { error: uErr } = await sb.from("users").insert({
        id,
        email,
        password_hash: input.password_hash,
        role,
        email_verified: emailVerified,
        verification_token: input.verification_token ?? null,
        verification_expires_at: input.verification_expires_at ?? null,
        auth_provider: input.auth_provider ?? "credentials",
        created_at: now,
        updated_at: now,
      });
      if (uErr) throw new Error(uErr.message);

      const { data: profile, error: pErr } = await sb
        .from("student_profiles")
        .insert({
          id: profileId,
          user_id: id,
          name: input.name,
          email,
          education_level: input.education_level,
          class_or_semester: input.class_or_semester,
          subjects: input.subjects,
          exam_goals: input.exam_goals,
          daily_goal_minutes: 120,
          preferred_teaching_mode: "detailed",
          theme_preference: "system",
          study_streak: 1,
          last_study_date: now.slice(0, 10),
          created_at: now,
          updated_at: now,
        })
        .select("*")
        .single();
      if (pErr) throw new Error(pErr.message);
      return { userId: id, profile: { ...(profile as StudentProfile), role, email_verified: emailVerified } };
    }

    const db = getDb();
    db.prepare(
      "INSERT INTO users (id, email, password_hash, role, email_verified, verification_token, verification_expires_at, auth_provider, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(
      id,
      email,
      input.password_hash,
      role,
      emailVerified ? 1 : 0,
      input.verification_token ?? null,
      input.verification_expires_at ?? null,
      input.auth_provider ?? "credentials",
      now,
      now
    );

    db.prepare(
      `INSERT INTO student_profiles (id, user_id, name, email, education_level, class_or_semester, subjects, exam_goals, daily_goal_minutes, preferred_teaching_mode, theme_preference, study_streak, last_study_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 120, 'detailed', 'system', 1, ?, ?, ?)`
    ).run(
      profileId,
      id,
      input.name,
      email,
      input.education_level,
      input.class_or_semester,
      JSON.stringify(input.subjects),
      input.exam_goals,
      now.slice(0, 10),
      now,
      now
    );

    const profile = (await this.getProfile(id))!;
    return { userId: id, profile };
  },

  async setResetToken(email: string, token: string, expiresAt: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    if (isSupabaseConfigured()) {
      const { error } = await getSupabaseAdmin()
        .from("users")
        .update({ reset_token: token, reset_token_expires_at: expiresAt, updated_at: new Date().toISOString() })
        .eq("email", normalized);
      return !error;
    }
    const res = getDb()
      .prepare("UPDATE users SET reset_token = ?, reset_token_expires_at = ?, updated_at = ? WHERE email = ?")
      .run(token, expiresAt, new Date().toISOString(), normalized);
    return Number(res.changes) > 0;
  },

  async resetPasswordWithToken(token: string, newHash: string): Promise<boolean> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      const { data: user } = await sb
        .from("users")
        .select("id, reset_token_expires_at")
        .eq("reset_token", token)
        .maybeSingle();
      if (!user || !user.reset_token_expires_at || user.reset_token_expires_at < now) return false;
      const { error } = await sb
        .from("users")
        .update({ password_hash: newHash, reset_token: null, reset_token_expires_at: null, updated_at: now })
        .eq("id", user.id);
      return !error;
    }
    const user = getDb()
      .prepare("SELECT id, reset_token_expires_at FROM users WHERE reset_token = ?")
      .get(token) as { id: string; reset_token_expires_at: string | null } | undefined;
    if (!user || !user.reset_token_expires_at || user.reset_token_expires_at < now) return false;
    getDb()
      .prepare("UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires_at = NULL, updated_at = ? WHERE id = ?")
      .run(newHash, now, user.id);
    return true;
  },

  async updatePassword(userId: string, newHash: string): Promise<void> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("users").update({ password_hash: newHash, updated_at: now }).eq("id", userId);
      return;
    }
    getDb().prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(newHash, now, userId);
  },

  async getProfile(userId: string): Promise<StudentProfile | null> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("student_profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (!data) return null;
      return {
        ...data,
        subjects: parseJson<string[]>(data.subjects, []),
      } as StudentProfile;
    }
    const row = getDb()
      .prepare("SELECT * FROM student_profiles WHERE user_id = ?")
      .get(userId) as any;
    if (!row) return null;
    return {
      ...row,
      subjects: parseJson<string[]>(row.subjects, []),
    };
  },

  async updateProfile(userId: string, patch: Partial<StudentProfile>): Promise<StudentProfile | null> {
    const now = new Date().toISOString();
    const existing = await this.getProfile(userId);
    if (!existing) return null;

    const updated = {
      name: patch.name ?? existing.name,
      education_level: patch.education_level ?? existing.education_level,
      class_or_semester: patch.class_or_semester ?? existing.class_or_semester,
      subjects: patch.subjects ?? existing.subjects,
      exam_goals: patch.exam_goals ?? existing.exam_goals,
      daily_goal_minutes: patch.daily_goal_minutes ?? existing.daily_goal_minutes,
      preferred_teaching_mode: patch.preferred_teaching_mode ?? existing.preferred_teaching_mode,
      theme_preference: patch.theme_preference ?? existing.theme_preference,
      study_streak: patch.study_streak ?? existing.study_streak,
      last_study_date: patch.last_study_date !== undefined ? patch.last_study_date : existing.last_study_date,
      updated_at: now,
    };

    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("student_profiles")
        .update(updated)
        .eq("user_id", userId)
        .select("*")
        .single();
      return data ? ({ ...data, subjects: parseJson<string[]>(data.subjects, []) } as StudentProfile) : null;
    }

    getDb()
      .prepare(
        `UPDATE student_profiles SET name=?, education_level=?, class_or_semester=?, subjects=?, exam_goals=?, daily_goal_minutes=?, preferred_teaching_mode=?, theme_preference=?, study_streak=?, last_study_date=?, updated_at=? WHERE user_id=?`
      )
      .run(
        updated.name,
        updated.education_level,
        updated.class_or_semester,
        JSON.stringify(updated.subjects),
        updated.exam_goals,
        updated.daily_goal_minutes,
        updated.preferred_teaching_mode,
        updated.theme_preference,
        updated.study_streak,
        updated.last_study_date,
        updated.updated_at,
        userId
      );
    return this.getProfile(userId);
  },

  async touchStudyStreak(userId: string): Promise<void> {
    const profile = await this.getProfile(userId);
    if (!profile) return;
    const today = new Date().toISOString().slice(0, 10);
    if (profile.last_study_date === today) return;

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yStr = yesterday.toISOString().slice(0, 10);

    const newStreak = profile.last_study_date === yStr ? (profile.study_streak || 0) + 1 : 1;
    await this.updateProfile(userId, { study_streak: newStreak, last_study_date: today });
  },

  // ---------------- SUBJECTS & TOPICS ----------------
  async listSubjects(userId?: string): Promise<Array<{ id: string; name: string; category: string; color: string; topics: string[] }>> {
    if (isSupabaseConfigured()) {
      const { data: subjs } = await getSupabaseAdmin()
        .from("subjects")
        .select("*")
        .or(userId ? `is_system.eq.true,user_id.eq.${userId}` : "is_system.eq.true");
      if (!subjs || subjs.length === 0) {
        return SUBJECT_CATALOG.map((s) => ({ id: s.slug, name: s.name, category: s.category, color: s.color, topics: s.topics }));
      }
      const { data: tops } = await getSupabaseAdmin().from("topics").select("*");
      return subjs.map((s: any) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        color: s.color,
        topics: (tops ?? []).filter((t: any) => t.subject_id === s.id).map((t: any) => t.name),
      }));
    }

    const db = getDb();
    const subjs = db
      .prepare("SELECT * FROM subjects WHERE is_system = 1 OR user_id = ? ORDER BY name ASC")
      .all(userId ?? "") as any[];
    const tops = db.prepare("SELECT * FROM topics").all() as any[];
    return subjs.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      color: s.color,
      topics: tops.filter((t) => t.subject_id === s.id).map((t) => t.name),
    }));
  },

  // ---------------- CHAT SESSIONS & MESSAGES ----------------
  async listChatSessions(userId: string): Promise<ChatSession[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("chat_sessions")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      return (data ?? []) as ChatSession[];
    }
    return getDb()
      .prepare("SELECT * FROM chat_sessions WHERE user_id = ? ORDER BY updated_at DESC")
      .all(userId) as unknown as ChatSession[];
  },

  async createChatSession(input: {
    userId: string;
    subject_name: string;
    teaching_mode: string;
    material_id?: string | null;
    title?: string;
  }): Promise<ChatSession> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const row: ChatSession = {
      id,
      user_id: input.userId,
      subject_name: input.subject_name || "General Studies",
      teaching_mode: (input.teaching_mode as any) || "detailed",
      material_id: input.material_id ?? null,
      title: input.title || `${input.subject_name || "Study"} Session`,
      created_at: now,
      updated_at: now,
    };

    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("chat_sessions").insert(row).select("*").single();
      if (error) throw new Error(error.message);
      return data as ChatSession;
    }

    getDb()
      .prepare(
        "INSERT INTO chat_sessions (id, user_id, subject_id, subject_name, teaching_mode, material_id, title, created_at, updated_at) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)"
      )
      .run(row.id, row.user_id, row.subject_name, row.teaching_mode, row.material_id, row.title, row.created_at, row.updated_at);
    return row;
  },

  async getChatSession(userId: string, sessionId: string): Promise<ChatSession | null> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("chat_sessions")
        .select("*")
        .eq("id", sessionId)
        .eq("user_id", userId)
        .maybeSingle();
      return (data as ChatSession) ?? null;
    }
    const row = getDb()
      .prepare("SELECT * FROM chat_sessions WHERE id = ? AND user_id = ?")
      .get(sessionId, userId) as any;
    return row ?? null;
  },

  async updateChatSession(userId: string, sessionId: string, patch: Partial<Pick<ChatSession, "title" | "teaching_mode" | "subject_name" | "material_id">>): Promise<void> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin()
        .from("chat_sessions")
        .update({ ...patch, updated_at: now })
        .eq("id", sessionId)
        .eq("user_id", userId);
      return;
    }
    const existing = await this.getChatSession(userId, sessionId);
    if (!existing) return;
    getDb()
      .prepare("UPDATE chat_sessions SET title=?, teaching_mode=?, subject_name=?, material_id=?, updated_at=? WHERE id=? AND user_id=?")
      .run(
        patch.title ?? existing.title,
        patch.teaching_mode ?? existing.teaching_mode,
        patch.subject_name ?? existing.subject_name,
        patch.material_id !== undefined ? patch.material_id : existing.material_id,
        now,
        sessionId,
        userId
      );
  },

  async deleteChatSession(userId: string, sessionId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("chat_sessions").delete().eq("id", sessionId).eq("user_id", userId);
      return;
    }
    getDb().prepare("DELETE FROM chat_sessions WHERE id = ? AND user_id = ?").run(sessionId, userId);
  },

  async listChatMessages(userId: string, sessionId: string): Promise<ChatMessage[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("chat_messages")
        .select("*")
        .eq("session_id", sessionId)
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      return (data ?? []).map((m: any) => ({
        ...m,
        citations: parseJson(m.citations, []),
        metadata: parseJson(m.metadata, {}),
      }));
    }
    const rows = getDb()
      .prepare("SELECT * FROM chat_messages WHERE session_id = ? AND user_id = ? ORDER BY created_at ASC")
      .all(sessionId, userId) as any[];
    return rows.map((m) => ({
      ...m,
      citations: parseJson(m.citations, []),
      metadata: parseJson(m.metadata, {}),
    }));
  },

  async addChatMessage(msg: Omit<ChatMessage, "id" | "created_at">): Promise<ChatMessage> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const record: ChatMessage = { ...msg, id, created_at: now };
    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("chat_messages").insert(record).select("*").single();
      if (error) throw new Error(error.message);
      await getSupabaseAdmin().from("chat_sessions").update({ updated_at: now }).eq("id", msg.session_id);
      return data as ChatMessage;
    }
    getDb()
      .prepare(
        "INSERT INTO chat_messages (id, session_id, user_id, role, content, teaching_mode, citations, check_question, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        record.id,
        record.session_id,
        record.user_id,
        record.role,
        record.content,
        record.teaching_mode,
        JSON.stringify(record.citations ?? []),
        record.check_question,
        JSON.stringify(record.metadata ?? {}),
        record.created_at
      );
    getDb().prepare("UPDATE chat_sessions SET updated_at = ? WHERE id = ?").run(now, msg.session_id);
    return record;
  },

  // ---------------- STUDY MATERIALS ----------------
  async listMaterials(userId: string): Promise<StudyMaterial[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("study_materials")
        .select("*")
        .or(`is_system.eq.true,user_id.eq.${userId}`)
        .order("created_at", { ascending: false });
      return (data ?? []).map((r: any) => ({
        ...r,
        is_system: Boolean(r.is_system),
        chunks: parseJson(r.chunks, []),
        important_questions: parseJson(r.important_questions, []),
      }));
    }
    const rows = getDb()
      .prepare("SELECT * FROM study_materials WHERE is_system = 1 OR user_id = ? ORDER BY is_system ASC, created_at DESC")
      .all(userId) as any[];
    return rows.map((r) => ({
      ...r,
      is_system: Boolean(r.is_system),
      chunks: parseJson(r.chunks, []),
      important_questions: parseJson(r.important_questions, []),
    }));
  },

  async getMaterial(userId: string, id: string): Promise<StudyMaterial | null> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("study_materials")
        .select("*")
        .eq("id", id)
        .or(`is_system.eq.true,user_id.eq.${userId}`)
        .maybeSingle();
      if (!data) return null;
      return {
        ...data,
        is_system: Boolean(data.is_system),
        chunks: parseJson(data.chunks, []),
        important_questions: parseJson(data.important_questions, []),
      } as StudyMaterial;
    }
    const row = getDb()
      .prepare("SELECT * FROM study_materials WHERE id = ? AND (is_system = 1 OR user_id = ?)")
      .get(id, userId) as any;
    if (!row) return null;
    return {
      ...row,
      is_system: Boolean(row.is_system),
      chunks: parseJson(row.chunks, []),
      important_questions: parseJson(row.important_questions, []),
    };
  },

  async createMaterial(input: Omit<StudyMaterial, "id" | "created_at">): Promise<StudyMaterial> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const record: StudyMaterial = {
      ...input,
      class_level: input.class_level || "All Classes",
      is_system: Boolean(input.is_system),
      textbook_id: input.textbook_id ?? null,
      chapter_id: input.chapter_id ?? null,
      academic_year: input.academic_year || "2025-26",
      page_count: input.page_count ?? 1,
      source_url: input.source_url ?? "",
      extraction_method: input.extraction_method ?? "text",
      id,
      created_at: now,
    };

    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("study_materials").insert(record).select("*").single();
      if (error) throw new Error(error.message);
      return data as StudyMaterial;
    }

    getDb()
      .prepare(
        `INSERT INTO study_materials (id, user_id, subject_id, subject_name, class_level, is_system, textbook_id, chapter_id, academic_year, page_count, source_url, extraction_method, title, file_name, file_type, file_size, storage_path, extracted_text, chunks, summary, short_notes, long_notes, formula_sheet, key_definitions, important_concepts, important_questions, created_at)
         VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        record.id,
        record.user_id,
        record.subject_name,
        record.class_level ?? "All Classes",
        record.is_system ? 1 : 0,
        record.textbook_id ?? null,
        record.chapter_id ?? null,
        record.academic_year ?? "2025-26",
        record.page_count ?? 1,
        record.source_url ?? "",
        record.extraction_method ?? "text",
        record.title,
        record.file_name,
        record.file_type,
        record.file_size,
        record.storage_path,
        record.extracted_text,
        JSON.stringify(record.chunks),
        record.summary,
        record.short_notes,
        record.long_notes,
        record.formula_sheet,
        record.key_definitions,
        record.important_concepts,
        JSON.stringify(record.important_questions),
        record.created_at
      );
    return record;
  },

  async updateMaterialNotes(userId: string, id: string, patch: Partial<StudyMaterial>): Promise<StudyMaterial | null> {
    const existing = await this.getMaterial(userId, id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("study_materials")
        .update({
          summary: updated.summary,
          short_notes: updated.short_notes,
          long_notes: updated.long_notes,
          formula_sheet: updated.formula_sheet,
          key_definitions: updated.key_definitions,
          important_concepts: updated.important_concepts,
          important_questions: updated.important_questions,
        })
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .single();
      return data as StudyMaterial;
    }
    getDb()
      .prepare(
        `UPDATE study_materials SET summary=?, short_notes=?, long_notes=?, formula_sheet=?, key_definitions=?, important_concepts=?, important_questions=? WHERE id=? AND user_id=?`
      )
      .run(
        updated.summary,
        updated.short_notes,
        updated.long_notes,
        updated.formula_sheet,
        updated.key_definitions,
        updated.important_concepts,
        JSON.stringify(updated.important_questions),
        id,
        userId
      );
    return this.getMaterial(userId, id);
  },

  async deleteMaterial(userId: string, id: string): Promise<void> {
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("study_materials").delete().eq("id", id).eq("user_id", userId);
      return;
    }
    getDb().prepare("DELETE FROM study_materials WHERE id = ? AND user_id = ?").run(id, userId);
  },

  // ---------------- SAMPLE PAPERS & QUESTIONS ----------------
  async listSamplePapers(userId: string): Promise<SamplePaper[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("sample_papers")
        .select("*")
        .or(`is_system.eq.true,user_id.eq.${userId}`)
        .order("created_at", { ascending: false });
      const { data: qs } = await getSupabaseAdmin().from("questions").select("sample_paper_id");
      return (data ?? []).map((p: any) => ({
        ...p,
        formats: parseJson(p.formats, []),
        question_count: (qs ?? []).filter((q: any) => q.sample_paper_id === p.id).length,
      }));
    }
    const db = getDb();
    const papers = db
      .prepare("SELECT * FROM sample_papers WHERE is_system = 1 OR user_id = ? ORDER BY created_at DESC")
      .all(userId) as any[];
    const counts = db
      .prepare("SELECT sample_paper_id, COUNT(*) as cnt FROM questions WHERE sample_paper_id IS NOT NULL GROUP BY sample_paper_id")
      .all() as Array<{ sample_paper_id: string; cnt: number }>;
    const countMap = new Map(counts.map((c) => [c.sample_paper_id, c.cnt]));
    return papers.map((p) => ({
      ...p,
      is_system: Boolean(p.is_system),
      formats: parseJson(p.formats, []),
      question_count: countMap.get(p.id) ?? 0,
    }));
  },

  async getSamplePaperWithQuestions(userId: string, paperId: string): Promise<{ paper: SamplePaper; questions: QuestionItem[] } | null> {
    if (isSupabaseConfigured()) {
      const { data: paper } = await getSupabaseAdmin()
        .from("sample_papers")
        .select("*")
        .eq("id", paperId)
        .or(`is_system.eq.true,user_id.eq.${userId}`)
        .maybeSingle();
      if (!paper) return null;
      const { data: qs } = await getSupabaseAdmin().from("questions").select("*").eq("sample_paper_id", paperId);
      return {
        paper: { ...paper, formats: parseJson(paper.formats, []) } as SamplePaper,
        questions: (qs ?? []).map((q: any) => ({
          ...q,
          options: parseJson(q.options, []),
          correct_answer: parseJson(q.correct_answer, ""),
          rubric: parseJson(q.rubric, []),
        })),
      };
    }
    const db = getDb();
    const paper = db
      .prepare("SELECT * FROM sample_papers WHERE id = ? AND (is_system = 1 OR user_id = ?)")
      .get(paperId, userId) as any;
    if (!paper) return null;
    const qs = db.prepare("SELECT * FROM questions WHERE sample_paper_id = ?").all(paperId) as any[];
    return {
      paper: { ...paper, is_system: Boolean(paper.is_system), formats: parseJson(paper.formats, []) },
      questions: qs.map((q) => ({
        ...q,
        options: parseJson(q.options, []),
        correct_answer: parseJson(q.correct_answer, ""),
        rubric: parseJson(q.rubric, []),
      })),
    };
  },

  async createSamplePaperWithQuestions(
    userId: string,
    paperInput: Omit<SamplePaper, "id" | "user_id" | "is_system" | "created_at">,
    questionsInput: Array<Omit<QuestionItem, "id">>
  ): Promise<{ paper: SamplePaper; questions: QuestionItem[] }> {
    const paperId = crypto.randomUUID();
    const now = new Date().toISOString();
    const paper: SamplePaper = {
      ...paperInput,
      class_level: paperInput.class_level || "All Classes",
      academic_year: paperInput.academic_year || "2025-26",
      chapter_name: paperInput.chapter_name || "Complete Syllabus",
      id: paperId,
      user_id: userId,
      is_system: false,
      created_at: now,
      question_count: questionsInput.length,
    };

    const questions: QuestionItem[] = questionsInput.map((q) => ({
      ...q,
      class_level: q.class_level || paper.class_level || "All Classes",
      chapter_name: q.chapter_name || paper.chapter_name || "",
      source_reference: q.source_reference || paper.title,
      question_origin: q.question_origin || "ai_generated",
      validation_status: q.validation_status || "verified",
      rubric: q.rubric || [],
      model_answer: q.model_answer || q.explanation || "",
      id: crypto.randomUUID(),
    }));

    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      await sb.from("sample_papers").insert({
        id: paper.id,
        user_id: userId,
        subject_name: paper.subject_name,
        class_level: paper.class_level,
        academic_year: paper.academic_year,
        chapter_name: paper.chapter_name,
        topic_name: paper.topic_name,
        title: paper.title,
        paper_type: paper.paper_type,
        difficulty: paper.difficulty,
        duration_minutes: paper.duration_minutes,
        total_marks: paper.total_marks,
        formats: paper.formats,
        is_system: false,
        created_at: now,
      });
      await sb.from("questions").insert(
        questions.map((q) => ({
          ...q,
          user_id: userId,
          sample_paper_id: paper.id,
          created_at: now,
        }))
      );
      return { paper, questions };
    }

    const db = getDb();
    db.prepare(
      "INSERT INTO sample_papers (id, user_id, subject_id, subject_name, class_level, academic_year, chapter_name, topic_name, title, paper_type, difficulty, duration_minutes, total_marks, formats, is_system, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)"
    ).run(
      paper.id,
      userId,
      paper.subject_name,
      paper.class_level ?? "All Classes",
      paper.academic_year ?? "2025-26",
      paper.chapter_name ?? "Complete Syllabus",
      paper.topic_name,
      paper.title,
      paper.paper_type,
      paper.difficulty,
      paper.duration_minutes,
      paper.total_marks,
      JSON.stringify(paper.formats),
      now
    );

    const insQ = db.prepare(
      "INSERT INTO questions (id, user_id, subject_id, topic_id, sample_paper_id, quiz_id, subject_name, class_level, chapter_name, topic_name, question_type, difficulty, prompt, options, correct_answer, explanation, marks, source_reference, question_origin, validation_status, rubric, model_answer, created_at) VALUES (?, ?, NULL, NULL, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const q of questions) {
      insQ.run(
        q.id,
        userId,
        paper.id,
        q.subject_name,
        q.class_level ?? "All Classes",
        q.chapter_name ?? "",
        q.topic_name,
        q.question_type,
        q.difficulty,
        q.prompt,
        JSON.stringify(q.options),
        JSON.stringify(q.correct_answer),
        q.explanation,
        q.marks,
        q.source_reference ?? "",
        q.question_origin ?? "ai_generated",
        q.validation_status ?? "verified",
        JSON.stringify(q.rubric ?? []),
        q.model_answer ?? "",
        now
      );
    }
    return { paper, questions };
  },

  async createTestAttempt(input: {
    userId: string;
    sample_paper_id: string | null;
    attempt_type: "sample_paper" | "revision_test";
    title: string;
    subject_name: string;
    max_score: number;
  }): Promise<TestAttempt> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const row: TestAttempt = {
      id,
      user_id: input.userId,
      sample_paper_id: input.sample_paper_id,
      attempt_type: input.attempt_type,
      title: input.title,
      subject_name: input.subject_name,
      score: 0,
      max_score: input.max_score,
      percentage: 0,
      correct_count: 0,
      incorrect_count: 0,
      time_taken_seconds: 0,
      status: "in_progress",
      analysis: {},
      started_at: now,
      submitted_at: null,
    };

    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("test_attempts").insert(row).select("*").single();
      if (error) throw new Error(error.message);
      return data as TestAttempt;
    }

    getDb()
      .prepare(
        "INSERT INTO test_attempts (id, user_id, sample_paper_id, attempt_type, title, subject_name, score, max_score, percentage, correct_count, incorrect_count, time_taken_seconds, status, analysis, started_at, submitted_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 0, 0, 0, 0, 'in_progress', '{}', ?, NULL)"
      )
      .run(row.id, row.user_id, row.sample_paper_id, row.attempt_type, row.title, row.subject_name, row.max_score, row.started_at);
    return row;
  },

  async getTestAttempt(userId: string, attemptId: string): Promise<TestAttempt | null> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("test_attempts")
        .select("*")
        .eq("id", attemptId)
        .eq("user_id", userId)
        .maybeSingle();
      return (data as TestAttempt) ?? null;
    }
    const row = getDb()
      .prepare("SELECT * FROM test_attempts WHERE id = ? AND user_id = ?")
      .get(attemptId, userId) as any;
    if (!row) return null;
    return { ...row, analysis: parseJson(row.analysis, {}) };
  },

  async finalizeTestAttempt(
    userId: string,
    attemptId: string,
    result: {
      score: number;
      max_score: number;
      percentage: number;
      correct_count: number;
      incorrect_count: number;
      time_taken_seconds: number;
      analysis: Record<string, unknown>;
      answers: Array<{
        question_id: string;
        subject_name: string;
        topic_name: string;
        submitted_answer: unknown;
        is_correct: boolean;
        marks_awarded: number;
        max_marks: number;
        ai_feedback: string;
        rubric_breakdown?: Array<{ step: string; awarded: number; max: number; note?: string }>;
        needs_manual_review?: boolean;
      }>;
    }
  ): Promise<TestAttempt | null> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      const { data: existing } = await sb
        .from("test_attempts")
        .select("status")
        .eq("id", attemptId)
        .eq("user_id", userId)
        .single();
      if (!existing || existing.status === "submitted") return null;

      const { data } = await sb
        .from("test_attempts")
        .update({
          score: result.score,
          max_score: result.max_score,
          percentage: result.percentage,
          correct_count: result.correct_count,
          incorrect_count: result.incorrect_count,
          time_taken_seconds: result.time_taken_seconds,
          status: "submitted",
          analysis: result.analysis,
          submitted_at: now,
        })
        .eq("id", attemptId)
        .eq("user_id", userId)
        .select("*")
        .single();

      if (result.answers.length > 0) {
        await sb.from("student_answers").insert(
          result.answers.map((a) => ({
            id: crypto.randomUUID(),
            user_id: userId,
            question_id: a.question_id,
            test_attempt_id: attemptId,
            subject_name: a.subject_name,
            topic_name: a.topic_name,
            submitted_answer: a.submitted_answer,
            is_correct: a.is_correct,
            marks_awarded: a.marks_awarded,
            max_marks: a.max_marks,
            ai_feedback: a.ai_feedback,
            rubric_breakdown: a.rubric_breakdown ?? [],
            needs_manual_review: Boolean(a.needs_manual_review),
            manual_review_status: a.needs_manual_review ? "requested" : "none",
            created_at: now,
          }))
        );
      }
      return data as TestAttempt;
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT status FROM test_attempts WHERE id = ? AND user_id = ?")
      .get(attemptId, userId) as { status: string } | undefined;
    if (!existing || existing.status === "submitted") return null;

    db.prepare(
      "UPDATE test_attempts SET score=?, max_score=?, percentage=?, correct_count=?, incorrect_count=?, time_taken_seconds=?, status='submitted', analysis=?, submitted_at=? WHERE id=? AND user_id=?"
    ).run(
      result.score,
      result.max_score,
      result.percentage,
      result.correct_count,
      result.incorrect_count,
      result.time_taken_seconds,
      JSON.stringify(result.analysis),
      now,
      attemptId,
      userId
    );

    const insA = db.prepare(
      "INSERT INTO student_answers (id, user_id, question_id, quiz_attempt_id, test_attempt_id, subject_name, topic_name, submitted_answer, is_correct, marks_awarded, max_marks, ai_feedback, rubric_breakdown, needs_manual_review, manual_review_status, created_at) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const a of result.answers) {
      insA.run(
        crypto.randomUUID(),
        userId,
        a.question_id,
        attemptId,
        a.subject_name,
        a.topic_name,
        JSON.stringify(a.submitted_answer),
        a.is_correct ? 1 : 0,
        a.marks_awarded,
        a.max_marks,
        a.ai_feedback,
        JSON.stringify(a.rubric_breakdown ?? []),
        a.needs_manual_review ? 1 : 0,
        a.needs_manual_review ? "requested" : "none",
        now
      );
    }

    await this.touchStudyStreak(userId);
    return this.getTestAttempt(userId, attemptId);
  },

  async listTestAttempts(userId: string): Promise<TestAttempt[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("test_attempts")
        .select("*")
        .eq("user_id", userId)
        .order("started_at", { ascending: false });
      return (data ?? []) as TestAttempt[];
    }
    const rows = getDb()
      .prepare("SELECT * FROM test_attempts WHERE user_id = ? ORDER BY started_at DESC")
      .all(userId) as any[];
    return rows.map((r) => ({ ...r, analysis: parseJson(r.analysis, {}) }));
  },

  // ---------------- QUIZZES & QUIZ ATTEMPTS ----------------
  async listQuizzes(userId: string): Promise<QuizItem[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("quizzes")
        .select("*")
        .or(`is_system.eq.true,user_id.eq.${userId}`)
        .order("created_at", { ascending: false });
      return (data ?? []) as QuizItem[];
    }
    const rows = getDb()
      .prepare("SELECT * FROM quizzes WHERE is_system = 1 OR user_id = ? ORDER BY created_at DESC")
      .all(userId) as any[];
    return rows.map((r) => ({ ...r, is_system: Boolean(r.is_system) }));
  },

  async getQuizWithQuestions(userId: string, quizId: string): Promise<{ quiz: QuizItem; questions: QuestionItem[] } | null> {
    if (isSupabaseConfigured()) {
      const { data: quiz } = await getSupabaseAdmin()
        .from("quizzes")
        .select("*")
        .eq("id", quizId)
        .or(`is_system.eq.true,user_id.eq.${userId}`)
        .maybeSingle();
      if (!quiz) return null;
      const { data: qs } = await getSupabaseAdmin().from("questions").select("*").eq("quiz_id", quizId);
      return {
        quiz: quiz as QuizItem,
        questions: (qs ?? []).map((q: any) => ({
          ...q,
          options: parseJson(q.options, []),
          correct_answer: parseJson(q.correct_answer, ""),
        })),
      };
    }
    const db = getDb();
    const quiz = db
      .prepare("SELECT * FROM quizzes WHERE id = ? AND (is_system = 1 OR user_id = ?)")
      .get(quizId, userId) as any;
    if (!quiz) return null;
    const qs = db.prepare("SELECT * FROM questions WHERE quiz_id = ?").all(quizId) as any[];
    return {
      quiz: { ...quiz, is_system: Boolean(quiz.is_system) },
      questions: qs.map((q) => ({
        ...q,
        options: parseJson(q.options, []),
        correct_answer: parseJson(q.correct_answer, ""),
      })),
    };
  },

  async createQuizWithQuestions(
    userId: string,
    quizInput: Omit<QuizItem, "id" | "user_id" | "is_system" | "created_at">,
    questionsInput: Array<Omit<QuestionItem, "id">>
  ): Promise<{ quiz: QuizItem; questions: QuestionItem[] }> {
    const quizId = crypto.randomUUID();
    const now = new Date().toISOString();
    const quiz: QuizItem = {
      ...quizInput,
      class_level: quizInput.class_level || "All Classes",
      id: quizId,
      user_id: userId,
      is_system: false,
      created_at: now,
    };
    const questions: QuestionItem[] = questionsInput.map((q) => ({
      ...q,
      id: crypto.randomUUID(),
    }));

    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      await sb.from("quizzes").insert({ ...quiz, user_id: userId, is_system: false });
      await sb.from("questions").insert(
        questions.map((q) => ({ ...q, user_id: userId, quiz_id: quizId, created_at: now }))
      );
      return { quiz, questions };
    }

    const db = getDb();
    db.prepare(
      "INSERT INTO quizzes (id, user_id, subject_id, subject_name, class_level, topic_name, title, quiz_mode, difficulty, time_limit_seconds, total_questions, is_system, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)"
    ).run(
      quiz.id,
      userId,
      quiz.subject_name,
      quiz.class_level ?? "All Classes",
      quiz.topic_name,
      quiz.title,
      quiz.quiz_mode,
      quiz.difficulty,
      quiz.time_limit_seconds,
      quiz.total_questions,
      now
    );
    const insQ = db.prepare(
      "INSERT INTO questions (id, user_id, subject_id, topic_id, sample_paper_id, quiz_id, subject_name, class_level, chapter_name, topic_name, question_type, difficulty, prompt, options, correct_answer, explanation, marks, source_reference, question_origin, validation_status, rubric, model_answer, created_at) VALUES (?, ?, NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const q of questions) {
      insQ.run(
        q.id,
        userId,
        quiz.id,
        q.subject_name,
        q.class_level ?? quiz.class_level ?? "All Classes",
        q.chapter_name ?? "",
        q.topic_name,
        q.question_type,
        q.difficulty,
        q.prompt,
        JSON.stringify(q.options),
        JSON.stringify(q.correct_answer),
        q.explanation,
        q.marks,
        q.source_reference ?? quiz.title,
        q.question_origin ?? "ai_generated",
        q.validation_status ?? "verified",
        JSON.stringify(q.rubric ?? []),
        q.model_answer ?? q.explanation ?? "",
        now
      );
    }
    return { quiz, questions };
  },

  async saveQuizAttempt(
    userId: string,
    input: {
      quiz_id: string;
      subject_name: string;
      topic_name: string;
      score: number;
      max_score: number;
      percentage: number;
      correct_count: number;
      incorrect_count: number;
      time_taken_seconds: number;
      weak_topics: string[];
      answers: Array<{
        question_id: string;
        subject_name: string;
        topic_name: string;
        submitted_answer: unknown;
        is_correct: boolean;
        marks_awarded: number;
        max_marks: number;
        ai_feedback: string;
        rubric_breakdown?: Array<{ step: string; awarded: number; max: number; note?: string }>;
        needs_manual_review?: boolean;
      }>;
    }
  ): Promise<QuizAttempt> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const attempt: QuizAttempt = {
      id,
      user_id: userId,
      quiz_id: input.quiz_id,
      subject_name: input.subject_name,
      topic_name: input.topic_name,
      score: input.score,
      max_score: input.max_score,
      percentage: input.percentage,
      correct_count: input.correct_count,
      incorrect_count: input.incorrect_count,
      time_taken_seconds: input.time_taken_seconds,
      status: "completed",
      weak_topics: input.weak_topics,
      completed_at: now,
    };

    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      await sb.from("quiz_attempts").insert(attempt);
      if (input.answers.length > 0) {
        await sb.from("student_answers").insert(
          input.answers.map((a) => ({
            id: crypto.randomUUID(),
            user_id: userId,
            question_id: a.question_id,
            quiz_attempt_id: id,
            subject_name: a.subject_name,
            topic_name: a.topic_name,
            submitted_answer: a.submitted_answer,
            is_correct: a.is_correct,
            marks_awarded: a.marks_awarded,
            max_marks: a.max_marks,
            ai_feedback: a.ai_feedback,
            rubric_breakdown: a.rubric_breakdown ?? [],
            needs_manual_review: Boolean(a.needs_manual_review),
            manual_review_status: a.needs_manual_review ? "requested" : "none",
            created_at: now,
          }))
        );
      }
      await this.touchStudyStreak(userId);
      return attempt;
    }

    const db = getDb();
    db.prepare(
      "INSERT INTO quiz_attempts (id, user_id, quiz_id, subject_name, topic_name, score, max_score, percentage, correct_count, incorrect_count, time_taken_seconds, status, weak_topics, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?)"
    ).run(
      attempt.id,
      userId,
      attempt.quiz_id,
      attempt.subject_name,
      attempt.topic_name,
      attempt.score,
      attempt.max_score,
      attempt.percentage,
      attempt.correct_count,
      attempt.incorrect_count,
      attempt.time_taken_seconds,
      JSON.stringify(attempt.weak_topics),
      now
    );

    const insA = db.prepare(
      "INSERT INTO student_answers (id, user_id, question_id, quiz_attempt_id, test_attempt_id, subject_name, topic_name, submitted_answer, is_correct, marks_awarded, max_marks, ai_feedback, rubric_breakdown, needs_manual_review, manual_review_status, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const a of input.answers) {
      insA.run(
        crypto.randomUUID(),
        userId,
        a.question_id,
        id,
        a.subject_name,
        a.topic_name,
        JSON.stringify(a.submitted_answer),
        a.is_correct ? 1 : 0,
        a.marks_awarded,
        a.max_marks,
        a.ai_feedback,
        JSON.stringify(a.rubric_breakdown ?? []),
        a.needs_manual_review ? 1 : 0,
        a.needs_manual_review ? "requested" : "none",
        now
      );
    }
    await this.touchStudyStreak(userId);
    return attempt;
  },

  async listQuizAttempts(userId: string): Promise<QuizAttempt[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("quiz_attempts")
        .select("*")
        .eq("user_id", userId)
        .order("completed_at", { ascending: false });
      return (data ?? []).map((r: any) => ({ ...r, weak_topics: parseJson(r.weak_topics, []) }));
    }
    const rows = getDb()
      .prepare("SELECT * FROM quiz_attempts WHERE user_id = ? ORDER BY completed_at DESC")
      .all(userId) as any[];
    return rows.map((r) => ({ ...r, weak_topics: parseJson(r.weak_topics, []) }));
  },

  // ---------------- REVISION & STUDENT ANSWERS ----------------
  async listStudentAnswers(userId: string): Promise<any[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("student_answers")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      return (data ?? []).map((r: any) => ({
        ...r,
        rubric_breakdown: parseJson(r.rubric_breakdown, []),
        needs_manual_review: Boolean(r.needs_manual_review),
      }));
    }
    const rows = getDb()
      .prepare("SELECT * FROM student_answers WHERE user_id = ? ORDER BY created_at DESC")
      .all(userId) as any[];
    return rows.map((r) => ({
      ...r,
      is_correct: Boolean(r.is_correct),
      submitted_answer: parseJson(r.submitted_answer, ""),
      rubric_breakdown: parseJson(r.rubric_breakdown, []),
      needs_manual_review: Boolean(r.needs_manual_review),
    }));
  },

  async listIncorrectQuestionsForUser(userId: string): Promise<QuestionItem[]> {
    if (isSupabaseConfigured()) {
      const { data: ans } = await getSupabaseAdmin()
        .from("student_answers")
        .select("question_id")
        .eq("user_id", userId)
        .eq("is_correct", false)
        .limit(20);
      const ids = Array.from(new Set((ans ?? []).map((a: any) => a.question_id)));
      if (ids.length === 0) return [];
      const { data: qs } = await getSupabaseAdmin().from("questions").select("*").in("id", ids);
      return (qs ?? []).map((q: any) => ({
        ...q,
        options: parseJson(q.options, []),
        correct_answer: parseJson(q.correct_answer, ""),
      }));
    }
    const rows = getDb()
      .prepare(
        `SELECT DISTINCT q.* FROM questions q
         INNER JOIN student_answers sa ON sa.question_id = q.id
         WHERE sa.user_id = ? AND sa.is_correct = 0
         ORDER BY sa.created_at DESC LIMIT 20`
      )
      .all(userId) as any[];
    return rows.map((q) => ({
      ...q,
      options: parseJson(q.options, []),
      correct_answer: parseJson(q.correct_answer, ""),
    }));
  },

  async listRevisionHistory(userId: string): Promise<any[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("revision_history")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      return data ?? [];
    }
    return getDb()
      .prepare("SELECT * FROM revision_history WHERE user_id = ? ORDER BY created_at DESC")
      .all(userId) as any[];
  },

  async addRevisionRecord(userId: string, input: {
    subject_name: string;
    topic_name: string;
    revision_type: string;
    accuracy_percent: number;
    questions_count: number;
    interval_days: number;
  }): Promise<any> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const nextReview = new Date();
    nextReview.setDate(nextReview.getDate() + input.interval_days);
    const row = {
      id,
      user_id: userId,
      subject_name: input.subject_name,
      topic_name: input.topic_name,
      revision_type: input.revision_type,
      accuracy_percent: input.accuracy_percent,
      questions_count: input.questions_count,
      next_review_at: nextReview.toISOString(),
      interval_days: input.interval_days,
      status: "completed",
      created_at: now,
    };
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("revision_history").insert(row);
      return row;
    }
    getDb()
      .prepare(
        "INSERT INTO revision_history (id, user_id, subject_name, topic_name, revision_type, accuracy_percent, questions_count, next_review_at, interval_days, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)"
      )
      .run(
        row.id,
        row.user_id,
        row.subject_name,
        row.topic_name,
        row.revision_type,
        row.accuracy_percent,
        row.questions_count,
        row.next_review_at,
        row.interval_days,
        row.created_at
      );
    return row;
  },

  // ---------------- FLASHCARDS ----------------
  async listFlashcards(userId: string): Promise<Flashcard[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("flashcards")
        .select("*")
        .eq("user_id", userId)
        .order("next_review_at", { ascending: true });
      return (data ?? []) as Flashcard[];
    }
    return getDb()
      .prepare("SELECT * FROM flashcards WHERE user_id = ? ORDER BY next_review_at ASC")
      .all(userId) as unknown as Flashcard[];
  },

  async createFlashcard(userId: string, input: {
    subject_name: string;
    deck_name: string;
    front: string;
    back: string;
    hint?: string;
  }): Promise<Flashcard> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const card: Flashcard = {
      id,
      user_id: userId,
      subject_name: input.subject_name,
      deck_name: input.deck_name || `${input.subject_name} Deck`,
      front: input.front,
      back: input.back,
      hint: input.hint ?? "",
      status: "need_revision",
      ease_factor: 2.5,
      interval_days: 1,
      repetitions: 0,
      next_review_at: now,
      last_reviewed_at: null,
      created_at: now,
    };
    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("flashcards").insert(card).select("*").single();
      if (error) throw new Error(error.message);
      return data as Flashcard;
    }
    getDb()
      .prepare(
        "INSERT INTO flashcards (id, user_id, subject_name, deck_name, front, back, hint, status, ease_factor, interval_days, repetitions, next_review_at, last_reviewed_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'need_revision', 2.5, 1, 0, ?, NULL, ?)"
      )
      .run(card.id, userId, card.subject_name, card.deck_name, card.front, card.back, card.hint, now, now);
    return card;
  },

  async reviewFlashcard(userId: string, cardId: string, outcome: "known" | "need_revision"): Promise<Flashcard | null> {
    const cards = await this.listFlashcards(userId);
    const card = cards.find((c) => c.id === cardId);
    if (!card) return null;

    // SM-2 spaced repetition algorithm
    const quality = outcome === "known" ? 5 : 2;
    let repetitions = card.repetitions;
    let interval = card.interval_days;
    let ease = card.ease_factor;

    if (quality >= 3) {
      if (repetitions === 0) interval = 1;
      else if (repetitions === 1) interval = 6;
      else interval = Math.round(interval * ease);
      repetitions += 1;
    } else {
      repetitions = 0;
      interval = 1;
    }

    ease = Math.max(1.3, Number((ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2)));
    const now = new Date();
    const nextReview = new Date(now);
    nextReview.setDate(nextReview.getDate() + interval);

    const patch = {
      status: outcome,
      ease_factor: ease,
      interval_days: interval,
      repetitions,
      next_review_at: nextReview.toISOString(),
      last_reviewed_at: now.toISOString(),
    };

    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("flashcards")
        .update(patch)
        .eq("id", cardId)
        .eq("user_id", userId)
        .select("*")
        .single();
      return data as Flashcard;
    }

    getDb()
      .prepare(
        "UPDATE flashcards SET status=?, ease_factor=?, interval_days=?, repetitions=?, next_review_at=?, last_reviewed_at=? WHERE id=? AND user_id=?"
      )
      .run(patch.status, patch.ease_factor, patch.interval_days, patch.repetitions, patch.next_review_at, patch.last_reviewed_at, cardId, userId);
    return { ...card, ...patch };
  },

  async deleteFlashcard(userId: string, cardId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("flashcards").delete().eq("id", cardId).eq("user_id", userId);
      return;
    }
    getDb().prepare("DELETE FROM flashcards WHERE id = ? AND user_id = ?").run(cardId, userId);
  },

  // ---------------- STUDY SESSIONS & GOALS ----------------
  async listStudySessions(userId: string): Promise<StudySession[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("study_sessions")
        .select("*")
        .eq("user_id", userId)
        .order("started_at", { ascending: false });
      return (data ?? []) as StudySession[];
    }
    return getDb()
      .prepare("SELECT * FROM study_sessions WHERE user_id = ? ORDER BY started_at DESC")
      .all(userId) as unknown as StudySession[];
  },

  async createStudySession(userId: string, input: {
    subject_name: string;
    topic_name: string;
    duration_minutes: number;
    session_type: StudySession["session_type"];
    notes?: string;
  }): Promise<StudySession> {
    const id = crypto.randomUUID();
    const now = new Date();
    const started = new Date(now.getTime() - input.duration_minutes * 60000);
    const row: StudySession = {
      id,
      user_id: userId,
      subject_name: input.subject_name,
      topic_name: input.topic_name || "",
      duration_minutes: input.duration_minutes,
      session_type: input.session_type,
      notes: input.notes ?? "",
      started_at: started.toISOString(),
      ended_at: now.toISOString(),
    };
    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("study_sessions").insert(row).select("*").single();
      if (error) throw new Error(error.message);
      await this.touchStudyStreak(userId);
      return data as StudySession;
    }
    getDb()
      .prepare(
        "INSERT INTO study_sessions (id, user_id, subject_name, topic_name, duration_minutes, session_type, notes, started_at, ended_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(row.id, userId, row.subject_name, row.topic_name, row.duration_minutes, row.session_type, row.notes, row.started_at, row.ended_at);
    await this.touchStudyStreak(userId);
    return row;
  },

  async listStudyGoals(userId: string): Promise<StudyGoal[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("study_goals")
        .select("*")
        .eq("user_id", userId)
        .order("scheduled_date", { ascending: true });
      return (data ?? []) as StudyGoal[];
    }
    const rows = getDb()
      .prepare("SELECT * FROM study_goals WHERE user_id = ? ORDER BY scheduled_date ASC, start_time ASC")
      .all(userId) as any[];
    return rows.map((r) => ({ ...r, is_completed: Boolean(r.is_completed) }));
  },

  async createStudyGoal(userId: string, input: Omit<StudyGoal, "id" | "user_id" | "created_at">): Promise<StudyGoal> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const goal: StudyGoal = { ...input, id, user_id: userId, created_at: now };
    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("study_goals").insert(goal).select("*").single();
      if (error) throw new Error(error.message);
      return data as StudyGoal;
    }
    getDb()
      .prepare(
        "INSERT INTO study_goals (id, user_id, title, subject_name, target_minutes, scheduled_date, start_time, goal_type, exam_date, is_completed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        goal.id,
        userId,
        goal.title,
        goal.subject_name,
        goal.target_minutes,
        goal.scheduled_date,
        goal.start_time,
        goal.goal_type,
        goal.exam_date,
        goal.is_completed ? 1 : 0,
        now
      );
    return goal;
  },

  async toggleStudyGoal(userId: string, goalId: string, isCompleted: boolean): Promise<void> {
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin()
        .from("study_goals")
        .update({ is_completed: isCompleted })
        .eq("id", goalId)
        .eq("user_id", userId);
      return;
    }
    getDb()
      .prepare("UPDATE study_goals SET is_completed = ? WHERE id = ? AND user_id = ?")
      .run(isCompleted ? 1 : 0, goalId, userId);
  },

  async deleteStudyGoal(userId: string, goalId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("study_goals").delete().eq("id", goalId).eq("user_id", userId);
      return;
    }
    getDb().prepare("DELETE FROM study_goals WHERE id = ? AND user_id = ?").run(goalId, userId);
  },

  // ---------------- PROGRESS REPORTS ----------------
  async listProgressReports(userId: string): Promise<ProgressReport[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("progress_reports")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      return (data ?? []).map((r: any) => ({
        ...r,
        strengths: parseJson(r.strengths, []),
        weak_subjects: parseJson(r.weak_subjects, []),
        weak_topics: parseJson(r.weak_topics, []),
        repeated_mistakes: parseJson(r.repeated_mistakes, []),
        recommendations: parseJson(r.recommendations, []),
        metrics_snapshot: parseJson(r.metrics_snapshot, {}),
      }));
    }
    const rows = getDb()
      .prepare("SELECT * FROM progress_reports WHERE user_id = ? ORDER BY created_at DESC")
      .all(userId) as any[];
    return rows.map((r) => ({
      ...r,
      strengths: parseJson(r.strengths, []),
      weak_subjects: parseJson(r.weak_subjects, []),
      weak_topics: parseJson(r.weak_topics, []),
      repeated_mistakes: parseJson(r.repeated_mistakes, []),
      recommendations: parseJson(r.recommendations, []),
      metrics_snapshot: parseJson(r.metrics_snapshot, {}),
    }));
  },

  async createProgressReport(userId: string, input: Omit<ProgressReport, "id" | "user_id" | "created_at">): Promise<ProgressReport> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const report: ProgressReport = { ...input, id, user_id: userId, created_at: now };
    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("progress_reports").insert(report).select("*").single();
      if (error) throw new Error(error.message);
      return data as ProgressReport;
    }
    getDb()
      .prepare(
        "INSERT INTO progress_reports (id, user_id, summary, strengths, weak_subjects, weak_topics, repeated_mistakes, consistency_note, recommendations, metrics_snapshot, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        report.id,
        userId,
        report.summary,
        JSON.stringify(report.strengths),
        JSON.stringify(report.weak_subjects),
        JSON.stringify(report.weak_topics),
        JSON.stringify(report.repeated_mistakes),
        report.consistency_note,
        JSON.stringify(report.recommendations),
        JSON.stringify(report.metrics_snapshot),
        now
      );
    return report;
  },

  // ---------------- EMAIL VERIFICATION ----------------
  async setVerificationToken(email: string, token: string, expiresAt: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      const { error } = await getSupabaseAdmin()
        .from("users")
        .update({ verification_token: token, verification_expires_at: expiresAt, updated_at: now })
        .eq("email", normalized);
      return !error;
    }
    const res = getDb()
      .prepare("UPDATE users SET verification_token = ?, verification_expires_at = ?, updated_at = ? WHERE email = ?")
      .run(token, expiresAt, now, normalized);
    return Number(res.changes) > 0;
  },

  async verifyUserEmailWithToken(token: string): Promise<boolean> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      const { data: user } = await sb
        .from("users")
        .select("id, verification_expires_at")
        .eq("verification_token", token)
        .maybeSingle();
      if (!user || !user.verification_expires_at || user.verification_expires_at < now) return false;
      const { error } = await sb
        .from("users")
        .update({ email_verified: true, verification_token: null, verification_expires_at: null, updated_at: now })
        .eq("id", user.id);
      return !error;
    }
    const user = getDb()
      .prepare("SELECT id, verification_expires_at FROM users WHERE verification_token = ?")
      .get(token) as { id: string; verification_expires_at: string | null } | undefined;
    if (!user || !user.verification_expires_at || user.verification_expires_at < now) return false;
    getDb()
      .prepare("UPDATE users SET email_verified = 1, verification_token = NULL, verification_expires_at = NULL, updated_at = ? WHERE id = ?")
      .run(now, user.id);
    return true;
  },

  // ---------------- CBSE EDUCATIONAL LIBRARY (TEXTBOOKS & CHAPTERS) ----------------
  async listTextbooks(filters?: { classLevel?: string; subject?: string }): Promise<Textbook[]> {
    if (isSupabaseConfigured()) {
      let query = getSupabaseAdmin().from("textbooks").select("*").order("class_level", { ascending: true });
      if (filters?.classLevel && filters.classLevel !== "All Classes") query = query.eq("class_level", filters.classLevel);
      if (filters?.subject && filters.subject !== "All Subjects") query = query.eq("subject_name", filters.subject);
      const { data } = await query;
      return (data ?? []).map((t: any) => ({ ...t, is_verified: Boolean(t.is_verified) }));
    }
    const clauses: string[] = [];
    const params: any[] = [];
    if (filters?.classLevel && filters.classLevel !== "All Classes") {
      clauses.push("class_level = ?");
      params.push(filters.classLevel);
    }
    if (filters?.subject && filters.subject !== "All Subjects") {
      clauses.push("subject_name = ?");
      params.push(filters.subject);
    }
    const sql = `SELECT * FROM textbooks ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY class_level ASC, subject_name ASC`;
    const rows = getDb().prepare(sql).all(...params) as any[];
    return rows.map((t) => ({ ...t, is_verified: Boolean(t.is_verified) }));
  },

  async createTextbook(input: Omit<Textbook, "id" | "created_at">): Promise<Textbook> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const row: Textbook = { ...input, id, created_at: now };
    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("textbooks").insert(row).select("*").single();
      if (error) throw new Error(error.message);
      return data as Textbook;
    }
    getDb()
      .prepare(
        "INSERT INTO textbooks (id, class_level, subject_name, title, publisher, academic_year, edition, source_url, license_note, is_verified, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        row.id,
        row.class_level,
        row.subject_name,
        row.title,
        row.publisher,
        row.academic_year,
        row.edition,
        row.source_url,
        row.license_note,
        row.is_verified ? 1 : 0,
        now
      );
    return row;
  },

  async listChapters(textbookId?: string, filters?: { classLevel?: string; subject?: string }): Promise<ChapterItem[]> {
    if (isSupabaseConfigured()) {
      let query = getSupabaseAdmin().from("chapters").select("*").order("chapter_number", { ascending: true });
      if (textbookId) query = query.eq("textbook_id", textbookId);
      if (filters?.classLevel && filters.classLevel !== "All Classes") query = query.eq("class_level", filters.classLevel);
      if (filters?.subject && filters.subject !== "All Subjects") query = query.eq("subject_name", filters.subject);
      const { data } = await query;
      return (data ?? []).map((c: any) => ({
        ...c,
        topics: parseJson(c.topics, []),
        exercises: parseJson(c.exercises, []),
        solutions: parseJson(c.solutions, []),
      }));
    }
    const clauses: string[] = [];
    const params: any[] = [];
    if (textbookId) {
      clauses.push("textbook_id = ?");
      params.push(textbookId);
    }
    if (filters?.classLevel && filters.classLevel !== "All Classes") {
      clauses.push("class_level = ?");
      params.push(filters.classLevel);
    }
    if (filters?.subject && filters.subject !== "All Subjects") {
      clauses.push("subject_name = ?");
      params.push(filters.subject);
    }
    const sql = `SELECT * FROM chapters ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY chapter_number ASC`;
    const rows = getDb().prepare(sql).all(...params) as any[];
    return rows.map((c) => ({
      ...c,
      topics: parseJson(c.topics, []),
      exercises: parseJson(c.exercises, []),
      solutions: parseJson(c.solutions, []),
    }));
  },

  async createChapter(input: Omit<ChapterItem, "id" | "created_at">): Promise<ChapterItem> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const row: ChapterItem = { ...input, id, created_at: now };
    if (isSupabaseConfigured()) {
      const { data, error } = await getSupabaseAdmin().from("chapters").insert(row).select("*").single();
      if (error) throw new Error(error.message);
      return data as ChapterItem;
    }
    getDb()
      .prepare(
        "INSERT INTO chapters (id, textbook_id, class_level, subject_name, chapter_number, title, topics, notes, exercises, solutions, page_range, source_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        row.id,
        row.textbook_id,
        row.class_level,
        row.subject_name,
        row.chapter_number,
        row.title,
        JSON.stringify(row.topics ?? []),
        row.notes ?? "",
        JSON.stringify(row.exercises ?? []),
        JSON.stringify(row.solutions ?? []),
        row.page_range ?? "",
        row.source_url ?? "",
        now
      );
    return row;
  },

  // ---------------- VECTOR EMBEDDINGS ----------------
  async insertEmbedding(input: {
    material_id: string | null;
    chapter_id: string | null;
    user_id: string | null;
    class_level: string;
    subject_name: string;
    chapter_label: string;
    page_number: number;
    chunk_index: number;
    chunk_text: string;
    embedding: number[];
    embedding_model: string;
  }): Promise<void> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("document_embeddings").insert({
        id,
        ...input,
        created_at: now,
      });
      return;
    }
    getDb()
      .prepare(
        "INSERT INTO document_embeddings (id, material_id, chapter_id, user_id, class_level, subject_name, chapter_label, page_number, chunk_index, chunk_text, embedding, embedding_model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        id,
        input.material_id,
        input.chapter_id,
        input.user_id,
        input.class_level || "All Classes",
        input.subject_name || "General Studies",
        input.chapter_label || "",
        input.page_number ?? 1,
        input.chunk_index ?? 0,
        input.chunk_text,
        JSON.stringify(input.embedding ?? []),
        input.embedding_model || "ngram-fallback",
        now
      );
  },

  async listEmbeddings(
    userId: string,
    filters?: { materialId?: string; subject?: string; classLevel?: string }
  ): Promise<
    Array<{
      id: string;
      material_id: string | null;
      chapter_id: string | null;
      class_level: string;
      subject_name: string;
      chapter_label: string;
      page_number: number;
      chunk_text: string;
      embedding: number[];
    }>
  > {
    if (isSupabaseConfigured()) {
      let query = getSupabaseAdmin()
        .from("document_embeddings")
        .select("id, material_id, chapter_id, class_level, subject_name, chapter_label, page_number, chunk_text, embedding")
        .or(`user_id.is.null,user_id.eq.${userId}`);
      if (filters?.materialId) query = query.eq("material_id", filters.materialId);
      if (filters?.subject && filters.subject !== "All Subjects") query = query.eq("subject_name", filters.subject);
      if (filters?.classLevel && filters.classLevel !== "All Classes") query = query.eq("class_level", filters.classLevel);
      const { data } = await query.limit(400);
      return (data ?? []).map((r: any) => ({ ...r, embedding: parseJson(r.embedding, []) }));
    }
    const clauses: string[] = ["(user_id IS NULL OR user_id = ?)"];
    const params: any[] = [userId];
    if (filters?.materialId) {
      clauses.push("material_id = ?");
      params.push(filters.materialId);
    }
    if (filters?.subject && filters.subject !== "All Subjects") {
      clauses.push("subject_name = ?");
      params.push(filters.subject);
    }
    if (filters?.classLevel && filters.classLevel !== "All Classes") {
      clauses.push("class_level = ?");
      params.push(filters.classLevel);
    }
    const rows = getDb()
      .prepare(
        `SELECT id, material_id, chapter_id, class_level, subject_name, chapter_label, page_number, chunk_text, embedding FROM document_embeddings WHERE ${clauses.join(" AND ")} LIMIT 400`
      )
      .all(...params) as any[];
    return rows.map((r) => ({ ...r, embedding: parseJson(r.embedding, []) }));
  },

  // ---------------- QUESTION BANK & ADMIN REVIEW ----------------
  async listQuestionBank(filters?: {
    classLevel?: string;
    subject?: string;
    chapter?: string;
    topic?: string;
    difficulty?: string;
    questionType?: string;
    origin?: string;
    validationStatus?: string;
    limit?: number;
  }): Promise<QuestionItem[]> {
    const limit = Math.min(Math.max(filters?.limit ?? 100, 1), 300);
    if (isSupabaseConfigured()) {
      let query = getSupabaseAdmin().from("questions").select("*").order("created_at", { ascending: false }).limit(limit);
      if (filters?.classLevel && filters.classLevel !== "All Classes") query = query.eq("class_level", filters.classLevel);
      if (filters?.subject && filters.subject !== "All Subjects") query = query.eq("subject_name", filters.subject);
      if (filters?.difficulty && filters.difficulty !== "mixed") query = query.eq("difficulty", filters.difficulty);
      if (filters?.questionType) query = query.eq("question_type", filters.questionType);
      if (filters?.origin) query = query.eq("question_origin", filters.origin);
      if (filters?.validationStatus) query = query.eq("validation_status", filters.validationStatus);
      const { data } = await query;
      return (data ?? []).map((q: any) => ({
        ...q,
        options: parseJson(q.options, []),
        correct_answer: parseJson(q.correct_answer, ""),
        rubric: parseJson(q.rubric, []),
      }));
    }
    const clauses: string[] = [];
    const params: any[] = [];
    if (filters?.classLevel && filters.classLevel !== "All Classes") {
      clauses.push("class_level = ?");
      params.push(filters.classLevel);
    }
    if (filters?.subject && filters.subject !== "All Subjects") {
      clauses.push("subject_name = ?");
      params.push(filters.subject);
    }
    if (filters?.chapter) {
      clauses.push("LOWER(chapter_name) LIKE ?");
      params.push(`%${filters.chapter.toLowerCase()}%`);
    }
    if (filters?.topic) {
      clauses.push("LOWER(topic_name) LIKE ?");
      params.push(`%${filters.topic.toLowerCase()}%`);
    }
    if (filters?.difficulty && filters.difficulty !== "mixed") {
      clauses.push("difficulty = ?");
      params.push(filters.difficulty);
    }
    if (filters?.questionType) {
      clauses.push("question_type = ?");
      params.push(filters.questionType);
    }
    if (filters?.origin) {
      clauses.push("question_origin = ?");
      params.push(filters.origin);
    }
    if (filters?.validationStatus) {
      clauses.push("validation_status = ?");
      params.push(filters.validationStatus);
    }
    const sql = `SELECT * FROM questions ${clauses.length ? "WHERE " + clauses.join(" AND ") : ""} ORDER BY created_at DESC LIMIT ?`;
    params.push(limit);
    const rows = getDb().prepare(sql).all(...params) as any[];
    return rows.map((q) => ({
      ...q,
      options: parseJson(q.options, []),
      correct_answer: parseJson(q.correct_answer, ""),
      rubric: parseJson(q.rubric, []),
    }));
  },

  async createBankQuestion(userId: string | null, q: Omit<QuestionItem, "id">): Promise<QuestionItem> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const record: QuestionItem = {
      ...q,
      id,
      class_level: q.class_level || "All Classes",
      chapter_name: q.chapter_name || "",
      source_reference: q.source_reference || "",
      question_origin: q.question_origin || ("verified_imported" as QuestionOrigin),
      validation_status: q.validation_status || "verified",
      rubric: q.rubric || [],
      model_answer: q.model_answer || q.explanation || "",
    };
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("questions").insert({ ...record, user_id: userId, created_at: now });
      return record;
    }
    getDb()
      .prepare(
        "INSERT INTO questions (id, user_id, subject_id, topic_id, sample_paper_id, quiz_id, subject_name, class_level, chapter_id, chapter_name, topic_name, question_type, difficulty, prompt, options, correct_answer, explanation, marks, source_reference, question_origin, validation_status, rubric, model_answer, created_at) VALUES (?, ?, NULL, NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        record.id,
        userId,
        record.subject_name,
        record.class_level ?? "All Classes",
        record.chapter_id ?? null,
        record.chapter_name ?? "",
        record.topic_name,
        record.question_type,
        record.difficulty,
        record.prompt,
        JSON.stringify(record.options ?? []),
        JSON.stringify(record.correct_answer),
        record.explanation ?? "",
        record.marks ?? 1,
        record.source_reference ?? "",
        record.question_origin ?? "verified_imported",
        record.validation_status ?? "verified",
        JSON.stringify(record.rubric ?? []),
        record.model_answer ?? "",
        now
      );
    return record;
  },

  async updateQuestionValidation(id: string, status: "verified" | "pending_review" | "rejected"): Promise<void> {
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("questions").update({ validation_status: status }).eq("id", id);
      return;
    }
    getDb().prepare("UPDATE questions SET validation_status = ? WHERE id = ?").run(status, id);
  },

  async deleteQuestion(id: string): Promise<void> {
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("questions").delete().eq("id", id);
      return;
    }
    getDb().prepare("DELETE FROM questions WHERE id = ?").run(id);
  },

  // ---------------- MANUAL EVALUATION REVIEW & CHAPTER PROGRESS ----------------
  async requestManualReview(userId: string, answerId: string): Promise<boolean> {
    if (isSupabaseConfigured()) {
      const { error } = await getSupabaseAdmin()
        .from("student_answers")
        .update({ needs_manual_review: true, manual_review_status: "requested" })
        .eq("id", answerId)
        .eq("user_id", userId);
      return !error;
    }
    const res = getDb()
      .prepare("UPDATE student_answers SET needs_manual_review = 1, manual_review_status = 'requested' WHERE id = ? AND user_id = ?")
      .run(answerId, userId);
    return Number(res.changes) > 0;
  },

  async listPendingManualReviews(): Promise<any[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("student_answers")
        .select("*")
        .eq("manual_review_status", "requested")
        .order("created_at", { ascending: false })
        .limit(50);
      return data ?? [];
    }
    const rows = getDb()
      .prepare(
        "SELECT sa.*, q.prompt AS question_prompt, q.model_answer, q.correct_answer FROM student_answers sa LEFT JOIN questions q ON q.id = sa.question_id WHERE sa.manual_review_status = 'requested' OR sa.needs_manual_review = 1 ORDER BY sa.created_at DESC LIMIT 50"
      )
      .all() as any[];
    return rows.map((r) => ({
      ...r,
      submitted_answer: parseJson(r.submitted_answer, ""),
      rubric_breakdown: parseJson(r.rubric_breakdown, []),
    }));
  },

  async submitManualReview(answerId: string, manualScore: number, reviewerNotes: string): Promise<boolean> {
    if (isSupabaseConfigured()) {
      const { error } = await getSupabaseAdmin()
        .from("student_answers")
        .update({
          marks_awarded: manualScore,
          manual_score: manualScore,
          reviewer_notes: reviewerNotes,
          manual_review_status: "reviewed",
          needs_manual_review: false,
        })
        .eq("id", answerId);
      return !error;
    }
    const existing = getDb().prepare("SELECT max_marks FROM student_answers WHERE id = ?").get(answerId) as { max_marks: number } | undefined;
    if (!existing) return false;
    const clamped = Math.min(existing.max_marks || 10, Math.max(0, manualScore));
    const isCorrect = clamped >= (existing.max_marks || 1) * 0.6 ? 1 : 0;
    const res = getDb()
      .prepare(
        "UPDATE student_answers SET marks_awarded = ?, is_correct = ?, manual_score = ?, reviewer_notes = ?, manual_review_status = 'reviewed', needs_manual_review = 0 WHERE id = ?"
      )
      .run(clamped, isCorrect, clamped, reviewerNotes, answerId);
    return Number(res.changes) > 0;
  },

  async upsertChapterProgress(
    userId: string,
    input: {
      chapter_id?: string | null;
      class_level: string;
      subject_name: string;
      chapter_name: string;
      completion_percent: number;
      accuracy_percent: number;
    }
  ): Promise<void> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      const { data: existing } = await sb
        .from("chapter_progress")
        .select("id")
        .eq("user_id", userId)
        .eq("subject_name", input.subject_name)
        .eq("chapter_name", input.chapter_name)
        .maybeSingle();
      if (existing) {
        await sb
          .from("chapter_progress")
          .update({
            completion_percent: input.completion_percent,
            accuracy_percent: input.accuracy_percent,
            last_studied_at: now,
          })
          .eq("id", existing.id);
      } else {
        await sb.from("chapter_progress").insert({
          id: crypto.randomUUID(),
          user_id: userId,
          ...input,
          last_studied_at: now,
        });
      }
      return;
    }
    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM chapter_progress WHERE user_id = ? AND subject_name = ? AND chapter_name = ?")
      .get(userId, input.subject_name, input.chapter_name) as { id: string } | undefined;
    if (existing) {
      db.prepare(
        "UPDATE chapter_progress SET completion_percent = ?, accuracy_percent = ?, last_studied_at = ? WHERE id = ?"
      ).run(input.completion_percent, input.accuracy_percent, now, existing.id);
    } else {
      db.prepare(
        "INSERT INTO chapter_progress (id, user_id, chapter_id, class_level, subject_name, chapter_name, completion_percent, accuracy_percent, last_studied_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(
        crypto.randomUUID(),
        userId,
        input.chapter_id ?? null,
        input.class_level,
        input.subject_name,
        input.chapter_name,
        input.completion_percent,
        input.accuracy_percent,
        now
      );
    }
  },

  async listChapterProgress(userId: string): Promise<any[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("chapter_progress")
        .select("*")
        .eq("user_id", userId)
        .order("last_studied_at", { ascending: false });
      return data ?? [];
    }
    return getDb()
      .prepare("SELECT * FROM chapter_progress WHERE user_id = ? ORDER BY last_studied_at DESC")
      .all(userId) as any[];
  },

  // ---------------- TELEMETRY, SESSIONS & ADMIN CONTROLS ----------------
  async logAiUsage(input: Omit<AIUsageLog, "id" | "created_at">): Promise<void> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    try {
      if (isSupabaseConfigured()) {
        await getSupabaseAdmin().from("ai_usage_logs").insert({ id, ...input, created_at: now });
        return;
      }
      getDb()
        .prepare(
          "INSERT INTO ai_usage_logs (id, user_id, endpoint, provider, model, status, prompt_chars, response_chars, latency_ms, error_message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
        .run(
          id,
          input.user_id,
          input.endpoint,
          input.provider,
          input.model,
          input.status,
          input.prompt_chars,
          input.response_chars,
          input.latency_ms,
          input.error_message,
          now
        );
    } catch {
      // Telemetry failures never disrupt student requests
    }
  },

  async listAiUsageLogs(limit = 100): Promise<AIUsageLog[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin()
        .from("ai_usage_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      return (data ?? []) as AIUsageLog[];
    }
    return getDb()
      .prepare("SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT ?")
      .all(limit) as unknown as AIUsageLog[];
  },

  async listAcademicSessions(): Promise<AcademicSession[]> {
    if (isSupabaseConfigured()) {
      const { data } = await getSupabaseAdmin().from("academic_sessions").select("*").order("name", { ascending: false });
      return (data ?? []).map((s: any) => ({ ...s, is_active: Boolean(s.is_active) }));
    }
    const rows = getDb().prepare("SELECT * FROM academic_sessions ORDER BY name DESC").all() as any[];
    return rows.map((s) => ({ ...s, is_active: Boolean(s.is_active) }));
  },

  async createAcademicSession(input: { name: string; start_date?: string; end_date?: string; is_active?: boolean }): Promise<AcademicSession> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    if (isSupabaseConfigured()) {
      if (input.is_active) {
        await getSupabaseAdmin().from("academic_sessions").update({ is_active: false }).neq("id", "");
      }
      const { data, error } = await getSupabaseAdmin()
        .from("academic_sessions")
        .insert({
          id,
          name: input.name,
          start_date: input.start_date ?? null,
          end_date: input.end_date ?? null,
          is_active: Boolean(input.is_active),
          created_at: now,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return data as AcademicSession;
    }
    const db = getDb();
    if (input.is_active) {
      db.prepare("UPDATE academic_sessions SET is_active = 0").run();
    }
    db.prepare(
      "INSERT INTO academic_sessions (id, name, start_date, end_date, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(id, input.name, input.start_date ?? null, input.end_date ?? null, input.is_active ? 1 : 0, now);
    return { id, name: input.name, start_date: input.start_date ?? null, end_date: input.end_date ?? null, is_active: Boolean(input.is_active), created_at: now };
  },

  async setActiveAcademicSession(id: string): Promise<void> {
    if (isSupabaseConfigured()) {
      const sb = getSupabaseAdmin();
      await sb.from("academic_sessions").update({ is_active: false }).neq("id", "");
      await sb.from("academic_sessions").update({ is_active: true }).eq("id", id);
      return;
    }
    const db = getDb();
    db.prepare("UPDATE academic_sessions SET is_active = 0").run();
    db.prepare("UPDATE academic_sessions SET is_active = 1 WHERE id = ?").run(id);
  },

  async listAllUsersAdmin(): Promise<Array<{ id: string; email: string; role: UserRole; email_verified: boolean; name: string; class_or_semester: string; created_at: string }>> {
    if (isSupabaseConfigured()) {
      const { data: users } = await getSupabaseAdmin().from("users").select("id, email, role, email_verified, created_at").order("created_at", { ascending: false });
      const { data: profiles } = await getSupabaseAdmin().from("student_profiles").select("user_id, name, class_or_semester");
      const map = new Map((profiles ?? []).map((p: any) => [p.user_id, p]));
      return (users ?? []).map((u: any) => ({
        id: u.id,
        email: u.email,
        role: (u.role === "admin" ? "admin" : "student") as UserRole,
        email_verified: Boolean(u.email_verified),
        name: map.get(u.id)?.name ?? u.email,
        class_or_semester: map.get(u.id)?.class_or_semester ?? "N/A",
        created_at: u.created_at,
      }));
    }
    const rows = getDb()
      .prepare(
        "SELECT u.id, u.email, u.role, u.email_verified, u.created_at, COALESCE(sp.name, u.email) AS name, COALESCE(sp.class_or_semester, 'N/A') AS class_or_semester FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id ORDER BY u.created_at DESC"
      )
      .all() as any[];
    return rows.map((r) => ({
      ...r,
      role: (r.role === "admin" ? "admin" : "student") as UserRole,
      email_verified: Boolean(r.email_verified),
    }));
  },

  async updateUserRoleAdmin(userId: string, role: UserRole): Promise<void> {
    if (isSupabaseConfigured()) {
      await getSupabaseAdmin().from("users").update({ role }).eq("id", userId);
      return;
    }
    getDb().prepare("UPDATE users SET role = ? WHERE id = ?").run(role, userId);
  },

  exportSqliteBackup(): { generatedAt: string; mode: string; tables: Record<string, number>; snapshot: Record<string, unknown[]> } {
    const db = getDb();
    const tableNames = [
      "users",
      "student_profiles",
      "academic_sessions",
      "textbooks",
      "chapters",
      "study_materials",
      "sample_papers",
      "questions",
      "quizzes",
      "quiz_attempts",
      "test_attempts",
      "chapter_progress",
    ];
    const counts: Record<string, number> = {};
    const snapshot: Record<string, unknown[]> = {};
    for (const t of tableNames) {
      const rows = db.prepare(`SELECT * FROM ${t}`).all();
      const sanitized =
        t === "users"
          ? rows.map((r: any) => ({ id: r.id, email: r.email, role: r.role, email_verified: r.email_verified, created_at: r.created_at }))
          : rows;
      counts[t] = sanitized.length;
      snapshot[t] = sanitized;
    }
    return { generatedAt: new Date().toISOString(), mode: isSupabaseConfigured() ? "supabase" : "sqlite", tables: counts, snapshot };
  },
};
