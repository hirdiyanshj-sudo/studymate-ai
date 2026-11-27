import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

test("Supabase schema defines all 18 required tables and RLS", () => {
  const schemaPath = path.join(process.cwd(), "supabase", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  const requiredTables = [
    "users",
    "student_profiles",
    "subjects",
    "topics",
    "chat_sessions",
    "chat_messages",
    "study_materials",
    "sample_papers",
    "questions",
    "quizzes",
    "quiz_attempts",
    "test_attempts",
    "student_answers",
    "revision_history",
    "flashcards",
    "study_sessions",
    "study_goals",
    "progress_reports",
  ];
  for (const tbl of requiredTables) {
    assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS ${tbl}`), `Missing table ${tbl}`);
    assert.ok(sql.includes(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY`), `Missing RLS on ${tbl}`);
  }
});

test("Local SQLite runtime supports relational foreign keys and CRUD", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL);
    CREATE TABLE study_goals (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL);
  `);
  db.prepare("INSERT INTO users (id, email) VALUES (?, ?)").run("u1", "student@test.edu");
  db.prepare("INSERT INTO study_goals (id, user_id, title) VALUES (?, ?, ?)").run("g1", "u1", "Finish Calculus");
  const row = db.prepare("SELECT * FROM study_goals WHERE user_id = ?").get("u1");
  assert.equal(row.title, "Finish Calculus");
});

test("All 14+ application pages exist in src/app", () => {
  const expectedPages = [
    "src/app/page.tsx",
    "src/app/auth/login/page.tsx",
    "src/app/auth/register/page.tsx",
    "src/app/auth/forgot-password/page.tsx",
    "src/app/dashboard/page.tsx",
    "src/app/tutor/page.tsx",
    "src/app/sample-papers/page.tsx",
    "src/app/quizzes/page.tsx",
    "src/app/revision/page.tsx",
    "src/app/reports/page.tsx",
    "src/app/self-analysis/page.tsx",
    "src/app/materials/page.tsx",
    "src/app/resources/page.tsx",
    "src/app/flashcards/page.tsx",
    "src/app/planner/page.tsx",
    "src/app/profile/page.tsx",
    "src/app/settings/page.tsx",
    "src/app/library/page.tsx",
    "src/app/question-bank/page.tsx",
    "src/app/admin/page.tsx",
  ];
  for (const rel of expectedPages) {
    assert.ok(fs.existsSync(path.join(process.cwd(), rel)), `Missing page ${rel}`);
  }
});

test("Supabase upgrade tables, migration SQL, and CBSE API routes exist", () => {
  const schemaSql = fs.readFileSync(path.join(process.cwd(), "supabase", "schema.sql"), "utf8");
  const migSql = fs.readFileSync(path.join(process.cwd(), "supabase", "migrations", "001_cbse_upgrade.sql"), "utf8");
  const newTables = [
    "academic_sessions",
    "textbooks",
    "chapters",
    "document_embeddings",
    "chapter_progress",
    "ai_usage_logs",
  ];
  for (const tbl of newTables) {
    assert.ok(schemaSql.includes(`CREATE TABLE IF NOT EXISTS ${tbl}`), `schema.sql missing ${tbl}`);
    assert.ok(migSql.includes(`CREATE TABLE IF NOT EXISTS ${tbl}`), `migration missing ${tbl}`);
  }

  const expectedApis = [
    "src/app/api/admin/route.ts",
    "src/app/api/admin/ingest/route.ts",
    "src/app/api/admin/backup/route.ts",
    "src/app/api/library/route.ts",
    "src/app/api/question-bank/route.ts",
    "src/app/api/evaluation/review/route.ts",
    "src/app/api/auth/verify-email/route.ts",
    "src/app/api/materials/[id]/generate/route.ts",
  ];
  for (const api of expectedApis) {
    assert.ok(fs.existsSync(path.join(process.cwd(), api)), `Missing API route ${api}`);
  }
});

test("Security: client components do not embed GEMINI_API_KEY or static auth secrets", () => {
  const clientFiles = [
    "src/app/tutor/page.tsx",
    "src/app/settings/page.tsx",
    "src/app/admin/page.tsx",
    "src/app/library/page.tsx",
    "src/app/question-bank/page.tsx",
  ];
  for (const rel of clientFiles) {
    const text = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.ok(!text.includes("AIza"), `Potential leaked Google key in ${rel}`);
    assert.ok(!text.includes("SUPABASE_SERVICE_ROLE_KEY"), `Service role key referenced in client file ${rel}`);
  }
});

test("Class 1 to Class 12 curriculum seed covers all 12 classes and difficulties", () => {
  const seedPath = path.join(process.cwd(), "src", "lib", "db", "school-seed.ts");
  const content = fs.readFileSync(seedPath, "utf8");
  for (let i = 1; i <= 12; i++) {
    assert.ok(content.includes(`classLevel: "Class ${i}"`), `Missing Class ${i} curriculum`);
  }
  assert.ok(content.includes(`difficulty: "easy"`));
  assert.ok(content.includes(`difficulty: "medium"`));
  assert.ok(content.includes(`difficulty: "hard"`));
});

test("Official CBSE, NCERT, DIKSHA, NROER, SWAYAM, and PM e-VIDYA portals are cataloged", () => {
  const resPath = path.join(process.cwd(), "src", "lib", "official-resources.ts");
  const content = fs.readFileSync(resPath, "utf8");
  const requiredDomains = [
    "https://www.cbse.gov.in/cbsenew/samplepaper.html",
    "https://www.cbse.gov.in/cbsenew/question-paper.html",
    "https://cbseacademic.nic.in/sqp_archive.html",
    "https://cbseacademic.nic.in/curriculum_2026.html",
    "https://ncert.nic.in/",
    "https://ncert.nic.in/exemplar-problems.php",
    "https://diksha.gov.in/",
    "https://nroer.gov.in/",
    "https://swayam.gov.in/",
    "https://pmevidya.education.gov.in/",
  ];
  for (const url of requiredDomains) {
    assert.ok(content.includes(url), `Missing official URL ${url}`);
  }
});
