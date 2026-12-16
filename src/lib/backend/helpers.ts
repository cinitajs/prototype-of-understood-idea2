import crypto from "node:crypto";
import { getLocalDb } from "@/lib/local-db/sqlite";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export function generateJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export async function createNotifications(
  items: Array<{
    userId: string;
    title: string;
    message: string;
    link?: string;
  }>
) {
  if (items.length === 0) return;
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    const client = admin ?? (await createSupabaseServerClient());
    if (!client) return;
    await client.from("notifications").insert(
      items.map((n) => ({
        user_id: n.userId,
        title: n.title,
        message: n.message,
        link: n.link ?? null,
        is_read: false,
        created_at: now,
      }))
    );
    return;
  }

  const db = getLocalDb();
  const stmt = db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, link, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `);
  for (const n of items) {
    stmt.run(crypto.randomUUID(), n.userId, n.title, n.message, n.link ?? null, now);
  }
}

export async function assertTeacherOwnsClass(
  teacherId: string,
  classId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return false;
    const { data } = await supabase
      .from("classes")
      .select("id")
      .eq("id", classId)
      .eq("teacher_id", teacherId)
      .single();
    return Boolean(data);
  }

  const db = getLocalDb();
  const row = db
    .prepare("SELECT id FROM classes WHERE id = ? AND teacher_id = ?")
    .get(classId, teacherId);
  return Boolean(row);
}

export async function assertStudentInClass(
  studentId: string,
  classId: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return false;
    const { data } = await supabase
      .from("class_members")
      .select("id")
      .eq("class_id", classId)
      .eq("student_id", studentId)
      .eq("status", "active")
      .single();
    return Boolean(data);
  }

  const db = getLocalDb();
  const row = db
    .prepare(
      "SELECT id FROM class_members WHERE class_id = ? AND student_id = ? AND status = 'active'"
    )
    .get(classId, studentId);
  return Boolean(row);
}

export async function getLessonAccessContext(
  userId: string,
  role: "student" | "teacher",
  lessonId: string
): Promise<{
  lessonId: string;
  classId: string;
  className: string;
  teacherId: string;
  lessonTitle: string;
  isPublished: boolean;
} | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const { data: lesson } = await supabase
      .from("lessons")
      .select("id, class_id, title, is_published, classes!inner(id, name, teacher_id)")
      .eq("id", lessonId)
      .single();
    if (!lesson) return null;
    const cls = Array.isArray(lesson.classes) ? lesson.classes[0] : lesson.classes;
    if (!cls) return null;
    if (role === "teacher") {
      if (cls.teacher_id !== userId) return null;
    } else {
      if (!lesson.is_published) return null;
      const inClass = await assertStudentInClass(userId, lesson.class_id);
      if (!inClass) return null;
    }
    return {
      lessonId: lesson.id,
      classId: lesson.class_id,
      className: cls.name,
      teacherId: cls.teacher_id,
      lessonTitle: lesson.title,
      isPublished: lesson.is_published,
    };
  }

  const db = getLocalDb();
  const row = db
    .prepare(
      `SELECT l.id as lessonId, l.class_id as classId, c.name as className, c.teacher_id as teacherId, l.title as lessonTitle, l.is_published as isPublished
       FROM lessons l
       JOIN classes c ON c.id = l.class_id
       WHERE l.id = ?`
    )
    .get(lessonId) as
    | {
        lessonId: string;
        classId: string;
        className: string;
        teacherId: string;
        lessonTitle: string;
        isPublished: number;
      }
    | undefined;

  if (!row) return null;
  if (role === "teacher") {
    if (row.teacherId !== userId) return null;
  } else {
    if (!row.isPublished) return null;
    const inClass = await assertStudentInClass(userId, row.classId);
    if (!inClass) return null;
  }
  return { ...row, isPublished: Boolean(row.isPublished) };
}
