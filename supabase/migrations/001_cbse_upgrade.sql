-- ==============================================================================
-- StudyMate AI — Migration 001: CBSE Library, Embeddings, Question Bank,
-- Advanced Evaluation, RBAC, Admin Monitoring & Academic Sessions
-- ==============================================================================
-- Safe to run multiple times on an existing Supabase PostgreSQL database.

-- 1. Users RBAC & Email Verification
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_expires_at TIMESTAMPTZ;

-- 2. Academic Sessions (e.g. 2025-26, 2026-27)
CREATE TABLE IF NOT EXISTS academic_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Textbooks (Class -> Subject -> Textbook)
CREATE TABLE IF NOT EXISTS textbooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_level TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  title TEXT NOT NULL,
  publisher TEXT NOT NULL DEFAULT 'NCERT',
  academic_year TEXT NOT NULL DEFAULT '2025-26',
  edition TEXT NOT NULL DEFAULT 'Latest Edition',
  source_url TEXT NOT NULL DEFAULT '',
  license_note TEXT NOT NULL DEFAULT 'Official NCERT / Open Educational Link',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Chapters (Textbook -> Chapter -> Topics, Notes, Exercises, Solutions)
CREATE TABLE IF NOT EXISTS chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  textbook_id UUID NOT NULL REFERENCES textbooks(id) ON DELETE CASCADE,
  class_level TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  chapter_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  exercises JSONB NOT NULL DEFAULT '[]'::jsonb,
  solutions JSONB NOT NULL DEFAULT '[]'::jsonb,
  page_range TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Document Embeddings (Vector / Semantic RAG Index)
CREATE TABLE IF NOT EXISTS document_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID REFERENCES study_materials(id) ON DELETE CASCADE,
  chapter_id UUID REFERENCES chapters(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  class_level TEXT NOT NULL DEFAULT 'All Classes',
  subject_name TEXT NOT NULL DEFAULT 'General Studies',
  chapter_label TEXT NOT NULL DEFAULT '',
  page_number INTEGER NOT NULL DEFAULT 1,
  chunk_index INTEGER NOT NULL DEFAULT 0,
  chunk_text TEXT NOT NULL,
  embedding JSONB NOT NULL DEFAULT '[]'::jsonb,
  embedding_model TEXT NOT NULL DEFAULT 'tfidf-fallback',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Extended Study Materials metadata
ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS textbook_id UUID REFERENCES textbooks(id) ON DELETE SET NULL;
ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS chapter_id UUID REFERENCES chapters(id) ON DELETE SET NULL;
ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS academic_year TEXT NOT NULL DEFAULT '2025-26';
ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS page_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS source_url TEXT NOT NULL DEFAULT '';
ALTER TABLE study_materials ADD COLUMN IF NOT EXISTS extraction_method TEXT NOT NULL DEFAULT 'text';

-- 7. Extended Sample Papers & Questions (CBSE Patterns, Origin, Rubrics, Validation)
ALTER TABLE sample_papers ADD COLUMN IF NOT EXISTS academic_year TEXT NOT NULL DEFAULT '2025-26';
ALTER TABLE sample_papers ADD COLUMN IF NOT EXISTS chapter_name TEXT NOT NULL DEFAULT 'Complete Syllabus';

ALTER TABLE questions DROP CONSTRAINT IF EXISTS questions_question_type_check;
ALTER TABLE questions ADD CONSTRAINT questions_question_type_check
  CHECK (question_type IN ('mcq', 'msq', 'short_answer', 'long_answer', 'numerical', 'competency', 'case_study', 'assertion_reason'));
ALTER TABLE questions ADD COLUMN IF NOT EXISTS class_level TEXT NOT NULL DEFAULT 'All Classes';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS chapter_id UUID REFERENCES chapters(id) ON DELETE SET NULL;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS chapter_name TEXT NOT NULL DEFAULT '';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS source_reference TEXT NOT NULL DEFAULT '';
ALTER TABLE questions ADD COLUMN IF NOT EXISTS question_origin TEXT NOT NULL DEFAULT 'verified_imported' CHECK (question_origin IN ('official', 'verified_imported', 'ai_generated'));
ALTER TABLE questions ADD COLUMN IF NOT EXISTS validation_status TEXT NOT NULL DEFAULT 'verified' CHECK (validation_status IN ('verified', 'pending_review', 'rejected'));
ALTER TABLE questions ADD COLUMN IF NOT EXISTS rubric JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE questions ADD COLUMN IF NOT EXISTS model_answer TEXT NOT NULL DEFAULT '';

-- 8. Advanced Evaluation & Manual Review on Student Answers
ALTER TABLE student_answers ADD COLUMN IF NOT EXISTS rubric_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE student_answers ADD COLUMN IF NOT EXISTS needs_manual_review BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE student_answers ADD COLUMN IF NOT EXISTS manual_review_status TEXT NOT NULL DEFAULT 'none' CHECK (manual_review_status IN ('none', 'requested', 'reviewed'));
ALTER TABLE student_answers ADD COLUMN IF NOT EXISTS manual_score NUMERIC(8,2);
ALTER TABLE student_answers ADD COLUMN IF NOT EXISTS reviewer_notes TEXT NOT NULL DEFAULT '';

-- 9. Chapter Progress Tracking
CREATE TABLE IF NOT EXISTS chapter_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chapter_id UUID REFERENCES chapters(id) ON DELETE CASCADE,
  class_level TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  chapter_name TEXT NOT NULL,
  completion_percent INTEGER NOT NULL DEFAULT 0,
  accuracy_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  last_studied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. AI Usage & Error Logs for Admin Monitoring
CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  endpoint TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'success',
  prompt_chars INTEGER NOT NULL DEFAULT 0,
  response_chars INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  error_message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes & RLS
CREATE INDEX IF NOT EXISTS idx_chapters_textbook ON chapters(textbook_id, chapter_number);
CREATE INDEX IF NOT EXISTS idx_embeddings_material ON document_embeddings(material_id);
CREATE INDEX IF NOT EXISTS idx_embeddings_subject ON document_embeddings(class_level, subject_name);
CREATE INDEX IF NOT EXISTS idx_questions_bank ON questions(class_level, subject_name, question_type, difficulty, validation_status);
CREATE INDEX IF NOT EXISTS idx_chapter_progress_user ON chapter_progress(user_id, subject_name);
CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage_logs(created_at DESC);

ALTER TABLE academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE textbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapter_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "academic_sessions_read" ON academic_sessions;
CREATE POLICY "academic_sessions_read" ON academic_sessions FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "textbooks_read" ON textbooks;
CREATE POLICY "textbooks_read" ON textbooks FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "chapters_read" ON chapters;
CREATE POLICY "chapters_read" ON chapters FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "embeddings_read" ON document_embeddings;
CREATE POLICY "embeddings_read" ON document_embeddings FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
DROP POLICY IF EXISTS "embeddings_write" ON document_embeddings;
CREATE POLICY "embeddings_write" ON document_embeddings FOR ALL USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "chapter_progress_own" ON chapter_progress;
CREATE POLICY "chapter_progress_own" ON chapter_progress FOR ALL USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "ai_usage_own_read" ON ai_usage_logs;
CREATE POLICY "ai_usage_own_read" ON ai_usage_logs FOR SELECT USING (auth.uid() = user_id);
