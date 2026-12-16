/**
 * UNDERSTOOD — Safe Isolated Demo Seed Script for Supabase
 *
 * Usage:
 *   1. Ensure .env.local contains NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
 *   2. Ensure supabase/migrations/001..003 have been applied in your Supabase SQL Editor
 *   3. Run: node --env-file=.env.local scripts/seed-supabase.mjs
 */

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set them in .env.local first."
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureUser(email, password, metadata) {
  const { data: list } = await supabase.auth.admin.listUsers();
  const existing = list?.users?.find((u) => u.email === email);
  if (existing) return existing.id;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { ...metadata, is_demo: true },
  });
  if (error) throw error;
  return data.user.id;
}

async function main() {
  console.log("Seeding isolated demo accounts and Present Simple class...");
  const teacherId = await ensureUser("demo.teacher@understood.edu", "DemoPass123!", {
    full_name: "Ms. Nadia Benali (Demo)",
    role: "teacher",
    subject: "English Language",
  });
  const aminaId = await ensureUser("demo.amina@understood.edu", "DemoPass123!", {
    full_name: "Amina Mansouri (Demo)",
    role: "student",
    student_identifier: "STD-701",
  });
  const youssefId = await ensureUser("demo.youssef@understood.edu", "DemoPass123!", {
    full_name: "Youssef El-Khoury (Demo)",
    role: "student",
    student_identifier: "STD-702",
  });

  const { data: existingCls } = await supabase
    .from("classes")
    .select("id")
    .eq("join_code", "ENG7A9")
    .maybeSingle();

  let classId = existingCls?.id;
  if (!classId) {
    const { data: cls, error } = await supabase
      .from("classes")
      .insert({
        teacher_id: teacherId,
        name: "English Foundations — 7A (Demo)",
        grade_level: "Grade 7",
        subject: "English Grammar",
        join_code: "ENG7A9",
        is_demo: true,
      })
      .select("id")
      .single();
    if (error) throw error;
    classId = cls.id;
  }

  for (const sid of [aminaId, youssefId]) {
    await supabase
      .from("class_members")
      .upsert({ class_id: classId, student_id: sid, status: "active" }, { onConflict: "class_id,student_id" });
  }

  const { data: existingLesson } = await supabase
    .from("lessons")
    .select("id")
    .eq("class_id", classId)
    .eq("title", "Present Simple")
    .maybeSingle();

  if (!existingLesson) {
    const { data: lesson, error: lErr } = await supabase
      .from("lessons")
      .insert({
        class_id: classId,
        title: "Present Simple",
        description:
          "Mastering daily routines, general facts, third-person -s/-es endings, and do/does questions.",
        content:
          "Use Present Simple for daily routines and facts. Add -s/-es for he/she/it, and use does/doesn't + base verb for negatives and questions.",
        is_published: true,
      })
      .select("id")
      .single();
    if (lErr) throw lErr;

    const { data: quiz } = await supabase
      .from("quizzes")
      .insert({
        lesson_id: lesson.id,
        title: "Present Simple Mastery Check",
        description: "Check your understanding of third-person singular rules and do/does.",
        allow_retry: true,
        is_published: true,
      })
      .select("id")
      .single();

    if (quiz) {
      await supabase.from("questions").insert([
        {
          quiz_id: quiz.id,
          question_text: "Choose the correct sentence:",
          question_type: "multiple_choice",
          options: ["She go to school.", "She goes to school.", "She going to school."],
          correct_answer: "She goes to school.",
          explanation: "Verbs ending in -o take -es for he/she/it.",
          concept_tag: "third_person_es",
          points: 1,
          order_index: 0,
        },
        {
          quiz_id: quiz.id,
          question_text: "Which negative sentence is correct?",
          question_type: "multiple_choice",
          options: [
            "He doesn't likes homework.",
            "He doesn't like homework.",
            "He don't like homework.",
          ],
          correct_answer: "He doesn't like homework.",
          explanation: "After doesn't, keep the main verb in its base form.",
          concept_tag: "negative_does_not",
          points: 1,
          order_index: 1,
        },
      ]);
    }
  }

  console.log("Demo seed completed successfully.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
