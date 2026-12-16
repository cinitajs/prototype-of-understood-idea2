import crypto from "node:crypto";
import { ServiceError } from "@/lib/auth/session";
import {
  assertStudentInClass,
  assertTeacherOwnsClass,
  createNotifications,
  generateJoinCode,
} from "@/lib/backend/helpers";
import { getLocalDb } from "@/lib/local-db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ClassMember, ClassRoom, Profile } from "@/types/domain";
import type { classSchema } from "@/lib/validation";
import type { z } from "zod";

export async function listClassesForUser(user: Profile): Promise<ClassRoom[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];

    if (user.role === "teacher") {
      const { data: classes } = await supabase
        .from("classes")
        .select("*")
        .eq("teacher_id", user.id)
        .order("created_at", { ascending: false });

      if (!classes) return [];
      const classIds = classes.map((c) => c.id);
      const { data: members } = classIds.length
        ? await supabase
            .from("class_members")
            .select("class_id")
            .in("class_id", classIds)
            .eq("status", "active")
        : { data: [] };
      const { data: lessons } = classIds.length
        ? await supabase.from("lessons").select("class_id").in("class_id", classIds)
        : { data: [] };

      return classes.map((c) => ({
        ...(c as ClassRoom),
        teacher_name: user.full_name,
        student_count: (members ?? []).filter((m) => m.class_id === c.id).length,
        lesson_count: (lessons ?? []).filter((l) => l.class_id === c.id).length,
      }));
    }

    const { data: memberships } = await supabase
      .from("class_members")
      .select("class_id, classes!inner(*, profiles!classes_teacher_id_fkey(full_name))")
      .eq("student_id", user.id)
      .eq("status", "active");

    if (!memberships) return [];
    const results: ClassRoom[] = [];
    for (const m of memberships) {
      const c = Array.isArray(m.classes) ? m.classes[0] : m.classes;
      if (!c || c.is_archived) continue;
      const teacherRel = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
      const { count: lessonCount } = await supabase
        .from("lessons")
        .select("*", { count: "exact", head: true })
        .eq("class_id", c.id)
        .eq("is_published", true);

      results.push({
        id: c.id,
        teacher_id: c.teacher_id,
        name: c.name,
        grade_level: c.grade_level,
        subject: c.subject,
        join_code: c.join_code,
        is_archived: c.is_archived,
        is_demo: c.is_demo,
        created_at: c.created_at,
        teacher_name: teacherRel?.full_name ?? "Teacher",
        lesson_count: lessonCount ?? 0,
      });
    }
    return results;
  }

  const db = getLocalDb();
  if (user.role === "teacher") {
    const rows = db
      .prepare(
        `SELECT c.*, p.full_name as teacher_name,
                (SELECT COUNT(*) FROM class_members cm WHERE cm.class_id = c.id AND cm.status = 'active') as student_count,
                (SELECT COUNT(*) FROM lessons l WHERE l.class_id = c.id) as lesson_count
         FROM classes c
         JOIN profiles p ON p.id = c.teacher_id
         WHERE c.teacher_id = ?
         ORDER BY c.created_at DESC`
      )
      .all(user.id) as Array<
      Omit<ClassRoom, "is_archived" | "is_demo"> & {
        is_archived: number;
        is_demo: number;
      }
    >;

    return rows.map((r) => ({
      ...r,
      is_archived: Boolean(r.is_archived),
      is_demo: Boolean(r.is_demo),
    }));
  }

  const rows = db
    .prepare(
      `SELECT c.*, p.full_name as teacher_name,
              (SELECT COUNT(*) FROM lessons l WHERE l.class_id = c.id AND l.is_published = 1) as lesson_count
       FROM class_members cm
       JOIN classes c ON c.id = cm.class_id
       JOIN profiles p ON p.id = c.teacher_id
       WHERE cm.student_id = ? AND cm.status = 'active' AND c.is_archived = 0
       ORDER BY cm.joined_at DESC`
    )
    .all(user.id) as Array<
    Omit<ClassRoom, "is_archived" | "is_demo"> & {
      is_archived: number;
      is_demo: number;
    }
  >;

  return rows.map((r) => ({
    ...r,
    is_archived: Boolean(r.is_archived),
    is_demo: Boolean(r.is_demo),
  }));
}

export async function createClassRoom(
  teacher: Profile,
  input: z.infer<typeof classSchema>
): Promise<ClassRoom> {
  if (teacher.role !== "teacher") {
    throw new ServiceError("Only teachers can create classes.", 403);
  }

  const joinCode = generateJoinCode();
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);

    const { data, error } = await supabase
      .from("classes")
      .insert({
        teacher_id: teacher.id,
        name: input.name,
        grade_level: input.grade_level,
        subject: input.subject,
        join_code: joinCode,
        is_archived: false,
        is_demo: teacher.is_demo,
        created_at: now,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new ServiceError(error?.message || "Failed to create class.", 400);
    }
    return {
      ...(data as ClassRoom),
      teacher_name: teacher.full_name,
      student_count: 0,
      lesson_count: 0,
    };
  }

  const db = getLocalDb();
  let code = joinCode;
  while (db.prepare("SELECT id FROM classes WHERE join_code = ?").get(code)) {
    code = generateJoinCode();
  }

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO classes (id, teacher_id, name, grade_level, subject, join_code, is_archived, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    teacher.id,
    input.name,
    input.grade_level,
    input.subject,
    code,
    teacher.is_demo ? 1 : 0,
    now
  );

  return {
    id,
    teacher_id: teacher.id,
    name: input.name,
    grade_level: input.grade_level,
    subject: input.subject,
    join_code: code,
    is_archived: false,
    is_demo: teacher.is_demo,
    created_at: now,
    teacher_name: teacher.full_name,
    student_count: 0,
    lesson_count: 0,
  };
}

export async function updateClassRoom(
  teacherId: string,
  classId: string,
  updates: Partial<z.infer<typeof classSchema>> & {
    is_archived?: boolean;
    regenerate_code?: boolean;
  }
): Promise<ClassRoom> {
  const owns = await assertTeacherOwnsClass(teacherId, classId);
  if (!owns) throw new ServiceError("Class not found or access denied.", 403);

  const newCode = updates.regenerate_code ? generateJoinCode() : undefined;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const payload: Record<string, unknown> = {};
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.grade_level !== undefined) payload.grade_level = updates.grade_level;
    if (updates.subject !== undefined) payload.subject = updates.subject;
    if (updates.is_archived !== undefined) payload.is_archived = updates.is_archived;
    if (newCode) payload.join_code = newCode;

    const { data, error } = await supabase
      .from("classes")
      .update(payload)
      .eq("id", classId)
      .eq("teacher_id", teacherId)
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Update failed.", 400);
    return data as ClassRoom;
  }

  const db = getLocalDb();
  const current = db.prepare("SELECT * FROM classes WHERE id = ?").get(classId) as Record<
    string,
    unknown
  >;
  db.prepare(
    `UPDATE classes
     SET name = ?, grade_level = ?, subject = ?, is_archived = ?, join_code = ?
     WHERE id = ? AND teacher_id = ?`
  ).run(
    updates.name ?? current.name,
    updates.grade_level ?? current.grade_level,
    updates.subject ?? current.subject,
    updates.is_archived !== undefined ? (updates.is_archived ? 1 : 0) : current.is_archived,
    newCode ?? current.join_code,
    classId,
    teacherId
  );

  const updated = db.prepare("SELECT * FROM classes WHERE id = ?").get(classId) as Omit<
    ClassRoom,
    "is_archived" | "is_demo"
  > & { is_archived: number; is_demo: number };
  return {
    ...updated,
    is_archived: Boolean(updated.is_archived),
    is_demo: Boolean(updated.is_demo),
  };
}

export async function deleteClassRoom(teacherId: string, classId: string) {
  const owns = await assertTeacherOwnsClass(teacherId, classId);
  if (!owns) throw new ServiceError("Class not found or access denied.", 403);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { error } = await supabase
      .from("classes")
      .delete()
      .eq("id", classId)
      .eq("teacher_id", teacherId);
    if (error) throw new ServiceError(error.message, 400);
    return;
  }

  const db = getLocalDb();
  db.prepare("DELETE FROM classes WHERE id = ? AND teacher_id = ?").run(classId, teacherId);
}

export async function joinClassByCode(
  student: Profile,
  joinCode: string
): Promise<ClassRoom> {
  if (student.role !== "student") {
    throw new ServiceError("Only students can join classes using a code.", 403);
  }

  const normalized = joinCode.trim().toUpperCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);

    const { data: classId, error } = await supabase.rpc("join_class_by_code", {
      p_join_code: normalized,
    });
    if (error || !classId) {
      throw new ServiceError(error?.message || "Invalid or archived class join code.", 404);
    }

    const { data: cls } = await supabase
      .from("classes")
      .select("*")
      .eq("id", classId)
      .single();

    if (!cls) throw new ServiceError("Class could not be loaded.", 404);

    await createNotifications([
      {
        userId: cls.teacher_id,
        title: "Student joined class",
        message: `${student.full_name} joined ${cls.name}.`,
        link: `/teacher/classes/${cls.id}`,
      },
    ]);

    return cls as ClassRoom;
  }

  const db = getLocalDb();
  const cls = db
    .prepare(
      "SELECT * FROM classes WHERE upper(trim(join_code)) = ? AND is_archived = 0"
    )
    .get(normalized) as
    | (Omit<ClassRoom, "is_archived" | "is_demo"> & {
        is_archived: number;
        is_demo: number;
      })
    | undefined;

  if (!cls) {
    throw new ServiceError("Invalid or archived class join code.", 404);
  }

  const now = new Date().toISOString();
  const existing = db
    .prepare("SELECT id, status FROM class_members WHERE class_id = ? AND student_id = ?")
    .get(cls.id, student.id) as { id: string; status: string } | undefined;

  if (existing) {
    if (existing.status === "active") {
      return {
        ...cls,
        is_archived: Boolean(cls.is_archived),
        is_demo: Boolean(cls.is_demo),
      };
    }
    db.prepare(
      "UPDATE class_members SET status = 'active', joined_at = ? WHERE id = ?"
    ).run(now, existing.id);
  } else {
    db.prepare(
      `INSERT INTO class_members (id, class_id, student_id, joined_at, status)
       VALUES (?, ?, ?, ?, 'active')`
    ).run(crypto.randomUUID(), cls.id, student.id, now);
  }

  await createNotifications([
    {
      userId: cls.teacher_id,
      title: "Student joined class",
      message: `${student.full_name} joined ${cls.name}.`,
      link: `/teacher/classes/${cls.id}`,
    },
  ]);

  return {
    ...cls,
    is_archived: Boolean(cls.is_archived),
    is_demo: Boolean(cls.is_demo),
  };
}

export async function leaveClass(studentId: string, classId: string) {
  const inClass = await assertStudentInClass(studentId, classId);
  if (!inClass) throw new ServiceError("You are not enrolled in this class.", 404);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { error } = await supabase
      .from("class_members")
      .update({ status: "left" })
      .eq("class_id", classId)
      .eq("student_id", studentId);
    if (error) throw new ServiceError(error.message, 400);
    return;
  }

  const db = getLocalDb();
  db.prepare(
    "UPDATE class_members SET status = 'left' WHERE class_id = ? AND student_id = ?"
  ).run(classId, studentId);
}

export async function removeStudentFromClass(
  teacherId: string,
  classId: string,
  studentId: string
) {
  const owns = await assertTeacherOwnsClass(teacherId, classId);
  if (!owns) throw new ServiceError("Class not found or access denied.", 403);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { error } = await supabase
      .from("class_members")
      .update({ status: "removed" })
      .eq("class_id", classId)
      .eq("student_id", studentId);
    if (error) throw new ServiceError(error.message, 400);
    return;
  }

  const db = getLocalDb();
  db.prepare(
    "UPDATE class_members SET status = 'removed' WHERE class_id = ? AND student_id = ?"
  ).run(classId, studentId);
}

export async function getClassDetailForUser(
  user: Profile,
  classId: string
): Promise<{
  classroom: ClassRoom;
  members: ClassMember[];
}> {
  if (user.role === "teacher") {
    const owns = await assertTeacherOwnsClass(user.id, classId);
    if (!owns) throw new ServiceError("Class not found or access denied.", 403);
  } else {
    const inClass = await assertStudentInClass(user.id, classId);
    if (!inClass) throw new ServiceError("You are not enrolled in this class.", 403);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);

    const { data: cls } = await supabase
      .from("classes")
      .select("*, profiles!classes_teacher_id_fkey(full_name)")
      .eq("id", classId)
      .single();
    if (!cls) throw new ServiceError("Class not found.", 404);

    let members: ClassMember[] = [];
    if (user.role === "teacher") {
      const { data: rows } = await supabase
        .from("class_members")
        .select("*, profiles!class_members_student_id_fkey(*)")
        .eq("class_id", classId)
        .eq("status", "active");
      members = (rows ?? []).map((r) => ({
        id: r.id,
        class_id: r.class_id,
        student_id: r.student_id,
        joined_at: r.joined_at,
        status: r.status,
        student: Array.isArray(r.profiles) ? r.profiles[0] : r.profiles,
      }));
    }

    const teacherRel = Array.isArray(cls.profiles) ? cls.profiles[0] : cls.profiles;
    return {
      classroom: {
        ...(cls as ClassRoom),
        teacher_name: teacherRel?.full_name ?? "Teacher",
      },
      members,
    };
  }

  const db = getLocalDb();
  const cls = db
    .prepare(
      `SELECT c.*, p.full_name as teacher_name
       FROM classes c
       JOIN profiles p ON p.id = c.teacher_id
       WHERE c.id = ?`
    )
    .get(classId) as
    | (Omit<ClassRoom, "is_archived" | "is_demo"> & {
        is_archived: number;
        is_demo: number;
      })
    | undefined;
  if (!cls) throw new ServiceError("Class not found.", 404);

  let members: ClassMember[] = [];
  if (user.role === "teacher") {
    const rows = db
      .prepare(
        `SELECT cm.id, cm.class_id, cm.student_id, cm.joined_at, cm.status,
                p.full_name, p.email, p.role, p.student_identifier, p.is_demo, p.created_at
         FROM class_members cm
         JOIN profiles p ON p.id = cm.student_id
         WHERE cm.class_id = ? AND cm.status = 'active'
         ORDER BY p.full_name ASC`
      )
      .all(classId) as Array<{
      id: string;
      class_id: string;
      student_id: string;
      joined_at: string;
      status: "active" | "removed" | "left";
      full_name: string;
      email: string;
      role: "student" | "teacher";
      student_identifier: string | null;
      is_demo: number;
      created_at: string;
    }>;

    members = rows.map((r) => ({
      id: r.id,
      class_id: r.class_id,
      student_id: r.student_id,
      joined_at: r.joined_at,
      status: r.status,
      student: {
        id: r.student_id,
        full_name: r.full_name,
        email: r.email,
        role: r.role,
        student_identifier: r.student_identifier,
        is_demo: Boolean(r.is_demo),
        created_at: r.created_at,
      },
    }));
  }

  return {
    classroom: {
      ...cls,
      is_archived: Boolean(cls.is_archived),
      is_demo: Boolean(cls.is_demo),
    },
    members,
  };
}
