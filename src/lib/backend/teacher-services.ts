import crypto from "node:crypto";
import { ServiceError } from "@/lib/auth/session";
import { runLearningAnalysisForStudentLesson } from "@/lib/backend/analysis-service";
import { createNotifications, getLessonAccessContext } from "@/lib/backend/helpers";
import { getLocalDb } from "@/lib/local-db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AlertEvidenceItem,
  AlternativeExplanation,
  LearningAlert,
  NotificationItem,
  Profile,
} from "@/types/domain";
import type { alertActionSchema, alternativeExplanationSchema } from "@/lib/validation";
import type { z } from "zod";

// ============================================================================
// TEACHER SERVICE 3: ALTERNATIVE EXPLANATIONS
// ============================================================================

export async function listAlternativeExplanations(
  user: Profile,
  filters?: { lessonId?: string; classId?: string }
): Promise<AlternativeExplanation[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];

    let query = supabase
      .from("alternative_explanations")
      .select(
        "*, lessons!inner(id, title, class_id, classes!inner(id, name, teacher_id)), profiles!alternative_explanations_teacher_id_fkey(full_name)"
      )
      .order("created_at", { ascending: false });

    if (filters?.lessonId) query = query.eq("lesson_id", filters.lessonId);
    if (filters?.classId) query = query.eq("lessons.class_id", filters.classId);

    const { data } = await query;
    const rows = data ?? [];
    const results: AlternativeExplanation[] = [];

    for (const r of rows) {
      const ctx = await getLessonAccessContext(user.id, user.role, r.lesson_id);
      if (!ctx) continue;
      if (user.role === "student" && r.status !== "published") continue;
      const lesson = Array.isArray(r.lessons) ? r.lessons[0] : r.lessons;
      const cls = lesson
        ? Array.isArray(lesson.classes)
          ? lesson.classes[0]
          : lesson.classes
        : null;
      const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      results.push({
        ...(r as AlternativeExplanation),
        lesson_title: lesson?.title,
        class_name: cls?.name,
        teacher_name: prof?.full_name,
      });
    }
    return results;
  }

  const db = getLocalDb();
  const params: unknown[] = [user.id];
  let extra = "";
  if (filters?.lessonId) {
    extra += " AND ae.lesson_id = ?";
    params.push(filters.lessonId);
  }
  if (filters?.classId) {
    extra += " AND l.class_id = ?";
    params.push(filters.classId);
  }

  const sql =
    user.role === "teacher"
      ? `SELECT ae.*, l.title as lesson_title, c.name as class_name, p.full_name as teacher_name
         FROM alternative_explanations ae
         JOIN lessons l ON l.id = ae.lesson_id
         JOIN classes c ON c.id = l.class_id
         JOIN profiles p ON p.id = ae.teacher_id
         WHERE c.teacher_id = ? ${extra}
         ORDER BY ae.created_at DESC`
      : `SELECT ae.*, l.title as lesson_title, c.name as class_name, p.full_name as teacher_name
         FROM alternative_explanations ae
         JOIN lessons l ON l.id = ae.lesson_id
         JOIN classes c ON c.id = l.class_id
         JOIN class_members cm ON cm.class_id = c.id
         JOIN profiles p ON p.id = ae.teacher_id
         WHERE cm.student_id = ? AND cm.status = 'active' AND l.is_published = 1 AND ae.status = 'published' ${extra}
         ORDER BY ae.created_at DESC`;

  return db.prepare(sql).all(...params) as unknown as AlternativeExplanation[];
}

export async function createAlternativeExplanation(
  teacher: Profile,
  input: z.infer<typeof alternativeExplanationSchema>
): Promise<AlternativeExplanation> {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);
  const ctx = await getLessonAccessContext(teacher.id, "teacher", input.lesson_id);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data, error } = await supabase
      .from("alternative_explanations")
      .insert({
        teacher_id: teacher.id,
        lesson_id: input.lesson_id,
        title: input.title,
        content: input.content,
        examples: input.examples,
        practice_exercises: input.practice_exercises,
        media_url: input.media_url ?? null,
        media_type: input.media_type,
        status: input.status,
        created_at: now,
      })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed.", 400);

    if (input.status === "published") {
      const { data: members } = await supabase
        .from("class_members")
        .select("student_id")
        .eq("class_id", ctx.classId)
        .eq("status", "active");
      await createNotifications(
        (members ?? []).map((m) => ({
          userId: m.student_id,
          title: "New alternative explanation",
          message: `${teacher.full_name} published "${input.title}" for ${ctx.lessonTitle}.`,
          link: `/student/classes/${ctx.classId}`,
        }))
      );
    }
    return data as AlternativeExplanation;
  }

  const db = getLocalDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO alternative_explanations (id, teacher_id, lesson_id, title, content, examples, practice_exercises, media_url, media_type, status, view_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    id,
    teacher.id,
    input.lesson_id,
    input.title,
    input.content,
    input.examples,
    input.practice_exercises,
    input.media_url ?? null,
    input.media_type,
    input.status,
    now
  );

  if (input.status === "published") {
    const members = db
      .prepare("SELECT student_id FROM class_members WHERE class_id = ? AND status = 'active'")
      .all(ctx.classId) as Array<{ student_id: string }>;
    await createNotifications(
      members.map((m) => ({
        userId: m.student_id,
        title: "New alternative explanation",
        message: `${teacher.full_name} published "${input.title}" for ${ctx.lessonTitle}.`,
        link: `/student/classes/${ctx.classId}`,
      }))
    );
  }

  return db
    .prepare("SELECT * FROM alternative_explanations WHERE id = ?")
    .get(id) as unknown as AlternativeExplanation;
}

export async function recordAlternativeExplanationView(
  student: Profile,
  altExplanationId: string
): Promise<number> {
  if (student.role !== "student") return 0;

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return 0;
    const { data: alt } = await supabase
      .from("alternative_explanations")
      .select("id, lesson_id, view_count")
      .eq("id", altExplanationId)
      .single();
    if (!alt) return 0;
    const ctx = await getLessonAccessContext(student.id, "student", alt.lesson_id);
    if (!ctx) return 0;

    const { error } = await supabase.from("alternative_explanation_views").insert({
      alternative_explanation_id: altExplanationId,
      student_id: student.id,
    });
    if (!error) {
      const next = alt.view_count + 1;
      await supabase
        .from("alternative_explanations")
        .update({ view_count: next })
        .eq("id", altExplanationId);
      return next;
    }
    return alt.view_count;
  }

  const db = getLocalDb();
  const alt = db
    .prepare("SELECT id, lesson_id, view_count FROM alternative_explanations WHERE id = ?")
    .get(altExplanationId) as { id: string; lesson_id: string; view_count: number } | undefined;
  if (!alt) return 0;
  const ctx = await getLessonAccessContext(student.id, "student", alt.lesson_id);
  if (!ctx) return 0;

  const existing = db
    .prepare(
      "SELECT id FROM alternative_explanation_views WHERE alternative_explanation_id = ? AND student_id = ?"
    )
    .get(altExplanationId, student.id);
  if (existing) return alt.view_count;

  db.prepare(
    `INSERT INTO alternative_explanation_views (id, alternative_explanation_id, student_id, viewed_at)
     VALUES (?, ?, ?, ?)`
  ).run(crypto.randomUUID(), altExplanationId, student.id, new Date().toISOString());

  const next = alt.view_count + 1;
  db.prepare("UPDATE alternative_explanations SET view_count = ? WHERE id = ?").run(
    next,
    altExplanationId
  );
  return next;
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export async function listNotificationsForUser(userId: string): Promise<NotificationItem[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);
    return (data ?? []) as NotificationItem[];
  }

  const db = getLocalDb();
  const rows = db
    .prepare(
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30"
    )
    .all(userId) as Array<Omit<NotificationItem, "is_read"> & { is_read: number }>;
  return rows.map((r) => ({ ...r, is_read: Boolean(r.is_read) }));
}

export async function markNotificationsRead(userId: string, notificationId?: string) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return;
    let query = supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId);
    if (notificationId) query = query.eq("id", notificationId);
    await query;
    return;
  }

  const db = getLocalDb();
  if (notificationId) {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(
      notificationId,
      userId
    );
  } else {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(userId);
  }
}

// ============================================================================
// TEACHER ANALYTICS, DASHBOARD, FEEDBACK AGGREGATION, REPORTS & ALERTS
// ============================================================================

export async function getTeacherAnalyticsData(
  teacher: Profile,
  filters?: {
    classId?: string;
    lessonId?: string;
    studentId?: string;
    fromDate?: string;
    toDate?: string;
  }
) {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);

  const classes = await getTeacherOwnedClassesRaw(teacher.id);
  const filteredClassIds = filters?.classId
    ? classes.filter((c) => c.id === filters.classId).map((c) => c.id)
    : classes.map((c) => c.id);

  const lessons = await getLessonsForClassIds(filteredClassIds);
  const filteredLessonIds = filters?.lessonId
    ? lessons.filter((l) => l.id === filters.lessonId).map((l) => l.id)
    : lessons.map((l) => l.id);

  const enrollments = await getEnrollmentsForClassIds(filteredClassIds);
  const quizzes = await getQuizzesForLessonIds(filteredLessonIds);
  const quizIds = quizzes.map((q) => q.id);

  const attempts = await getAttemptsForQuizIds(quizIds, filters);
  const understandingChecks = await getUnderstandingChecksForLessons(filteredLessonIds, filters);
  const difficultyReports = await getDifficultyReportsForLessons(filteredLessonIds, filters);
  const explanations = await getExplanationsForLessons(filteredLessonIds);
  const discussionQuestions = await getQuestionsForLessons(filteredLessonIds, filters);
  const feedbackEntries = await getFeedbackForLessons(filteredLessonIds, filters);
  const alerts = await getAlertsForLessons(filteredLessonIds, filters);
  const altExplanations = await listAlternativeExplanations(teacher, {
    classId: filters?.classId,
    lessonId: filters?.lessonId,
  });

  // Compute unique active students across teacher's filtered classes
  const studentMap = new Map<string, { id: string; full_name: string; email: string; student_identifier?: string | null }>();
  for (const e of enrollments) {
    if (filters?.studentId && e.student_id !== filters.studentId) continue;
    studentMap.set(e.student_id, {
      id: e.student_id,
      full_name: e.full_name,
      email: e.email,
      student_identifier: e.student_identifier,
    });
  }

  const publishedLessonsCount = lessons.filter((l) => l.is_published).length;
  const avgQuizPercentage =
    attempts.length > 0
      ? Math.round(
          attempts.reduce((s, a) => s + Number(a.percentage), 0) / attempts.length
        )
      : 0;

  const uniqueQuizParticipants = new Set(attempts.map((a) => a.student_id)).size;
  const quizParticipationPct =
    studentMap.size > 0
      ? Math.round((uniqueQuizParticipants / studentMap.size) * 100)
      : 0;

  const pendingReportsCount = difficultyReports.filter((r) => r.status === "pending").length;
  const pendingExplanationsCount = explanations.filter(
    (e) => e.status === "pending_review"
  ).length;
  const activeAlerts = alerts.filter((a) => a.status === "active");

  // Concept & Question Mistake Aggregation
  const mistakeByConcept = new Map<string, { concept: string; incorrect: number; total: number }>();
  for (const att of attempts) {
    for (const ans of att.answers ?? []) {
      const key = ans.concept_tag || ans.question_text || "General";
      const cur = mistakeByConcept.get(key) ?? { concept: key, incorrect: 0, total: 0 };
      cur.total += 1;
      if (!ans.is_correct) cur.incorrect += 1;
      mistakeByConcept.set(key, cur);
    }
  }

  // Understanding check breakdown
  const understandingCounts = {
    complete: understandingChecks.filter((u) => u.understanding_level === "complete").length,
    mostly: understandingChecks.filter((u) => u.understanding_level === "mostly").length,
    little: understandingChecks.filter((u) => u.understanding_level === "little").length,
    none: understandingChecks.filter((u) => u.understanding_level === "none").length,
  };

  // Feedback aggregations (anonymous — NEVER include student_id or student_name!)
  const clarityCounts = {
    very_clear: feedbackEntries.filter((f) => f.clarity_rating === "very_clear").length,
    clear: feedbackEntries.filter((f) => f.clarity_rating === "clear").length,
    a_little_difficult: feedbackEntries.filter((f) => f.clarity_rating === "a_little_difficult").length,
    difficult: feedbackEntries.filter((f) => f.clarity_rating === "difficult").length,
  };

  const speedCounts = {
    yes: feedbackEntries.filter((f) => f.teaching_speed === "yes").length,
    no: feedbackEntries.filter((f) => f.teaching_speed === "no").length,
    sometimes: feedbackEntries.filter((f) => f.teaching_speed === "sometimes").length,
  };

  const methodCounts = {
    additional_examples: feedbackEntries.filter((f) => f.preferred_learning_method === "additional_examples").length,
    slower_explanations: feedbackEntries.filter((f) => f.preferred_learning_method === "slower_explanations").length,
    images_and_videos: feedbackEntries.filter((f) => f.preferred_learning_method === "images_and_videos").length,
    group_activities: feedbackEntries.filter((f) => f.preferred_learning_method === "group_activities").length,
    more_exercises: feedbackEntries.filter((f) => f.preferred_learning_method === "more_exercises").length,
  };

  // Per-student evidence rollups
  const studentRollups = Array.from(studentMap.values()).map((stu) => {
    const stuAttempts = attempts.filter((a) => a.student_id === stu.id);
    const stuAvg =
      stuAttempts.length > 0
        ? Math.round(
            stuAttempts.reduce((s, a) => s + Number(a.percentage), 0) / stuAttempts.length
          )
        : null;
    const stuChecks = understandingChecks.filter((u) => u.student_id === stu.id);
    const stuReports = difficultyReports.filter((r) => r.student_id === stu.id);
    const stuQuestions = discussionQuestions.filter((q) => q.student_id === stu.id);
    const stuAlerts = alerts.filter((a) => a.student_id === stu.id);

    return {
      ...stu,
      attemptCount: stuAttempts.length,
      avgScore: stuAvg,
      latestUnderstanding: stuChecks[0]?.understanding_level ?? null,
      reportCount: stuReports.length,
      questionCount: stuQuestions.length,
      activeAlertCount: stuAlerts.filter((a) => a.status === "active").length,
      attempts: stuAttempts,
      understandingChecks: stuChecks,
      difficultyReports: stuReports,
      discussionQuestions: stuQuestions,
      alerts: stuAlerts,
    };
  });

  return {
    classes,
    lessons,
    quizzes,
    students: Array.from(studentMap.values()),
    studentRollups,
    summary: {
      totalClasses: classes.filter((c) => !c.is_archived).length,
      totalStudents: studentMap.size,
      publishedLessons: publishedLessonsCount,
      quizParticipationPct,
      avgQuizPercentage,
      pendingReportsCount,
      pendingExplanationsCount,
      recentQuestionsCount: discussionQuestions.length,
      studentsNeedingSupportCount: new Set(activeAlerts.map((a) => a.student_id)).size,
      totalAttempts: attempts.length,
      totalFeedback: feedbackEntries.length,
      totalAlternativeExplanations: altExplanations.length,
    },
    attempts,
    understandingChecks,
    understandingCounts,
    difficultyReports,
    explanations,
    discussionQuestions,
    alerts,
    altExplanations,
    mistakesByConcept: Array.from(mistakeByConcept.values()).sort(
      (a, b) => b.incorrect - a.incorrect
    ),
    feedbackSummary: {
      totalResponses: feedbackEntries.length,
      clarityCounts,
      speedCounts,
      methodCounts,
      anonymousComments: feedbackEntries
        .filter((f) => f.comments.trim().length > 0)
        .map((f) => ({
          id: f.id,
          lesson_id: f.lesson_id,
          lesson_title: f.lesson_title,
          clarity_rating: f.clarity_rating,
          comments: f.comments,
          created_at: f.created_at,
        })),
    },
  };
}

export async function updateLearningAlertStatus(
  teacher: Profile,
  alertId: string,
  input: z.infer<typeof alertActionSchema>
) {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: alert } = await supabase
      .from("learning_alerts")
      .select("id, student_id, lesson_id")
      .eq("id", alertId)
      .single();
    if (!alert) throw new ServiceError("Alert not found.", 404);
    const ctx = await getLessonAccessContext(teacher.id, "teacher", alert.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);

    const { data, error } = await supabase
      .from("learning_alerts")
      .update({
        status: input.status,
        teacher_intervention_notes: input.teacher_intervention_notes ?? null,
        updated_at: now,
      })
      .eq("id", alertId)
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed.", 400);
    return data;
  }

  const db = getLocalDb();
  const alert = db
    .prepare("SELECT * FROM learning_alerts WHERE id = ?")
    .get(alertId) as { id: string; student_id: string; lesson_id: string } | undefined;
  if (!alert) throw new ServiceError("Alert not found.", 404);
  const ctx = await getLessonAccessContext(teacher.id, "teacher", alert.lesson_id);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  db.prepare(
    `UPDATE learning_alerts
     SET status = ?, teacher_intervention_notes = COALESCE(?, teacher_intervention_notes), updated_at = ?
     WHERE id = ?`
  ).run(input.status, input.teacher_intervention_notes ?? null, now, alertId);

  return db.prepare("SELECT * FROM learning_alerts WHERE id = ?").get(alertId);
}

export async function recheckAlertProgress(teacher: Profile, alertId: string) {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);

  let studentId = "";
  let lessonId = "";
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data } = await supabase
      .from("learning_alerts")
      .select("student_id, lesson_id")
      .eq("id", alertId)
      .single();
    if (!data) throw new ServiceError("Alert not found.", 404);
    studentId = data.student_id;
    lessonId = data.lesson_id;
  } else {
    const db = getLocalDb();
    const row = db
      .prepare("SELECT student_id, lesson_id FROM learning_alerts WHERE id = ?")
      .get(alertId) as { student_id: string; lesson_id: string } | undefined;
    if (!row) throw new ServiceError("Alert not found.", 404);
    studentId = row.student_id;
    lessonId = row.lesson_id;
  }

  const ctx = await getLessonAccessContext(teacher.id, "teacher", lessonId);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  return runLearningAnalysisForStudentLesson(studentId, lessonId);
}

// ============================================================================
// INTERNAL QUERY HELPERS (Supabase + SQLite)
// ============================================================================

async function getTeacherOwnedClassesRaw(teacherId: string) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase!
      .from("classes")
      .select("*")
      .eq("teacher_id", teacherId)
      .order("created_at", { ascending: false });
    return (data ?? []) as Array<{
      id: string;
      name: string;
      grade_level: string;
      subject: string;
      join_code: string;
      is_archived: boolean;
    }>;
  }
  const db = getLocalDb();
  const rows = db
    .prepare("SELECT * FROM classes WHERE teacher_id = ? ORDER BY created_at DESC")
    .all(teacherId) as Array<{
    id: string;
    name: string;
    grade_level: string;
    subject: string;
    join_code: string;
    is_archived: number;
  }>;
  return rows.map((r) => ({ ...r, is_archived: Boolean(r.is_archived) }));
}

async function getLessonsForClassIds(classIds: string[]) {
  if (classIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase!
      .from("lessons")
      .select("id, class_id, title, is_published, created_at, classes(name)")
      .in("class_id", classIds);
    return (data ?? []).map((l) => {
      const cls = Array.isArray(l.classes) ? l.classes[0] : l.classes;
      return {
        id: l.id,
        class_id: l.class_id,
        title: l.title,
        is_published: Boolean(l.is_published),
        created_at: l.created_at,
        class_name: cls?.name ?? "",
      };
    });
  }
  const db = getLocalDb();
  const placeholders = classIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT l.id, l.class_id, l.title, l.is_published, l.created_at, c.name as class_name
       FROM lessons l JOIN classes c ON c.id = l.class_id
       WHERE l.class_id IN (${placeholders})`
    )
    .all(...classIds) as Array<{
    id: string;
    class_id: string;
    title: string;
    is_published: number;
    created_at: string;
    class_name: string;
  }>;
  return rows.map((r) => ({ ...r, is_published: Boolean(r.is_published) }));
}

async function getEnrollmentsForClassIds(classIds: string[]) {
  if (classIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase!
      .from("class_members")
      .select("class_id, student_id, profiles!class_members_student_id_fkey(full_name, email, student_identifier)")
      .in("class_id", classIds)
      .eq("status", "active");
    return (data ?? []).map((r) => {
      const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      return {
        class_id: r.class_id,
        student_id: r.student_id,
        full_name: p?.full_name ?? "Student",
        email: p?.email ?? "",
        student_identifier: p?.student_identifier ?? null,
      };
    });
  }
  const db = getLocalDb();
  const placeholders = classIds.map(() => "?").join(",");
  return db
    .prepare(
      `SELECT cm.class_id, cm.student_id, p.full_name, p.email, p.student_identifier
       FROM class_members cm
       JOIN profiles p ON p.id = cm.student_id
       WHERE cm.class_id IN (${placeholders}) AND cm.status = 'active'`
    )
    .all(...classIds) as Array<{
    class_id: string;
    student_id: string;
    full_name: string;
    email: string;
    student_identifier: string | null;
  }>;
}

async function getQuizzesForLessonIds(lessonIds: string[]) {
  if (lessonIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase!
      .from("quizzes")
      .select("id, lesson_id, title, is_published")
      .in("lesson_id", lessonIds);
    return data ?? [];
  }
  const db = getLocalDb();
  const placeholders = lessonIds.map(() => "?").join(",");
  return db
    .prepare(`SELECT id, lesson_id, title, is_published FROM quizzes WHERE lesson_id IN (${placeholders})`)
    .all(...lessonIds) as Array<{ id: string; lesson_id: string; title: string; is_published: number }>;
}

function inDateRange(dateStr: string, fromDate?: string, toDate?: string): boolean {
  const t = new Date(dateStr).getTime();
  if (fromDate && t < new Date(fromDate).getTime()) return false;
  if (toDate && t > new Date(toDate + "T23:59:59").getTime()) return false;
  return true;
}

async function getAttemptsForQuizIds(
  quizIds: string[],
  filters?: { studentId?: string; fromDate?: string; toDate?: string }
) {
  if (quizIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase!
      .from("quiz_attempts")
      .select(
        "*, quizzes!inner(title, lesson_id), profiles!quiz_attempts_student_id_fkey(full_name), quiz_answers(*, questions(question_text, correct_answer, concept_tag))"
      )
      .in("quiz_id", quizIds)
      .order("submitted_at", { ascending: false });
    if (filters?.studentId) query = query.eq("student_id", filters.studentId);
    const { data } = await query;
    return (data ?? [])
      .filter((a) => inDateRange(a.submitted_at, filters?.fromDate, filters?.toDate))
      .map((a) => {
        const qz = Array.isArray(a.quizzes) ? a.quizzes[0] : a.quizzes;
        const p = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
        return {
          ...a,
          quiz_title: qz?.title,
          lesson_id: qz?.lesson_id,
          student_name: p?.full_name,
          answers: (a.quiz_answers ?? []).map((ans: Record<string, unknown>) => {
            const qu = Array.isArray(ans.questions) ? ans.questions[0] : ans.questions;
            return {
              ...ans,
              question_text: (qu as Record<string, string>)?.question_text,
              correct_answer: (qu as Record<string, string>)?.correct_answer,
              concept_tag: (qu as Record<string, string>)?.concept_tag,
            };
          }),
        };
      });
  }

  const db = getLocalDb();
  const placeholders = quizIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT qa.*, q.title as quiz_title, q.lesson_id, p.full_name as student_name
       FROM quiz_attempts qa
       JOIN quizzes q ON q.id = qa.quiz_id
       JOIN profiles p ON p.id = qa.student_id
       WHERE qa.quiz_id IN (${placeholders})
       ORDER BY qa.submitted_at DESC`
    )
    .all(...quizIds) as Array<{
    id: string;
    quiz_id: string;
    student_id: string;
    score: number;
    total_points: number;
    percentage: number;
    submitted_at: string;
    quiz_title: string;
    lesson_id: string;
    student_name: string;
  }>;

  return rows
    .filter((r) => {
      if (filters?.studentId && r.student_id !== filters.studentId) return false;
      return inDateRange(r.submitted_at, filters?.fromDate, filters?.toDate);
    })
    .map((r) => {
      const answers = db
        .prepare(
          `SELECT qans.*, qu.question_text, qu.correct_answer, qu.concept_tag
           FROM quiz_answers qans
           JOIN questions qu ON qu.id = qans.question_id
           WHERE qans.attempt_id = ?`
        )
        .all(r.id) as Array<{
        id: string;
        attempt_id: string;
        question_id: string;
        answer: string;
        is_correct: number;
        question_text: string;
        correct_answer: string;
        concept_tag: string;
      }>;
      return {
        ...r,
        answers: answers.map((a) => ({ ...a, is_correct: Boolean(a.is_correct) })),
      };
    });
}

async function getUnderstandingChecksForLessons(
  lessonIds: string[],
  filters?: { studentId?: string; fromDate?: string; toDate?: string }
) {
  if (lessonIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase!
      .from("understanding_checks")
      .select("*, profiles!understanding_checks_student_id_fkey(full_name), lessons!inner(title)")
      .in("lesson_id", lessonIds)
      .order("created_at", { ascending: false });
    if (filters?.studentId) query = query.eq("student_id", filters.studentId);
    const { data } = await query;
    return (data ?? [])
      .filter((u) => inDateRange(u.created_at, filters?.fromDate, filters?.toDate))
      .map((u) => {
        const p = Array.isArray(u.profiles) ? u.profiles[0] : u.profiles;
        const l = Array.isArray(u.lessons) ? u.lessons[0] : u.lessons;
        return { ...u, student_name: p?.full_name, lesson_title: l?.title };
      });
  }
  const db = getLocalDb();
  const placeholders = lessonIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT uc.*, p.full_name as student_name, l.title as lesson_title
       FROM understanding_checks uc
       JOIN profiles p ON p.id = uc.student_id
       JOIN lessons l ON l.id = uc.lesson_id
       WHERE uc.lesson_id IN (${placeholders})
       ORDER BY uc.created_at DESC`
    )
    .all(...lessonIds) as Array<{
    id: string;
    student_id: string;
    lesson_id: string;
    understanding_level: "complete" | "mostly" | "little" | "none";
    timing: string;
    created_at: string;
    student_name: string;
    lesson_title: string;
  }>;
  return rows.filter((r) => {
    if (filters?.studentId && r.student_id !== filters.studentId) return false;
    return inDateRange(r.created_at, filters?.fromDate, filters?.toDate);
  });
}

async function getDifficultyReportsForLessons(
  lessonIds: string[],
  filters?: { studentId?: string; fromDate?: string; toDate?: string }
) {
  if (lessonIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase!
      .from("difficulty_reports")
      .select("*, profiles!difficulty_reports_student_id_fkey(full_name), lessons!inner(title)")
      .in("lesson_id", lessonIds)
      .order("created_at", { ascending: false });
    if (filters?.studentId) query = query.eq("student_id", filters.studentId);
    const { data } = await query;
    return (data ?? [])
      .filter((r) => inDateRange(r.created_at, filters?.fromDate, filters?.toDate))
      .map((r) => {
        const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
        const l = Array.isArray(r.lessons) ? r.lessons[0] : r.lessons;
        return { ...r, student_name: p?.full_name, lesson_title: l?.title };
      });
  }
  const db = getLocalDb();
  const placeholders = lessonIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT dr.*, p.full_name as student_name, l.title as lesson_title
       FROM difficulty_reports dr
       JOIN profiles p ON p.id = dr.student_id
       JOIN lessons l ON l.id = dr.lesson_id
       WHERE dr.lesson_id IN (${placeholders})
       ORDER BY dr.created_at DESC`
    )
    .all(...lessonIds) as Array<{
    id: string;
    student_id: string;
    lesson_id: string;
    difficulty_type: string;
    description: string;
    teacher_response: string | null;
    status: string;
    created_at: string;
    student_name: string;
    lesson_title: string;
  }>;
  return rows.filter((r) => {
    if (filters?.studentId && r.student_id !== filters.studentId) return false;
    return inDateRange(r.created_at, filters?.fromDate, filters?.toDate);
  });
}

async function getExplanationsForLessons(lessonIds: string[]) {
  if (lessonIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase!
      .from("explanations")
      .select("*, profiles!explanations_student_id_fkey(full_name), lessons!inner(title)")
      .in("lesson_id", lessonIds)
      .order("created_at", { ascending: false });
    return (data ?? []).map((e) => {
      const p = Array.isArray(e.profiles) ? e.profiles[0] : e.profiles;
      const l = Array.isArray(e.lessons) ? e.lessons[0] : e.lessons;
      return { ...e, author_name: p?.full_name, lesson_title: l?.title };
    });
  }
  const db = getLocalDb();
  const placeholders = lessonIds.map(() => "?").join(",");
  return db
    .prepare(
      `SELECT e.*, p.full_name as author_name, l.title as lesson_title
       FROM explanations e
       JOIN profiles p ON p.id = e.student_id
       JOIN lessons l ON l.id = e.lesson_id
       WHERE e.lesson_id IN (${placeholders})
       ORDER BY e.created_at DESC`
    )
    .all(...lessonIds) as Array<{ id: string; status: string; title: string; author_name: string; lesson_title: string }>;
}

async function getQuestionsForLessons(
  lessonIds: string[],
  filters?: { studentId?: string; fromDate?: string; toDate?: string }
) {
  if (lessonIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase!
      .from("discussion_questions")
      .select("*, profiles!discussion_questions_student_id_fkey(full_name), lessons!inner(title)")
      .in("lesson_id", lessonIds)
      .order("created_at", { ascending: false });
    if (filters?.studentId) query = query.eq("student_id", filters.studentId);
    const { data } = await query;
    return (data ?? [])
      .filter((q) => inDateRange(q.created_at, filters?.fromDate, filters?.toDate))
      .map((q) => {
        const p = Array.isArray(q.profiles) ? q.profiles[0] : q.profiles;
        const l = Array.isArray(q.lessons) ? q.lessons[0] : q.lessons;
        return { ...q, author_name: p?.full_name, lesson_title: l?.title };
      });
  }
  const db = getLocalDb();
  const placeholders = lessonIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT dq.*, p.full_name as author_name, l.title as lesson_title
       FROM discussion_questions dq
       JOIN profiles p ON p.id = dq.student_id
       JOIN lessons l ON l.id = dq.lesson_id
       WHERE dq.lesson_id IN (${placeholders})
       ORDER BY dq.created_at DESC`
    )
    .all(...lessonIds) as Array<{
    id: string;
    student_id: string;
    lesson_id: string;
    title: string;
    content: string;
    concept_tag: string;
    created_at: string;
    author_name: string;
    lesson_title: string;
  }>;
  return rows.filter((r) => {
    if (filters?.studentId && r.student_id !== filters.studentId) return false;
    return inDateRange(r.created_at, filters?.fromDate, filters?.toDate);
  });
}

async function getFeedbackForLessons(
  lessonIds: string[],
  filters?: { fromDate?: string; toDate?: string }
) {
  if (lessonIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase!
      .from("lesson_feedback")
      .select("id, lesson_id, clarity_rating, preferred_learning_method, teaching_speed, comments, created_at, lessons!inner(title)")
      .in("lesson_id", lessonIds)
      .order("created_at", { ascending: false });
    return (data ?? [])
      .filter((f) => inDateRange(f.created_at, filters?.fromDate, filters?.toDate))
      .map((f) => {
        const l = Array.isArray(f.lessons) ? f.lessons[0] : f.lessons;
        return { ...f, lesson_title: l?.title };
      });
  }
  const db = getLocalDb();
  const placeholders = lessonIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT lf.id, lf.lesson_id, lf.clarity_rating, lf.preferred_learning_method, lf.teaching_speed, lf.comments, lf.created_at, l.title as lesson_title
       FROM lesson_feedback lf
       JOIN lessons l ON l.id = lf.lesson_id
       WHERE lf.lesson_id IN (${placeholders})
       ORDER BY lf.created_at DESC`
    )
    .all(...lessonIds) as Array<{
    id: string;
    lesson_id: string;
    clarity_rating: string;
    preferred_learning_method: string;
    teaching_speed: string;
    comments: string;
    created_at: string;
    lesson_title: string;
  }>;
  return rows.filter((r) => inDateRange(r.created_at, filters?.fromDate, filters?.toDate));
}

async function getAlertsForLessons(
  lessonIds: string[],
  filters?: { studentId?: string }
): Promise<LearningAlert[]> {
  if (lessonIds.length === 0) return [];
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    let query = supabase!
      .from("learning_alerts")
      .select(
        "*, profiles!learning_alerts_student_id_fkey(full_name, email), lessons!inner(title, class_id, classes!inner(name))"
      )
      .in("lesson_id", lessonIds)
      .order("updated_at", { ascending: false });
    if (filters?.studentId) query = query.eq("student_id", filters.studentId);
    const { data } = await query;
    return (data ?? []).map((a) => {
      const p = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
      const l = Array.isArray(a.lessons) ? a.lessons[0] : a.lessons;
      const c = l ? (Array.isArray(l.classes) ? l.classes[0] : l.classes) : null;
      return {
        ...(a as LearningAlert),
        student_name: p?.full_name,
        student_email: p?.email,
        lesson_title: l?.title,
        class_name: c?.name,
        class_id: l?.class_id,
      };
    });
  }

  const db = getLocalDb();
  const placeholders = lessonIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT la.*, p.full_name as student_name, p.email as student_email, l.title as lesson_title, c.name as class_name, c.id as class_id
       FROM learning_alerts la
       JOIN profiles p ON p.id = la.student_id
       JOIN lessons l ON l.id = la.lesson_id
       JOIN classes c ON c.id = l.class_id
       WHERE la.lesson_id IN (${placeholders})
       ORDER BY la.updated_at DESC`
    )
    .all(...lessonIds) as Array<Omit<LearningAlert, "evidence"> & { evidence: string }>;

  return rows
    .filter((r) => !filters?.studentId || r.student_id === filters.studentId)
    .map((r) => ({
      ...r,
      evidence: JSON.parse(r.evidence || "[]") as AlertEvidenceItem[],
    }));
}
