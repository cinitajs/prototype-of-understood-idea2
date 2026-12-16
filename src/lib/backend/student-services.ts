import crypto from "node:crypto";
import { ServiceError } from "@/lib/auth/session";
import { runLearningAnalysisForStudentLesson } from "@/lib/backend/analysis-service";
import { createNotifications, getLessonAccessContext } from "@/lib/backend/helpers";
import { getLocalDb } from "@/lib/local-db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  DifficultyReport,
  DiscussionAnswer,
  DiscussionQuestion,
  ExplanationComment,
  LessonFeedback,
  PeerExplanation,
  Profile,
} from "@/types/domain";
import type {
  difficultyReportSchema,
  difficultyResponseSchema,
  discussionAnswerSchema,
  discussionQuestionSchema,
  explanationSchema,
  lessonFeedbackSchema,
  moderationSchema,
} from "@/lib/validation";
import type { z } from "zod";

// ============================================================================
// STUDENT SERVICE 1: I DON'T UNDERSTAND (Difficulty Reports)
// ============================================================================

export async function listDifficultyReports(
  user: Profile,
  filters?: { classId?: string; lessonId?: string }
): Promise<DifficultyReport[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];

    let query = supabase
      .from("difficulty_reports")
      .select(
        "*, lessons!inner(id, title, class_id, classes!inner(id, name, teacher_id)), profiles!difficulty_reports_student_id_fkey(full_name)"
      )
      .order("created_at", { ascending: false });

    if (user.role === "student") {
      query = query.eq("student_id", user.id);
    } else {
      query = query.eq("lessons.classes.teacher_id", user.id);
    }
    if (filters?.lessonId) query = query.eq("lesson_id", filters.lessonId);
    if (filters?.classId) query = query.eq("lessons.class_id", filters.classId);

    const { data } = await query;
    return (data ?? []).map((r) => {
      const lesson = Array.isArray(r.lessons) ? r.lessons[0] : r.lessons;
      const cls = lesson
        ? Array.isArray(lesson.classes)
          ? lesson.classes[0]
          : lesson.classes
        : null;
      const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      return {
        ...(r as DifficultyReport),
        student_name: user.role === "teacher" ? prof?.full_name : user.full_name,
        lesson_title: lesson?.title,
        class_name: cls?.name,
      };
    });
  }

  const db = getLocalDb();
  const params: unknown[] = [user.id];
  let whereExtra = "";
  if (filters?.lessonId) {
    whereExtra += " AND dr.lesson_id = ?";
    params.push(filters.lessonId);
  }
  if (filters?.classId) {
    whereExtra += " AND l.class_id = ?";
    params.push(filters.classId);
  }

  const sql =
    user.role === "student"
      ? `SELECT dr.*, l.title as lesson_title, c.name as class_name, p.full_name as student_name
         FROM difficulty_reports dr
         JOIN lessons l ON l.id = dr.lesson_id
         JOIN classes c ON c.id = l.class_id
         JOIN profiles p ON p.id = dr.student_id
         WHERE dr.student_id = ? ${whereExtra}
         ORDER BY dr.created_at DESC`
      : `SELECT dr.*, l.title as lesson_title, c.name as class_name, p.full_name as student_name
         FROM difficulty_reports dr
         JOIN lessons l ON l.id = dr.lesson_id
         JOIN classes c ON c.id = l.class_id
         JOIN profiles p ON p.id = dr.student_id
         WHERE c.teacher_id = ? ${whereExtra}
         ORDER BY dr.created_at DESC`;

  return db.prepare(sql).all(...params) as unknown as DifficultyReport[];
}

export async function createDifficultyReport(
  student: Profile,
  input: z.infer<typeof difficultyReportSchema>
): Promise<DifficultyReport> {
  if (student.role !== "student") throw new ServiceError("Forbidden.", 403);
  const ctx = await getLessonAccessContext(student.id, "student", input.lesson_id);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data, error } = await supabase
      .from("difficulty_reports")
      .insert({
        student_id: student.id,
        lesson_id: input.lesson_id,
        difficulty_type: input.difficulty_type,
        description: input.description,
        status: "pending",
        created_at: now,
      })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed to submit report.", 400);

    await createNotifications([
      {
        userId: ctx.teacherId,
        title: "New difficulty report",
        message: `${student.full_name} reported difficulty in "${ctx.lessonTitle}".`,
        link: "/teacher/students",
      },
    ]);
    await runLearningAnalysisForStudentLesson(student.id, input.lesson_id);
    return data as DifficultyReport;
  }

  const db = getLocalDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO difficulty_reports (id, student_id, lesson_id, difficulty_type, description, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'pending', ?)`
  ).run(id, student.id, input.lesson_id, input.difficulty_type, input.description, now);

  await createNotifications([
    {
      userId: ctx.teacherId,
      title: "New difficulty report",
      message: `${student.full_name} reported difficulty in "${ctx.lessonTitle}".`,
      link: "/teacher/students",
    },
  ]);
  await runLearningAnalysisForStudentLesson(student.id, input.lesson_id);

  return {
    id,
    student_id: student.id,
    lesson_id: input.lesson_id,
    difficulty_type: input.difficulty_type,
    description: input.description,
    status: "pending",
    created_at: now,
    lesson_title: ctx.lessonTitle,
    class_name: ctx.className,
  };
}

export async function respondToDifficultyReport(
  teacher: Profile,
  reportId: string,
  input: z.infer<typeof difficultyResponseSchema>
) {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: report } = await supabase
      .from("difficulty_reports")
      .select("id, student_id, lesson_id")
      .eq("id", reportId)
      .single();
    if (!report) throw new ServiceError("Report not found.", 404);
    const ctx = await getLessonAccessContext(teacher.id, "teacher", report.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);

    const { data, error } = await supabase
      .from("difficulty_reports")
      .update({
        status: input.status,
        teacher_response: input.teacher_response,
        responded_at: now,
      })
      .eq("id", reportId)
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Update failed.", 400);

    await createNotifications([
      {
        userId: report.student_id,
        title: "Teacher responded to your difficulty report",
        message: `${teacher.full_name} responded regarding "${ctx.lessonTitle}".`,
        link: "/student/difficulties",
      },
    ]);
    return data as DifficultyReport;
  }

  const db = getLocalDb();
  const report = db
    .prepare("SELECT * FROM difficulty_reports WHERE id = ?")
    .get(reportId) as DifficultyReport | undefined;
  if (!report) throw new ServiceError("Report not found.", 404);
  const ctx = await getLessonAccessContext(teacher.id, "teacher", report.lesson_id);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  db.prepare(
    `UPDATE difficulty_reports
     SET status = ?, teacher_response = ?, responded_at = ?
     WHERE id = ?`
  ).run(input.status, input.teacher_response, now, reportId);

  await createNotifications([
    {
      userId: report.student_id,
      title: "Teacher responded to your difficulty report",
      message: `${teacher.full_name} responded regarding "${ctx.lessonTitle}".`,
      link: "/student/difficulties",
    },
  ]);

  return db
    .prepare("SELECT * FROM difficulty_reports WHERE id = ?")
    .get(reportId) as unknown as DifficultyReport;
}

// ============================================================================
// STUDENT SERVICE 2: EXPLAIN TO A FRIEND (Peer Explanations)
// ============================================================================

export async function listExplanations(
  user: Profile,
  filters?: { lessonId?: string; status?: string }
): Promise<PeerExplanation[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];

    let query = supabase
      .from("explanations")
      .select(
        "*, lessons!inner(id, title, class_id, classes!inner(name, teacher_id)), profiles!explanations_student_id_fkey(full_name)"
      )
      .order("created_at", { ascending: false });

    if (filters?.lessonId) query = query.eq("lesson_id", filters.lessonId);
    if (filters?.status) query = query.eq("status", filters.status);

    const { data } = await query;
    const items = data ?? [];
    const expIds = items.map((e) => e.id);

    const { data: votes } = expIds.length
      ? await supabase
          .from("explanation_helpful_votes")
          .select("explanation_id")
          .eq("user_id", user.id)
          .in("explanation_id", expIds)
      : { data: [] };
    const votedSet = new Set((votes ?? []).map((v) => v.explanation_id));

    const { data: comments } = expIds.length
      ? await supabase
          .from("explanation_comments")
          .select("*, profiles!explanation_comments_user_id_fkey(full_name, role)")
          .in("explanation_id", expIds)
          .order("created_at", { ascending: true })
      : { data: [] };

    return items
      .filter((e) => {
        if (user.role === "teacher") {
          const lesson = Array.isArray(e.lessons) ? e.lessons[0] : e.lessons;
          const cls = lesson
            ? Array.isArray(lesson.classes)
              ? lesson.classes[0]
              : lesson.classes
            : null;
          return cls?.teacher_id === user.id;
        }
        return e.status === "approved" || e.student_id === user.id;
      })
      .map((e) => {
        const lesson = Array.isArray(e.lessons) ? e.lessons[0] : e.lessons;
        const cls = lesson
          ? Array.isArray(lesson.classes)
            ? lesson.classes[0]
            : lesson.classes
          : null;
        const prof = Array.isArray(e.profiles) ? e.profiles[0] : e.profiles;
        return {
          ...(e as PeerExplanation),
          author_name: prof?.full_name ?? "Student",
          lesson_title: lesson?.title,
          class_name: cls?.name,
          user_voted: votedSet.has(e.id),
          comments: (comments ?? [])
            .filter((c) => c.explanation_id === e.id)
            .map((c) => {
              const cp = Array.isArray(c.profiles) ? c.profiles[0] : c.profiles;
              return {
                id: c.id,
                explanation_id: c.explanation_id,
                user_id: c.user_id,
                content: c.content,
                created_at: c.created_at,
                author_name: cp?.full_name ?? "User",
                author_role: cp?.role,
              };
            }),
        };
      });
  }

  const db = getLocalDb();
  let sql = "";
  const params: unknown[] = [];

  if (user.role === "teacher") {
    sql = `SELECT e.*, p.full_name as author_name, l.title as lesson_title, c.name as class_name
           FROM explanations e
           JOIN profiles p ON p.id = e.student_id
           JOIN lessons l ON l.id = e.lesson_id
           JOIN classes c ON c.id = l.class_id
           WHERE c.teacher_id = ?`;
    params.push(user.id);
  } else {
    sql = `SELECT e.*, p.full_name as author_name, l.title as lesson_title, c.name as class_name
           FROM explanations e
           JOIN profiles p ON p.id = e.student_id
           JOIN lessons l ON l.id = e.lesson_id
           JOIN classes c ON c.id = l.class_id
           JOIN class_members cm ON cm.class_id = c.id
           WHERE cm.student_id = ? AND cm.status = 'active' AND l.is_published = 1
             AND (e.status = 'approved' OR e.student_id = ?)`;
    params.push(user.id, user.id);
  }

  if (filters?.lessonId) {
    sql += " AND e.lesson_id = ?";
    params.push(filters.lessonId);
  }
  if (filters?.status) {
    sql += " AND e.status = ?";
    params.push(filters.status);
  }
  sql += " ORDER BY e.created_at DESC";

  const rows = db.prepare(sql).all(...params) as unknown as PeerExplanation[];

  return rows.map((e) => {
    const voted = db
      .prepare(
        "SELECT id FROM explanation_helpful_votes WHERE explanation_id = ? AND user_id = ?"
      )
      .get(e.id, user.id);
    const comments = db
      .prepare(
        `SELECT ec.*, p.full_name as author_name, p.role as author_role
         FROM explanation_comments ec
         JOIN profiles p ON p.id = ec.user_id
         WHERE ec.explanation_id = ?
         ORDER BY ec.created_at ASC`
      )
      .all(e.id) as unknown as ExplanationComment[];
    return {
      ...e,
      user_voted: Boolean(voted),
      comments,
    };
  });
}

export async function createOrUpdateExplanation(
  student: Profile,
  input: z.infer<typeof explanationSchema>,
  existingId?: string
): Promise<PeerExplanation> {
  if (student.role !== "student") throw new ServiceError("Forbidden.", 403);
  const ctx = await getLessonAccessContext(student.id, "student", input.lesson_id);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);

    if (existingId) {
      const { data: current } = await supabase
        .from("explanations")
        .select("*")
        .eq("id", existingId)
        .eq("student_id", student.id)
        .single();
      if (!current || !["draft", "needs_revision"].includes(current.status)) {
        throw new ServiceError("Cannot edit this explanation.", 400);
      }
      const { data, error } = await supabase
        .from("explanations")
        .update({
          lesson_id: input.lesson_id,
          title: input.title,
          content: input.content,
          examples: input.examples,
          image_url: input.image_url ?? null,
          audio_url: input.audio_url ?? null,
          status: input.status,
          updated_at: now,
        })
        .eq("id", existingId)
        .select("*")
        .single();
      if (error || !data) throw new ServiceError(error?.message || "Update failed.", 400);
      return data as PeerExplanation;
    }

    const { data, error } = await supabase
      .from("explanations")
      .insert({
        student_id: student.id,
        lesson_id: input.lesson_id,
        title: input.title,
        content: input.content,
        examples: input.examples,
        image_url: input.image_url ?? null,
        audio_url: input.audio_url ?? null,
        status: input.status,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed to save.", 400);

    if (input.status === "pending_review") {
      await createNotifications([
        {
          userId: ctx.teacherId,
          title: "Explanation awaiting review",
          message: `${student.full_name} submitted "${input.title}" for review.`,
          link: "/teacher/explanations",
        },
      ]);
    }
    return data as PeerExplanation;
  }

  const db = getLocalDb();
  if (existingId) {
    const current = db
      .prepare("SELECT * FROM explanations WHERE id = ? AND student_id = ?")
      .get(existingId, student.id) as PeerExplanation | undefined;
    if (!current || !["draft", "needs_revision"].includes(current.status)) {
      throw new ServiceError("Only drafts or items needing revision can be edited.", 400);
    }
    db.prepare(
      `UPDATE explanations
       SET lesson_id = ?, title = ?, content = ?, examples = ?, image_url = ?, audio_url = ?, status = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      input.lesson_id,
      input.title,
      input.content,
      input.examples,
      input.image_url ?? null,
      input.audio_url ?? null,
      input.status,
      now,
      existingId
    );
    if (input.status === "pending_review") {
      await createNotifications([
        {
          userId: ctx.teacherId,
          title: "Explanation awaiting review",
          message: `${student.full_name} submitted "${input.title}" for review.`,
          link: "/teacher/explanations",
        },
      ]);
    }
    return db.prepare("SELECT * FROM explanations WHERE id = ?").get(existingId) as unknown as PeerExplanation;
  }

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO explanations (id, student_id, lesson_id, title, content, examples, image_url, audio_url, status, helpful_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    student.id,
    input.lesson_id,
    input.title,
    input.content,
    input.examples,
    input.image_url ?? null,
    input.audio_url ?? null,
    input.status,
    now,
    now
  );

  if (input.status === "pending_review") {
    await createNotifications([
      {
        userId: ctx.teacherId,
        title: "Explanation awaiting review",
        message: `${student.full_name} submitted "${input.title}" for review.`,
        link: "/teacher/explanations",
      },
    ]);
  }

  return db.prepare("SELECT * FROM explanations WHERE id = ?").get(id) as unknown as PeerExplanation;
}

export async function moderateExplanation(
  teacher: Profile,
  explanationId: string,
  input: z.infer<typeof moderationSchema>
) {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: exp } = await supabase
      .from("explanations")
      .select("id, student_id, lesson_id, title")
      .eq("id", explanationId)
      .single();
    if (!exp) throw new ServiceError("Explanation not found.", 404);
    const ctx = await getLessonAccessContext(teacher.id, "teacher", exp.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);

    const { data, error } = await supabase
      .from("explanations")
      .update({
        status: input.status,
        moderation_notes: input.moderation_notes || null,
        updated_at: now,
      })
      .eq("id", explanationId)
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Moderation failed.", 400);

    await createNotifications([
      {
        userId: exp.student_id,
        title: `Explanation ${input.status.replace("_", " ")}`,
        message: `Your explanation "${exp.title}" was marked as ${input.status.replace("_", " ")}.`,
        link: "/student/explain",
      },
    ]);
    return data as PeerExplanation;
  }

  const db = getLocalDb();
  const exp = db.prepare("SELECT * FROM explanations WHERE id = ?").get(explanationId) as
    | PeerExplanation
    | undefined;
  if (!exp) throw new ServiceError("Explanation not found.", 404);
  const ctx = await getLessonAccessContext(teacher.id, "teacher", exp.lesson_id);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  db.prepare(
    `UPDATE explanations
     SET status = ?, moderation_notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(input.status, input.moderation_notes || null, now, explanationId);

  await createNotifications([
    {
      userId: exp.student_id,
      title: `Explanation ${input.status.replace("_", " ")}`,
      message: `Your explanation "${exp.title}" was marked as ${input.status.replace("_", " ")}.`,
      link: "/student/explain",
    },
  ]);

  return db.prepare("SELECT * FROM explanations WHERE id = ?").get(explanationId) as unknown as PeerExplanation;
}

export async function toggleExplanationHelpful(user: Profile, explanationId: string) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: exp } = await supabase
      .from("explanations")
      .select("id, lesson_id, status, helpful_count")
      .eq("id", explanationId)
      .single();
    if (!exp || exp.status !== "approved") throw new ServiceError("Not found.", 404);
    const ctx = await getLessonAccessContext(user.id, user.role, exp.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);

    const { data: existing } = await supabase
      .from("explanation_helpful_votes")
      .select("id")
      .eq("explanation_id", explanationId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existing) {
      await supabase.from("explanation_helpful_votes").delete().eq("id", existing.id);
      const next = Math.max(0, exp.helpful_count - 1);
      await supabase.from("explanations").update({ helpful_count: next }).eq("id", explanationId);
      return { voted: false, helpful_count: next };
    }
    await supabase.from("explanation_helpful_votes").insert({
      explanation_id: explanationId,
      user_id: user.id,
    });
    const next = exp.helpful_count + 1;
    await supabase.from("explanations").update({ helpful_count: next }).eq("id", explanationId);
    return { voted: true, helpful_count: next };
  }

  const db = getLocalDb();
  const exp = db.prepare("SELECT * FROM explanations WHERE id = ?").get(explanationId) as
    | PeerExplanation
    | undefined;
  if (!exp || exp.status !== "approved") throw new ServiceError("Not found.", 404);
  const ctx = await getLessonAccessContext(user.id, user.role, exp.lesson_id);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  const existing = db
    .prepare(
      "SELECT id FROM explanation_helpful_votes WHERE explanation_id = ? AND user_id = ?"
    )
    .get(explanationId, user.id) as { id: string } | undefined;

  if (existing) {
    db.prepare("DELETE FROM explanation_helpful_votes WHERE id = ?").run(existing.id);
    const next = Math.max(0, exp.helpful_count - 1);
    db.prepare("UPDATE explanations SET helpful_count = ? WHERE id = ?").run(next, explanationId);
    return { voted: false, helpful_count: next };
  }

  db.prepare(
    `INSERT INTO explanation_helpful_votes (id, explanation_id, user_id, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(crypto.randomUUID(), explanationId, user.id, new Date().toISOString());
  const next = exp.helpful_count + 1;
  db.prepare("UPDATE explanations SET helpful_count = ? WHERE id = ?").run(next, explanationId);
  return { voted: true, helpful_count: next };
}

export async function addExplanationComment(
  user: Profile,
  explanationId: string,
  content: string
): Promise<ExplanationComment> {
  const trimmed = content.trim();
  if (!trimmed) throw new ServiceError("Comment cannot be empty.", 400);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: exp } = await supabase
      .from("explanations")
      .select("id, lesson_id, status")
      .eq("id", explanationId)
      .single();
    if (!exp || exp.status !== "approved") throw new ServiceError("Not found.", 404);
    const ctx = await getLessonAccessContext(user.id, user.role, exp.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);

    const { data, error } = await supabase
      .from("explanation_comments")
      .insert({ explanation_id: explanationId, user_id: user.id, content: trimmed })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed.", 400);
    return { ...(data as ExplanationComment), author_name: user.full_name, author_role: user.role };
  }

  const db = getLocalDb();
  const exp = db.prepare("SELECT * FROM explanations WHERE id = ?").get(explanationId) as
    | PeerExplanation
    | undefined;
  if (!exp || exp.status !== "approved") throw new ServiceError("Not found.", 404);
  const ctx = await getLessonAccessContext(user.id, user.role, exp.lesson_id);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO explanation_comments (id, explanation_id, user_id, content, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, explanationId, user.id, trimmed, now);

  return {
    id,
    explanation_id: explanationId,
    user_id: user.id,
    content: trimmed,
    created_at: now,
    author_name: user.full_name,
    author_role: user.role,
  };
}

// ============================================================================
// STUDENT SERVICE 3: LET'S COLLABORATE (Discussions)
// ============================================================================

export async function listDiscussions(
  user: Profile,
  filters?: { lessonId?: string; search?: string }
): Promise<DiscussionQuestion[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    let query = supabase
      .from("discussion_questions")
      .select(
        "*, lessons!inner(id, title, class_id, classes!inner(id, name, teacher_id)), profiles!discussion_questions_student_id_fkey(full_name)"
      )
      .order("created_at", { ascending: false });

    if (filters?.lessonId) query = query.eq("lesson_id", filters.lessonId);
    const { data: questions } = await query;

    const visibleQuestions: typeof questions = [];
    for (const q of questions ?? []) {
      const ctx = await getLessonAccessContext(user.id, user.role, q.lesson_id);
      if (!ctx) continue;
      if (q.is_moderated && user.role !== "teacher") continue;
      if (filters?.search) {
        const s = filters.search.toLowerCase();
        if (
          !q.title.toLowerCase().includes(s) &&
          !q.content.toLowerCase().includes(s)
        ) {
          continue;
        }
      }
      visibleQuestions.push(q);
    }

    const qIds = visibleQuestions.map((q) => q.id);
    const { data: answers } = qIds.length
      ? await supabase
          .from("discussion_answers")
          .select("*, profiles!discussion_answers_student_id_fkey(full_name, role)")
          .in("question_id", qIds)
          .order("created_at", { ascending: true })
      : { data: [] };

    const aIds = (answers ?? []).map((a) => a.id);
    const { data: votes } = aIds.length
      ? await supabase
          .from("discussion_helpful_votes")
          .select("answer_id")
          .eq("user_id", user.id)
          .in("answer_id", aIds)
      : { data: [] };
    const votedSet = new Set((votes ?? []).map((v) => v.answer_id));

    return visibleQuestions.map((q) => {
      const lesson = Array.isArray(q.lessons) ? q.lessons[0] : q.lessons;
      const cls = lesson
        ? Array.isArray(lesson.classes)
          ? lesson.classes[0]
          : lesson.classes
        : null;
      const prof = Array.isArray(q.profiles) ? q.profiles[0] : q.profiles;

      const qAnswers: DiscussionAnswer[] = (answers ?? [])
        .filter((a) => a.question_id === q.id && (!a.is_moderated || user.role === "teacher"))
        .map((a) => {
          const ap = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
          return {
            ...(a as DiscussionAnswer),
            author_name: ap?.full_name ?? "Member",
            author_role: ap?.role,
            user_voted: votedSet.has(a.id),
          };
        });

      return {
        ...(q as DiscussionQuestion),
        author_name: prof?.full_name ?? "Student",
        lesson_title: lesson?.title,
        class_name: cls?.name,
        answers: qAnswers,
      };
    });
  }

  const db = getLocalDb();
  const params: unknown[] = [user.id];
  let sql =
    user.role === "teacher"
      ? `SELECT dq.*, p.full_name as author_name, l.title as lesson_title, c.name as class_name
         FROM discussion_questions dq
         JOIN profiles p ON p.id = dq.student_id
         JOIN lessons l ON l.id = dq.lesson_id
         JOIN classes c ON c.id = l.class_id
         WHERE c.teacher_id = ?`
      : `SELECT dq.*, p.full_name as author_name, l.title as lesson_title, c.name as class_name
         FROM discussion_questions dq
         JOIN profiles p ON p.id = dq.student_id
         JOIN lessons l ON l.id = dq.lesson_id
         JOIN classes c ON c.id = l.class_id
         JOIN class_members cm ON cm.class_id = c.id
         WHERE cm.student_id = ? AND cm.status = 'active' AND l.is_published = 1 AND dq.is_moderated = 0`;

  if (filters?.lessonId) {
    sql += " AND dq.lesson_id = ?";
    params.push(filters.lessonId);
  }
  if (filters?.search?.trim()) {
    sql += " AND (lower(dq.title) LIKE ? OR lower(dq.content) LIKE ?)";
    const pattern = `%${filters.search.trim().toLowerCase()}%`;
    params.push(pattern, pattern);
  }
  sql += " ORDER BY dq.created_at DESC";

  const questions = db.prepare(sql).all(...params) as Array<
    Omit<DiscussionQuestion, "is_moderated"> & { is_moderated: number }
  >;

  return questions.map((q) => {
    const ansRows = db
      .prepare(
        `SELECT da.*, p.full_name as author_name, p.role as author_role
         FROM discussion_answers da
         JOIN profiles p ON p.id = da.student_id
         WHERE da.question_id = ? ${user.role === "teacher" ? "" : "AND da.is_moderated = 0"}
         ORDER BY da.is_highlighted DESC, da.created_at ASC`
      )
      .all(q.id) as Array<
      Omit<
        DiscussionAnswer,
        "is_highlighted" | "is_teacher_correction" | "is_moderated"
      > & {
        is_highlighted: number;
        is_teacher_correction: number;
        is_moderated: number;
      }
    >;

    const answers: DiscussionAnswer[] = ansRows.map((a) => {
      const voted = db
        .prepare(
          "SELECT id FROM discussion_helpful_votes WHERE answer_id = ? AND user_id = ?"
        )
        .get(a.id, user.id);
      return {
        ...a,
        is_highlighted: Boolean(a.is_highlighted),
        is_teacher_correction: Boolean(a.is_teacher_correction),
        is_moderated: Boolean(a.is_moderated),
        user_voted: Boolean(voted),
      };
    });

    return {
      ...q,
      is_moderated: Boolean(q.is_moderated),
      answers,
    };
  });
}

export async function createDiscussionQuestion(
  user: Profile,
  input: z.infer<typeof discussionQuestionSchema>
): Promise<DiscussionQuestion> {
  const ctx = await getLessonAccessContext(user.id, user.role, input.lesson_id);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data, error } = await supabase
      .from("discussion_questions")
      .insert({
        student_id: user.id,
        lesson_id: input.lesson_id,
        title: input.title,
        content: input.content,
        concept_tag: input.concept_tag,
        created_at: now,
      })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed.", 400);

    if (user.role === "student") {
      await createNotifications([
        {
          userId: ctx.teacherId,
          title: "New class question",
          message: `${user.full_name} asked "${input.title}" in ${ctx.lessonTitle}.`,
          link: "/teacher/discussions",
        },
      ]);
      await runLearningAnalysisForStudentLesson(user.id, input.lesson_id);
    }
    return data as DiscussionQuestion;
  }

  const db = getLocalDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO discussion_questions (id, student_id, lesson_id, title, content, concept_tag, is_moderated, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(id, user.id, input.lesson_id, input.title, input.content, input.concept_tag, now);

  if (user.role === "student") {
    await createNotifications([
      {
        userId: ctx.teacherId,
        title: "New class question",
        message: `${user.full_name} asked "${input.title}" in ${ctx.lessonTitle}.`,
        link: "/teacher/discussions",
      },
    ]);
    await runLearningAnalysisForStudentLesson(user.id, input.lesson_id);
  }

  return {
    id,
    student_id: user.id,
    lesson_id: input.lesson_id,
    title: input.title,
    content: input.content,
    concept_tag: input.concept_tag,
    is_moderated: false,
    created_at: now,
    author_name: user.full_name,
    lesson_title: ctx.lessonTitle,
    class_name: ctx.className,
    answers: [],
  };
}

export async function createDiscussionAnswer(
  user: Profile,
  input: z.infer<typeof discussionAnswerSchema>
): Promise<DiscussionAnswer> {
  const now = new Date().toISOString();
  const isTeacherCorrection =
    user.role === "teacher" && Boolean(input.is_teacher_correction);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: q } = await supabase
      .from("discussion_questions")
      .select("id, student_id, lesson_id, title")
      .eq("id", input.question_id)
      .single();
    if (!q) throw new ServiceError("Question not found.", 404);
    const ctx = await getLessonAccessContext(user.id, user.role, q.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);

    const { data, error } = await supabase
      .from("discussion_answers")
      .insert({
        question_id: input.question_id,
        student_id: user.id,
        parent_answer_id: input.parent_answer_id ?? null,
        content: input.content,
        is_teacher_correction: isTeacherCorrection,
        created_at: now,
      })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed.", 400);

    if (q.student_id !== user.id) {
      await createNotifications([
        {
          userId: q.student_id,
          title: "Your question received an answer",
          message: `${user.full_name} replied to "${q.title}".`,
          link: "/student/collaborate",
        },
      ]);
    }
    return { ...(data as DiscussionAnswer), author_name: user.full_name, author_role: user.role };
  }

  const db = getLocalDb();
  const q = db
    .prepare("SELECT * FROM discussion_questions WHERE id = ?")
    .get(input.question_id) as DiscussionQuestion | undefined;
  if (!q) throw new ServiceError("Question not found.", 404);
  const ctx = await getLessonAccessContext(user.id, user.role, q.lesson_id);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO discussion_answers (id, question_id, student_id, parent_answer_id, content, is_highlighted, is_teacher_correction, is_moderated, helpful_count, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, 0, 0, ?)`
  ).run(
    id,
    input.question_id,
    user.id,
    input.parent_answer_id ?? null,
    input.content,
    isTeacherCorrection ? 1 : 0,
    now
  );

  if (q.student_id !== user.id) {
    await createNotifications([
      {
        userId: q.student_id,
        title: "Your question received an answer",
        message: `${user.full_name} replied to "${q.title}".`,
        link: "/student/collaborate",
      },
    ]);
  }

  return {
    id,
    question_id: input.question_id,
    student_id: user.id,
    parent_answer_id: input.parent_answer_id ?? null,
    content: input.content,
    is_highlighted: false,
    is_teacher_correction: isTeacherCorrection,
    is_moderated: false,
    helpful_count: 0,
    created_at: now,
    author_name: user.full_name,
    author_role: user.role,
  };
}

export async function toggleDiscussionAnswerHelpful(user: Profile, answerId: string) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: ans } = await supabase
      .from("discussion_answers")
      .select("id, helpful_count, discussion_questions!inner(lesson_id)")
      .eq("id", answerId)
      .single();
    if (!ans) throw new ServiceError("Answer not found.", 404);
    const dq = Array.isArray(ans.discussion_questions)
      ? ans.discussion_questions[0]
      : ans.discussion_questions;
    const ctx = await getLessonAccessContext(user.id, user.role, dq.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);

    const { data: existing } = await supabase
      .from("discussion_helpful_votes")
      .select("id")
      .eq("answer_id", answerId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existing) {
      await supabase.from("discussion_helpful_votes").delete().eq("id", existing.id);
      const next = Math.max(0, ans.helpful_count - 1);
      await supabase.from("discussion_answers").update({ helpful_count: next }).eq("id", answerId);
      return { voted: false, helpful_count: next };
    }
    await supabase
      .from("discussion_helpful_votes")
      .insert({ answer_id: answerId, user_id: user.id });
    const next = ans.helpful_count + 1;
    await supabase.from("discussion_answers").update({ helpful_count: next }).eq("id", answerId);
    return { voted: true, helpful_count: next };
  }

  const db = getLocalDb();
  const row = db
    .prepare(
      `SELECT da.id, da.helpful_count, dq.lesson_id
       FROM discussion_answers da
       JOIN discussion_questions dq ON dq.id = da.question_id
       WHERE da.id = ?`
    )
    .get(answerId) as { id: string; helpful_count: number; lesson_id: string } | undefined;
  if (!row) throw new ServiceError("Answer not found.", 404);
  const ctx = await getLessonAccessContext(user.id, user.role, row.lesson_id);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  const existing = db
    .prepare(
      "SELECT id FROM discussion_helpful_votes WHERE answer_id = ? AND user_id = ?"
    )
    .get(answerId, user.id) as { id: string } | undefined;

  if (existing) {
    db.prepare("DELETE FROM discussion_helpful_votes WHERE id = ?").run(existing.id);
    const next = Math.max(0, row.helpful_count - 1);
    db.prepare("UPDATE discussion_answers SET helpful_count = ? WHERE id = ?").run(next, answerId);
    return { voted: false, helpful_count: next };
  }

  db.prepare(
    `INSERT INTO discussion_helpful_votes (id, answer_id, user_id, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(crypto.randomUUID(), answerId, user.id, new Date().toISOString());
  const next = row.helpful_count + 1;
  db.prepare("UPDATE discussion_answers SET helpful_count = ? WHERE id = ?").run(next, answerId);
  return { voted: true, helpful_count: next };
}

export async function moderateDiscussionItem(
  teacher: Profile,
  params: {
    targetType: "question" | "answer";
    targetId: string;
    isHighlighted?: boolean;
    isModerated?: boolean;
  }
) {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    if (params.targetType === "question") {
      const { data: q } = await supabase
        .from("discussion_questions")
        .select("lesson_id")
        .eq("id", params.targetId)
        .single();
      if (!q) throw new ServiceError("Not found.", 404);
      const ctx = await getLessonAccessContext(teacher.id, "teacher", q.lesson_id);
      if (!ctx) throw new ServiceError("Access denied.", 403);
      await supabase
        .from("discussion_questions")
        .update({ is_moderated: Boolean(params.isModerated) })
        .eq("id", params.targetId);
    } else {
      const { data: a } = await supabase
        .from("discussion_answers")
        .select("discussion_questions!inner(lesson_id)")
        .eq("id", params.targetId)
        .single();
      if (!a) throw new ServiceError("Not found.", 404);
      const dq = Array.isArray(a.discussion_questions)
        ? a.discussion_questions[0]
        : a.discussion_questions;
      const ctx = await getLessonAccessContext(teacher.id, "teacher", dq.lesson_id);
      if (!ctx) throw new ServiceError("Access denied.", 403);
      const patch: Record<string, boolean> = {};
      if (params.isHighlighted !== undefined) patch.is_highlighted = params.isHighlighted;
      if (params.isModerated !== undefined) patch.is_moderated = params.isModerated;
      await supabase.from("discussion_answers").update(patch).eq("id", params.targetId);
    }
    return;
  }

  const db = getLocalDb();
  if (params.targetType === "question") {
    const q = db
      .prepare("SELECT lesson_id FROM discussion_questions WHERE id = ?")
      .get(params.targetId) as { lesson_id: string } | undefined;
    if (!q) throw new ServiceError("Not found.", 404);
    const ctx = await getLessonAccessContext(teacher.id, "teacher", q.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);
    db.prepare("UPDATE discussion_questions SET is_moderated = ? WHERE id = ?").run(
      params.isModerated ? 1 : 0,
      params.targetId
    );
  } else {
    const a = db
      .prepare(
        `SELECT dq.lesson_id, da.is_highlighted, da.is_moderated
         FROM discussion_answers da
         JOIN discussion_questions dq ON dq.id = da.question_id
         WHERE da.id = ?`
      )
      .get(params.targetId) as
      | { lesson_id: string; is_highlighted: number; is_moderated: number }
      | undefined;
    if (!a) throw new ServiceError("Not found.", 404);
    const ctx = await getLessonAccessContext(teacher.id, "teacher", a.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);
    db.prepare(
      "UPDATE discussion_answers SET is_highlighted = ?, is_moderated = ? WHERE id = ?"
    ).run(
      params.isHighlighted !== undefined ? (params.isHighlighted ? 1 : 0) : a.is_highlighted,
      params.isModerated !== undefined ? (params.isModerated ? 1 : 0) : a.is_moderated,
      params.targetId
    );
  }
}

// ============================================================================
// STUDENT SERVICE 4: MY LEARNING VOICE (Private Lesson Feedback)
// ============================================================================

export async function listOwnLessonFeedback(student: Profile): Promise<LessonFeedback[]> {
  if (student.role !== "student") throw new ServiceError("Forbidden.", 403);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from("lesson_feedback")
      .select("*, lessons!inner(title)")
      .eq("student_id", student.id)
      .order("created_at", { ascending: false });
    return (data ?? []).map((f) => {
      const l = Array.isArray(f.lessons) ? f.lessons[0] : f.lessons;
      return { ...(f as LessonFeedback), lesson_title: l?.title };
    });
  }

  const db = getLocalDb();
  return db
    .prepare(
      `SELECT lf.*, l.title as lesson_title
       FROM lesson_feedback lf
       JOIN lessons l ON l.id = lf.lesson_id
       WHERE lf.student_id = ?
       ORDER BY lf.created_at DESC`
    )
    .all(student.id) as unknown as LessonFeedback[];
}

export async function submitLessonFeedback(
  student: Profile,
  input: z.infer<typeof lessonFeedbackSchema>
): Promise<LessonFeedback> {
  if (student.role !== "student") throw new ServiceError("Forbidden.", 403);
  const ctx = await getLessonAccessContext(student.id, "student", input.lesson_id);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data, error } = await supabase
      .from("lesson_feedback")
      .insert({
        student_id: student.id,
        lesson_id: input.lesson_id,
        clarity_rating: input.clarity_rating,
        preferred_learning_method: input.preferred_learning_method,
        teaching_speed: input.teaching_speed,
        comments: input.comments,
        created_at: now,
      })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed.", 400);
    await runLearningAnalysisForStudentLesson(student.id, input.lesson_id);
    return { ...(data as LessonFeedback), lesson_title: ctx.lessonTitle };
  }

  const db = getLocalDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO lesson_feedback (id, student_id, lesson_id, clarity_rating, preferred_learning_method, teaching_speed, comments, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    student.id,
    input.lesson_id,
    input.clarity_rating,
    input.preferred_learning_method,
    input.teaching_speed,
    input.comments,
    now
  );

  await runLearningAnalysisForStudentLesson(student.id, input.lesson_id);

  return {
    id,
    student_id: student.id,
    lesson_id: input.lesson_id,
    clarity_rating: input.clarity_rating,
    preferred_learning_method: input.preferred_learning_method,
    teaching_speed: input.teaching_speed,
    comments: input.comments,
    created_at: now,
    lesson_title: ctx.lessonTitle,
  };
}
