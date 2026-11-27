-- ==============================================================================
-- StudyMate AI - Supabase PostgreSQL Schema & Row Level Security (RLS)
-- ==============================================================================
-- Run this SQL in your Supabase SQL Editor to provision all 18 core tables,
-- relational foreign keys, indexes, and strict per-student RLS policies.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verification_token TEXT,
  verification_expires_at TIMESTAMPTZ,
  auth_provider TEXT NOT NULL DEFAULT 'credentials',
  reset_token TEXT,
  reset_token_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1b. academic_sessions
CREATE TABLE IF NOT EXISTS academic_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1c. textbooks & chapters (CBSE Educational Library Hierarchy)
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

-- 2. student_profiles
CREATE TABLE IF NOT EXISTS student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  education_level TEXT NOT NULL DEFAULT 'Undergraduate',
  class_or_semester TEXT NOT NULL DEFAULT 'Semester 3',
  subjects JSONB NOT NULL DEFAULT '["Mathematics","Physics","Computer Science"]'::jsonb,
  exam_goals TEXT NOT NULL DEFAULT 'Master core concepts and score 90%+ in finals',
  daily_goal_minutes INTEGER NOT NULL DEFAULT 120,
  preferred_teaching_mode TEXT NOT NULL DEFAULT 'detailed',
  theme_preference TEXT NOT NULL DEFAULT 'system',
  study_streak INTEGER NOT NULL DEFAULT 0,
  last_study_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. subjects
CREATE TABLE IF NOT EXISTS subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'STEM',
  color TEXT NOT NULL DEFAULT '#4F46E5',
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. topics
CREATE TABLE IF NOT EXISTS topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'medium',
  mastery_percent INTEGER NOT NULL DEFAULT 0,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. chat_sessions
CREATE TABLE IF NOT EXISTS chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  subject_name TEXT NOT NULL DEFAULT 'General Studies',
  teaching_mode TEXT NOT NULL DEFAULT 'detailed',
  material_id UUID,
  title TEXT NOT NULL DEFAULT 'New Study Session',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. chat_messages
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  teaching_mode TEXT,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  check_question TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. study_materials
CREATE TABLE IF NOT EXISTS study_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  textbook_id UUID REFERENCES textbooks(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES chapters(id) ON DELETE SET NULL,
  subject_name TEXT NOT NULL DEFAULT 'General Studies',
  class_level TEXT NOT NULL DEFAULT 'All Classes',
  academic_year TEXT NOT NULL DEFAULT '2025-26',
  page_count INTEGER NOT NULL DEFAULT 1,
  source_url TEXT NOT NULL DEFAULT '',
  extraction_method TEXT NOT NULL DEFAULT 'text',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER NOT NULL DEFAULT 0,
  storage_path TEXT NOT NULL,
  extracted_text TEXT NOT NULL DEFAULT '',
  chunks JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT NOT NULL DEFAULT '',
  short_notes TEXT NOT NULL DEFAULT '',
  long_notes TEXT NOT NULL DEFAULT '',
  formula_sheet TEXT NOT NULL DEFAULT '',
  key_definitions TEXT NOT NULL DEFAULT '',
  important_concepts TEXT NOT NULL DEFAULT '',
  important_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7b. document_embeddings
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
  embedding_model TEXT NOT NULL DEFAULT 'local-ngram-96',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. sample_papers
CREATE TABLE IF NOT EXISTS sample_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  subject_name TEXT NOT NULL,
  class_level TEXT NOT NULL DEFAULT 'All Classes',
  academic_year TEXT NOT NULL DEFAULT '2025-26',
  chapter_name TEXT NOT NULL DEFAULT 'Complete Syllabus',
  topic_name TEXT NOT NULL DEFAULT 'Mixed Topics',
  title TEXT NOT NULL,
  paper_type TEXT NOT NULL DEFAULT 'custom',
  difficulty TEXT NOT NULL DEFAULT 'medium',
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  total_marks INTEGER NOT NULL DEFAULT 50,
  formats JSONB NOT NULL DEFAULT '["mcq","short_answer","numerical"]'::jsonb,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. questions
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  topic_id UUID REFERENCES topics(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES chapters(id) ON DELETE SET NULL,
  sample_paper_id UUID REFERENCES sample_papers(id) ON DELETE CASCADE,
  quiz_id UUID,
  class_level TEXT NOT NULL DEFAULT 'All Classes',
  subject_name TEXT NOT NULL,
  chapter_name TEXT NOT NULL DEFAULT '',
  topic_name TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'msq', 'short_answer', 'long_answer', 'numerical', 'competency', 'case_study', 'assertion_reason')),
  difficulty TEXT NOT NULL DEFAULT 'medium',
  prompt TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer JSONB NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  marks INTEGER NOT NULL DEFAULT 1,
  source_reference TEXT NOT NULL DEFAULT '',
  question_origin TEXT NOT NULL DEFAULT 'verified_imported' CHECK (question_origin IN ('official', 'verified_imported', 'ai_generated')),
  validation_status TEXT NOT NULL DEFAULT 'verified' CHECK (validation_status IN ('verified', 'pending_review', 'rejected')),
  rubric JSONB NOT NULL DEFAULT '[]'::jsonb,
  model_answer TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. quizzes
CREATE TABLE IF NOT EXISTS quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  subject_name TEXT NOT NULL,
  class_level TEXT NOT NULL DEFAULT 'All Classes',
  topic_name TEXT NOT NULL DEFAULT 'General',
  title TEXT NOT NULL,
  quiz_mode TEXT NOT NULL DEFAULT 'subject',
  difficulty TEXT NOT NULL DEFAULT 'medium',
  time_limit_seconds INTEGER NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 5,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. quiz_attempts
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  subject_name TEXT NOT NULL,
  topic_name TEXT NOT NULL DEFAULT 'General',
  score NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  time_taken_seconds INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('in_progress', 'completed')),
  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. test_attempts
CREATE TABLE IF NOT EXISTS test_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sample_paper_id UUID REFERENCES sample_papers(id) ON DELETE CASCADE,
  attempt_type TEXT NOT NULL DEFAULT 'sample_paper' CHECK (attempt_type IN ('sample_paper', 'revision_test')),
  title TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  score NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(8,2) NOT NULL DEFAULT 0,
  percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  time_taken_seconds INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted')),
  analysis JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ
);

-- 13. student_answers
CREATE TABLE IF NOT EXISTS student_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  quiz_attempt_id UUID REFERENCES quiz_attempts(id) ON DELETE CASCADE,
  test_attempt_id UUID REFERENCES test_attempts(id) ON DELETE CASCADE,
  subject_name TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  submitted_answer JSONB,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  marks_awarded NUMERIC(8,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(8,2) NOT NULL DEFAULT 1,
  ai_feedback TEXT NOT NULL DEFAULT '',
  rubric_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  needs_manual_review BOOLEAN NOT NULL DEFAULT FALSE,
  manual_review_status TEXT NOT NULL DEFAULT 'none' CHECK (manual_review_status IN ('none', 'requested', 'reviewed')),
  manual_score NUMERIC(8,2),
  reviewer_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13b. chapter_progress & ai_usage_logs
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

-- 14. revision_history
CREATE TABLE IF NOT EXISTS revision_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_name TEXT NOT NULL,
  topic_name TEXT NOT NULL,
  revision_type TEXT NOT NULL DEFAULT 'daily' CHECK (revision_type IN ('daily', 'weekly', 'monthly', 'custom', 'weak_topics', 'incorrect_answers')),
  accuracy_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  questions_count INTEGER NOT NULL DEFAULT 0,
  next_review_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 day'),
  interval_days INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. flashcards
CREATE TABLE IF NOT EXISTS flashcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_name TEXT NOT NULL,
  deck_name TEXT NOT NULL DEFAULT 'General Deck',
  front TEXT NOT NULL,
  back TEXT NOT NULL,
  hint TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'need_revision' CHECK (status IN ('known', 'need_revision')),
  ease_factor NUMERIC(4,2) NOT NULL DEFAULT 2.50,
  interval_days INTEGER NOT NULL DEFAULT 1,
  repetitions INTEGER NOT NULL DEFAULT 0,
  next_review_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. study_sessions
CREATE TABLE IF NOT EXISTS study_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_name TEXT NOT NULL,
  topic_name TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  session_type TEXT NOT NULL DEFAULT 'focus' CHECK (session_type IN ('focus', 'tutor', 'quiz', 'revision', 'flashcards', 'reading')),
  notes TEXT NOT NULL DEFAULT '',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. study_goals
CREATE TABLE IF NOT EXISTS study_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject_name TEXT NOT NULL DEFAULT 'General Studies',
  target_minutes INTEGER NOT NULL DEFAULT 60,
  scheduled_date DATE NOT NULL DEFAULT CURRENT_DATE,
  start_time TEXT NOT NULL DEFAULT '09:00',
  goal_type TEXT NOT NULL DEFAULT 'daily' CHECK (goal_type IN ('daily', 'weekly', 'exam_prep', 'revision_reminder')),
  exam_date DATE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. progress_reports
CREATE TABLE IF NOT EXISTS progress_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  strengths JSONB NOT NULL DEFAULT '[]'::jsonb,
  weak_subjects JSONB NOT NULL DEFAULT '[]'::jsonb,
  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  repeated_mistakes JSONB NOT NULL DEFAULT '[]'::jsonb,
  consistency_note TEXT NOT NULL DEFAULT '',
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  metrics_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_study_materials_user ON study_materials(user_id, subject_name);
CREATE INDEX IF NOT EXISTS idx_questions_paper ON questions(sample_paper_id);
CREATE INDEX IF NOT EXISTS idx_questions_quiz ON questions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user ON quiz_attempts(user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_test_attempts_user ON test_attempts(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_answers_user ON student_answers(user_id, is_correct, topic_name);
CREATE INDEX IF NOT EXISTS idx_flashcards_user_review ON flashcards(user_id, next_review_at);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user ON study_sessions(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_goals_user ON study_goals(user_id, scheduled_date);

-- ==============================================================================
-- Row Level Security (RLS)
-- ==============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE sample_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE revision_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE progress_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE textbooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE chapter_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage_logs ENABLE ROW LEVEL SECURITY;

-- Policies (auth.uid() matches user_id for Supabase Auth; service role bypasses RLS on backend)
CREATE POLICY "users_own_record" ON users FOR ALL USING (auth.uid() = id);
CREATE POLICY "profiles_own_record" ON student_profiles FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "subjects_read_system_or_own" ON subjects FOR SELECT USING (is_system = TRUE OR auth.uid() = user_id);
CREATE POLICY "subjects_write_own" ON subjects FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "topics_read_own_or_system" ON topics FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "topics_write_own" ON topics FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "chat_sessions_own" ON chat_sessions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "chat_messages_own" ON chat_messages FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "study_materials_read" ON study_materials FOR SELECT USING (is_system = TRUE OR auth.uid() = user_id);
CREATE POLICY "study_materials_write" ON study_materials FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "sample_papers_read" ON sample_papers FOR SELECT USING (is_system = TRUE OR auth.uid() = user_id);
CREATE POLICY "sample_papers_write" ON sample_papers FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "questions_read" ON questions FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "questions_write" ON questions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "quizzes_read" ON quizzes FOR SELECT USING (is_system = TRUE OR auth.uid() = user_id);
CREATE POLICY "quizzes_write" ON quizzes FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "quiz_attempts_own" ON quiz_attempts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "test_attempts_own" ON test_attempts FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "student_answers_own" ON student_answers FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "revision_history_own" ON revision_history FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "flashcards_own" ON flashcards FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "study_sessions_own" ON study_sessions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "study_goals_own" ON study_goals FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "progress_reports_own" ON progress_reports FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "academic_sessions_read" ON academic_sessions FOR SELECT USING (TRUE);
CREATE POLICY "textbooks_read" ON textbooks FOR SELECT USING (TRUE);
CREATE POLICY "chapters_read" ON chapters FOR SELECT USING (TRUE);
CREATE POLICY "embeddings_read" ON document_embeddings FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "embeddings_write" ON document_embeddings FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "chapter_progress_own" ON chapter_progress FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "ai_usage_own_read" ON ai_usage_logs FOR SELECT USING (auth.uid() = user_id);
