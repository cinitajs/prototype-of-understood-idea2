import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_PATH = path.join(DATA_DIR, "understood.db");
export const LOCAL_UPLOADS_DIR = path.join(DATA_DIR, "uploads");

let dbInstance: DatabaseSync | null = null;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, originalHash] = stored.split(":");
  if (!salt || !originalHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHash, "hex");
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

export function getLocalDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });

  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");

  initializeSchema(db);
  seedDemoDataIfEmpty(db);

  dbInstance = db;
  return db;
}

function initializeSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK (role IN ('student', 'teacher')),
      student_identifier TEXT,
      subject TEXT,
      avatar_url TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_auth_credentials (
      user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_password_resets (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      grade_level TEXT NOT NULL,
      subject TEXT NOT NULL,
      join_code TEXT NOT NULL UNIQUE,
      is_archived INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS class_members (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'removed', 'left')),
      UNIQUE (class_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      attachments TEXT NOT NULL DEFAULT '[]',
      is_published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quizzes (
      id TEXT PRIMARY KEY,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      allow_retry INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
      question_text TEXT NOT NULL,
      question_type TEXT NOT NULL DEFAULT 'multiple_choice',
      options TEXT NOT NULL,
      correct_answer TEXT NOT NULL,
      explanation TEXT NOT NULL DEFAULT '',
      concept_tag TEXT NOT NULL DEFAULT '',
      points INTEGER NOT NULL DEFAULT 1,
      order_index INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id TEXT PRIMARY KEY,
      quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      score INTEGER NOT NULL,
      total_points INTEGER NOT NULL,
      percentage REAL NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quiz_answers (
      id TEXT PRIMARY KEY,
      attempt_id TEXT NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      answer TEXT NOT NULL,
      is_correct INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS understanding_checks (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      understanding_level TEXT NOT NULL,
      timing TEXT NOT NULL DEFAULT 'lesson_check',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS difficulty_reports (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      difficulty_type TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      teacher_response TEXT,
      responded_at TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS explanations (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      examples TEXT NOT NULL DEFAULT '',
      image_url TEXT,
      audio_url TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      moderation_notes TEXT,
      helpful_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS explanation_helpful_votes (
      id TEXT PRIMARY KEY,
      explanation_id TEXT NOT NULL REFERENCES explanations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE (explanation_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS explanation_comments (
      id TEXT PRIMARY KEY,
      explanation_id TEXT NOT NULL REFERENCES explanations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS discussion_questions (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      concept_tag TEXT NOT NULL DEFAULT '',
      is_moderated INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS discussion_answers (
      id TEXT PRIMARY KEY,
      question_id TEXT NOT NULL REFERENCES discussion_questions(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      parent_answer_id TEXT REFERENCES discussion_answers(id) ON DELETE CASCADE,
      content TEXT NOT NULL,
      is_highlighted INTEGER NOT NULL DEFAULT 0,
      is_teacher_correction INTEGER NOT NULL DEFAULT 0,
      is_moderated INTEGER NOT NULL DEFAULT 0,
      helpful_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS discussion_helpful_votes (
      id TEXT PRIMARY KEY,
      answer_id TEXT NOT NULL REFERENCES discussion_answers(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE (answer_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS lesson_feedback (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      clarity_rating TEXT NOT NULL,
      preferred_learning_method TEXT NOT NULL,
      teaching_speed TEXT NOT NULL,
      comments TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alternative_explanations (
      id TEXT PRIMARY KEY,
      teacher_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      examples TEXT NOT NULL DEFAULT '',
      practice_exercises TEXT NOT NULL DEFAULT '',
      media_url TEXT,
      media_type TEXT NOT NULL DEFAULT 'none',
      status TEXT NOT NULL DEFAULT 'published',
      view_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alternative_explanation_views (
      id TEXT PRIMARY KEY,
      alternative_explanation_id TEXT NOT NULL REFERENCES alternative_explanations(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      viewed_at TEXT NOT NULL,
      UNIQUE (alternative_explanation_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS learning_alerts (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      alert_type TEXT NOT NULL,
      title TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'medium',
      evidence TEXT NOT NULL DEFAULT '[]',
      recommendation TEXT NOT NULL,
      teacher_intervention_notes TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}

function seedDemoDataIfEmpty(db: DatabaseSync) {
  const existing = db.prepare("SELECT COUNT(*) as cnt FROM profiles").get() as { cnt: number };
  if (existing.cnt > 0) return;

  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 86400000 * 2).toISOString();
  const yesterday = new Date(Date.now() - 86400000).toISOString();

  const teacherId = "11111111-1111-4111-8111-111111111101";
  const aminaId = "22222222-2222-4222-8222-222222222201";
  const youssefId = "22222222-2222-4222-8222-222222222202";
  const saraId = "22222222-2222-4222-8222-222222222203";

  const demoPassHash = hashPassword("DemoPass123!");

  const insertProfile = db.prepare(`
    INSERT INTO profiles (id, full_name, email, role, student_identifier, subject, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
  `);
  const insertCred = db.prepare(`
    INSERT INTO local_auth_credentials (user_id, password_hash, updated_at)
    VALUES (?, ?, ?)
  `);

  insertProfile.run(teacherId, "Ms. Nadia Benali (Demo)", "demo.teacher@understood.edu", "teacher", null, "English Language", earlier);
  insertCred.run(teacherId, demoPassHash, earlier);

  insertProfile.run(aminaId, "Amina Mansouri (Demo)", "demo.amina@understood.edu", "student", "STD-701", null, earlier);
  insertCred.run(aminaId, demoPassHash, earlier);

  insertProfile.run(youssefId, "Youssef El-Khoury (Demo)", "demo.youssef@understood.edu", "student", "STD-702", null, earlier);
  insertCred.run(youssefId, demoPassHash, earlier);

  insertProfile.run(saraId, "Sara Haddad (Demo)", "demo.sara@understood.edu", "student", "STD-703", null, earlier);
  insertCred.run(saraId, demoPassHash, earlier);

  const classId = "33333333-3333-4333-8333-333333333301";
  db.prepare(`
    INSERT INTO classes (id, teacher_id, name, grade_level, subject, join_code, is_archived, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?)
  `).run(classId, teacherId, "English Foundations — 7A (Demo)", "Grade 7", "English Grammar", "ENG7A9", earlier);

  const insertMember = db.prepare(`
    INSERT INTO class_members (id, class_id, student_id, joined_at, status)
    VALUES (?, ?, ?, ?, 'active')
  `);
  insertMember.run("44444444-4444-4444-8444-444444444401", classId, aminaId, earlier);
  insertMember.run("44444444-4444-4444-8444-444444444402", classId, youssefId, earlier);
  insertMember.run("44444444-4444-4444-8444-444444444403", classId, saraId, earlier);

  const lessonId = "55555555-5555-4555-8555-555555555501";
  const lessonContent = `### When do we use the Present Simple?
We use the **Present Simple** tense to talk about:
1. **Daily routines and habits:** *I wake up at 7:00 AM every day.*
2. **General truths and facts:** *Water boils at 100 degrees Celsius.*
3. **Permanent situations:** *She lives in Amman.*

### The Key Rule: Third-Person Singular (He / She / It)
With **I, you, we, they**, use the base verb:
- *They play football after school.*
- *We study science on Mondays.*

With **he, she, it** (or a single person/thing), add **-s** or **-es** to the verb:
- *He plays football after school.*
- *She watches documentaries.* (verbs ending in -ch, -sh, -ss, -x, -o take **-es**)
- *He studies every evening.* (consonant + y -> **-ies**)

### Negatives & Questions
- Use **do not (don't)** with I / you / we / they.
- Use **does not (doesn't)** with he / she / it — and drop the **-s** from the main verb!
  - Correct: *Does she like reading?* / *She doesn't play piano.*
  - Incorrect: *She doesn't plays piano.*`;

  db.prepare(`
    INSERT INTO lessons (id, class_id, title, description, content, attachments, is_published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, '[]', 1, ?, ?)
  `).run(
    lessonId,
    classId,
    "Present Simple",
    "Mastering daily routines, general facts, third-person -s/-es endings, and do/does questions.",
    lessonContent,
    earlier,
    earlier
  );

  const quizId = "66666666-6666-4666-8666-666666666601";
  db.prepare(`
    INSERT INTO quizzes (id, lesson_id, title, description, allow_retry, is_published, created_at)
    VALUES (?, ?, ?, ?, 1, 1, ?)
  `).run(
    quizId,
    lessonId,
    "Present Simple Mastery Check",
    "Check your understanding of third-person singular rules, negatives, and daily routine sentences.",
    earlier
  );

  const q1 = "77777777-7777-4777-8777-777777777701";
  const q2 = "77777777-7777-4777-8777-777777777702";
  const q3 = "77777777-7777-4777-8777-777777777703";
  const q4 = "77777777-7777-4777-8777-777777777704";

  const insertQ = db.prepare(`
    INSERT INTO questions (id, quiz_id, question_text, question_type, options, correct_answer, explanation, concept_tag, points, order_index)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertQ.run(
    q1,
    quizId,
    "Choose the correct sentence:",
    "multiple_choice",
    JSON.stringify([
      "She go to school by bus.",
      "She goes to school by bus.",
      "She going to school by bus.",
      "She gos to school by bus.",
    ]),
    "She goes to school by bus.",
    "Verbs ending in -o take -es in the third-person singular (he/she/it).",
    "third_person_es",
    1,
    0
  );
  insertQ.run(
    q2,
    quizId,
    "Which negative sentence is grammatically correct?",
    "multiple_choice",
    JSON.stringify([
      "He doesn't likes homework.",
      "He don't like homework.",
      "He doesn't like homework.",
      "He not likes homework.",
    ]),
    "He doesn't like homework.",
    "After doesn't, the main verb returns to its base form without -s.",
    "negative_does_not",
    1,
    1
  );
  insertQ.run(
    q3,
    quizId,
    "Complete the question: '___ your brother play chess?'",
    "multiple_choice",
    JSON.stringify(["Do", "Does", "Is", "Are"]),
    "Does",
    "'Your brother' is third-person singular (he), so Present Simple questions use 'Does'.",
    "question_formation",
    1,
    2
  );
  insertQ.run(
    q4,
    quizId,
    "Complete the sentence: 'My friends and I ___ together every afternoon.'",
    "multiple_choice",
    JSON.stringify(["studies", "study", "studys", "studying"]),
    "study",
    "'My friends and I' equals 'we', which takes the base form of the verb.",
    "plural_subject",
    1,
    3
  );

  // Understanding checks
  const insertUC = db.prepare(`
    INSERT INTO understanding_checks (id, student_id, lesson_id, understanding_level, timing, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertUC.run("88888888-8888-4888-8888-888888888801", youssefId, lessonId, "complete", "before_quiz", yesterday);
  insertUC.run("88888888-8888-4888-8888-888888888802", aminaId, lessonId, "complete", "after_quiz", yesterday);
  insertUC.run("88888888-8888-4888-8888-888888888803", saraId, lessonId, "little", "before_quiz", yesterday);

  // Attempts: Youssef reported "complete" understanding yet struggled repeatedly on Present Simple application!
  const attY1 = "99999999-9999-4999-8999-999999999901";
  const attY2 = "99999999-9999-4999-8999-999999999902";
  const attA1 = "99999999-9999-4999-8999-999999999903";
  const attS1 = "99999999-9999-4999-8999-999999999904";

  const insertAtt = db.prepare(`
    INSERT INTO quiz_attempts (id, quiz_id, student_id, score, total_points, percentage, submitted_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertAtt.run(attY1, quizId, youssefId, 1, 4, 25, yesterday);
  insertAtt.run(attY2, quizId, youssefId, 2, 4, 50, now);
  insertAtt.run(attA1, quizId, aminaId, 4, 4, 100, yesterday);
  insertAtt.run(attS1, quizId, saraId, 3, 4, 75, now);

  const insertAns = db.prepare(`
    INSERT INTO quiz_answers (id, attempt_id, question_id, answer, is_correct)
    VALUES (?, ?, ?, ?, ?)
  `);
  // Youssef attempt 1 (1/4)
  insertAns.run(crypto.randomUUID(), attY1, q1, "She go to school by bus.", 0);
  insertAns.run(crypto.randomUUID(), attY1, q2, "He doesn't likes homework.", 0);
  insertAns.run(crypto.randomUUID(), attY1, q3, "Do", 0);
  insertAns.run(crypto.randomUUID(), attY1, q4, "study", 1);
  // Youssef attempt 2 (2/4)
  insertAns.run(crypto.randomUUID(), attY2, q1, "She goes to school by bus.", 1);
  insertAns.run(crypto.randomUUID(), attY2, q2, "He doesn't likes homework.", 0);
  insertAns.run(crypto.randomUUID(), attY2, q3, "Do", 0);
  insertAns.run(crypto.randomUUID(), attY2, q4, "study", 1);
  // Amina (4/4)
  insertAns.run(crypto.randomUUID(), attA1, q1, "She goes to school by bus.", 1);
  insertAns.run(crypto.randomUUID(), attA1, q2, "He doesn't like homework.", 1);
  insertAns.run(crypto.randomUUID(), attA1, q3, "Does", 1);
  insertAns.run(crypto.randomUUID(), attA1, q4, "study", 1);
  // Sara (3/4)
  insertAns.run(crypto.randomUUID(), attS1, q1, "She goes to school by bus.", 1);
  insertAns.run(crypto.randomUUID(), attS1, q2, "He doesn't likes homework.", 0);
  insertAns.run(crypto.randomUUID(), attS1, q3, "Does", 1);
  insertAns.run(crypto.randomUUID(), attS1, q4, "study", 1);

  // Difficulty Reports
  db.prepare(`
    INSERT INTO difficulty_reports (id, student_id, lesson_id, difficulty_type, description, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01",
    youssefId,
    lessonId,
    "cannot_apply_rule",
    "I understand the rule when reading it, but in questions with doesn't I keep adding -s to the verb.",
    yesterday
  );
  db.prepare(`
    INSERT INTO difficulty_reports (id, student_id, lesson_id, difficulty_type, description, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02",
    saraId,
    lessonId,
    "need_more_examples",
    "Could we see more examples with words ending in -y like study and try?",
    now
  );

  // Explain to a Friend
  db.prepare(`
    INSERT INTO explanations (id, student_id, lesson_id, title, content, examples, status, helpful_count, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'approved', 4, ?, ?)
  `).run(
    "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01",
    aminaId,
    lessonId,
    "The 'One S Only' Trick for Doesn't",
    "Whenever you write 'does' or 'doesn't', imagine the word 'does' already stole the -s from the main verb! So the main verb stays simple with no extra -s.",
    "Wrong: She doesn't likes tea.\nRight: She doesn't like tea. ('doesn't' already carries the s-sound!)",
    yesterday,
    yesterday
  );
  db.prepare(`
    INSERT INTO explanations (id, student_id, lesson_id, title, content, examples, status, helpful_count, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'pending_review', 0, ?, ?)
  `).run(
    "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02",
    saraId,
    lessonId,
    "Quick Guide to -ies Endings",
    "If a verb ends in a consonant + y (like study or fly), drop the y and add -ies for he/she/it. If it ends in a vowel + y (like play), just add -s!",
    "study -> she studies\nplay -> he plays",
    now,
    now
  );

  // Let's Collaborate Discussions
  const dq1 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  db.prepare(`
    INSERT INTO discussion_questions (id, student_id, lesson_id, title, content, concept_tag, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    dq1,
    youssefId,
    lessonId,
    "Why does 'doesn't' drop the -s on the second verb?",
    "In 'He likes football' we add -s, so why is 'He doesn't likes football' wrong?",
    "negative_does_not",
    yesterday
  );
  db.prepare(`
    INSERT INTO discussion_questions (id, student_id, lesson_id, title, content, concept_tag, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "cccccccc-cccc-4ccc-8ccc-cccccccccc02",
    youssefId,
    lessonId,
    "Do we use 'Do' or 'Does' for 'My teacher'?",
    "Is 'My teacher' treated like he/she even though it doesn't say he or she?",
    "question_formation",
    now
  );

  db.prepare(`
    INSERT INTO discussion_answers (id, question_id, student_id, content, is_highlighted, is_teacher_correction, helpful_count, created_at)
    VALUES (?, ?, ?, ?, 1, 0, 3, ?)
  `).run(
    "dddddddd-dddd-4ddd-8ddd-dddddddddd01",
    dq1,
    aminaId,
    "Because 'does' is already the conjugated helper verb for he/she/it! The main verb stays in its base form.",
    yesterday
  );

  // Lesson Feedback (My Learning Voice)
  const insertFb = db.prepare(`
    INSERT INTO lesson_feedback (id, student_id, lesson_id, clarity_rating, preferred_learning_method, teaching_speed, comments, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertFb.run(crypto.randomUUID(), aminaId, lessonId, "very_clear", "more_exercises", "no", "Loved the daily routine examples!", yesterday);
  insertFb.run(crypto.randomUUID(), youssefId, lessonId, "a_little_difficult", "additional_examples", "sometimes", "More examples of doesn't vs don't would help.", yesterday);
  insertFb.run(crypto.randomUUID(), saraId, lessonId, "clear", "images_and_videos", "no", "A visual chart of verb endings would be great.", now);

  // Alternative Explanation
  db.prepare(`
    INSERT INTO alternative_explanations (id, teacher_id, lesson_id, title, content, examples, practice_exercises, media_type, status, view_count, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'none', 'published', 2, ?)
  `).run(
    "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01",
    teacherId,
    lessonId,
    "Visual Rule Table: Present Simple Verb Endings",
    "Think of Present Simple in two groups: Group A (I, You, We, They -> base verb + do/don't) and Group B (He, She, It, single person -> verb + s/es/ies + does/doesn't).",
    "Group A: They play -> They don't play -> Do they play?\nGroup B: She plays -> She doesn't play -> Does she play?",
    "1. Maria (watch / watches) the stars at night.\n2. Omar (don't / doesn't) eat breakfast late.",
    yesterday
  );

  // Learning Alert (generated from Youssef's multi-indicator signals)
  db.prepare(`
    INSERT INTO learning_alerts (id, student_id, lesson_id, alert_type, title, severity, evidence, recommendation, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'high', ?, ?, 'active', ?, ?)
  `).run(
    "ffffffff-ffff-4fff-8fff-ffffffffff01",
    youssefId,
    lessonId,
    "comprehension_mismatch",
    "Possible difficulty detected: Present Simple",
    JSON.stringify([
      {
        ruleId: "RULE_REPEATED_INCORRECT",
        label: "Repeated incorrect answers",
        detail: "5 incorrect answers across 2 quiz attempt(s), concentrated around \"negative_does_not\".",
        count: 5,
      },
      {
        ruleId: "RULE_UNDERSTANDING_CONTRADICTION",
        label: "Self-assessment vs. quiz mismatch",
        detail: "Student reported \"I understand completely\", while average quiz score is 38%.",
        count: 1,
      },
      {
        ruleId: "RULE_DIFFICULTY_REPORTS",
        label: "Difficulty report submitted",
        detail: "1 report(s) submitted (cannot apply rule).",
        count: 1,
      },
      {
        ruleId: "RULE_REPEATED_QUESTIONS",
        label: "Multiple related questions",
        detail: "Student asked 2 discussion questions related to \"Present Simple\".",
        count: 2,
      },
    ]),
    "Provide additional step-by-step worked examples and publish an alternative explanation. Hold a brief 1-on-1 check-in to uncover hidden misconceptions before moving forward. (Recommendation based on classroom activity — not a formal diagnosis.)",
    now,
    now
  );

  // Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, link, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `);
  insertNotif.run(crypto.randomUUID(), teacherId, "New difficulty report", "Youssef El-Khoury (Demo) reported difficulty applying rules in Present Simple.", "/teacher/students", now);
  insertNotif.run(crypto.randomUUID(), teacherId, "Explanation awaiting review", "Sara Haddad (Demo) submitted 'Quick Guide to -ies Endings' for review.", "/teacher/explanations", now);
  insertNotif.run(crypto.randomUUID(), youssefId, "New alternative explanation", "Ms. Nadia Benali published 'Visual Rule Table: Present Simple Verb Endings'.", "/student/classes/" + classId, now);
}
