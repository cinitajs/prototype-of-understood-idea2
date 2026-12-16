import crypto from "node:crypto";
import { ServiceError } from "@/lib/auth/session";
import { runLearningAnalysisForStudentLesson } from "@/lib/backend/analysis-service";
import {
  assertStudentInClass,
  assertTeacherOwnsClass,
  createNotifications,
  getLessonAccessContext,
} from "@/lib/backend/helpers";
import { getLocalDb } from "@/lib/local-db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  Lesson,
  LessonAttachment,
  Profile,
  Question,
  Quiz,
  QuizAnswerDetail,
  QuizAttempt,
  UnderstandingCheck,
} from "@/types/domain";
import type {
  lessonSchema,
  quizSchema,
  quizSubmissionSchema,
  understandingCheckSchema,
} from "@/lib/validation";
import type { z } from "zod";

export async function listLessonsForClass(
  user: Profile,
  classId: string
): Promise<Lesson[]> {
  if (user.role === "teacher") {
    const owns = await assertTeacherOwnsClass(user.id, classId);
    if (!owns) throw new ServiceError("Access denied.", 403);
  } else {
    const inClass = await assertStudentInClass(user.id, classId);
    if (!inClass) throw new ServiceError("Access denied.", 403);
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    let query = supabase
      .from("lessons")
      .select("*")
      .eq("class_id", classId)
      .order("created_at", { ascending: false });
    if (user.role === "student") {
      query = query.eq("is_published", true);
    }
    const { data } = await query;
    return (data ?? []) as Lesson[];
  }

  const db = getLocalDb();
  const rows = db
    .prepare(
      `SELECT * FROM lessons
       WHERE class_id = ? ${user.role === "student" ? "AND is_published = 1" : ""}
       ORDER BY created_at DESC`
    )
    .all(classId) as Array<
    Omit<Lesson, "attachments" | "is_published"> & {
      attachments: string;
      is_published: number;
    }
  >;

  return rows.map((r) => ({
    ...r,
    attachments: JSON.parse(r.attachments || "[]") as LessonAttachment[],
    is_published: Boolean(r.is_published),
  }));
}

export async function listAllAccessibleLessons(user: Profile): Promise<Lesson[]> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return [];
    if (user.role === "teacher") {
      const { data } = await supabase
        .from("lessons")
        .select("*, classes!inner(name, teacher_id)")
        .eq("classes.teacher_id", user.id)
        .order("created_at", { ascending: false });
      return (data ?? []).map((r) => {
        const cls = Array.isArray(r.classes) ? r.classes[0] : r.classes;
        return { ...(r as Lesson), class_name: cls?.name };
      });
    }
    const { data: memberships } = await supabase
      .from("class_members")
      .select("class_id")
      .eq("student_id", user.id)
      .eq("status", "active");
    const classIds = (memberships ?? []).map((m) => m.class_id);
    if (classIds.length === 0) return [];
    const { data } = await supabase
      .from("lessons")
      .select("*, classes!inner(name, is_archived)")
      .in("class_id", classIds)
      .eq("is_published", true)
      .eq("classes.is_archived", false)
      .order("created_at", { ascending: false });
    return (data ?? []).map((r) => {
      const cls = Array.isArray(r.classes) ? r.classes[0] : r.classes;
      return { ...(r as Lesson), class_name: cls?.name };
    });
  }

  const db = getLocalDb();
  if (user.role === "teacher") {
    const rows = db
      .prepare(
        `SELECT l.*, c.name as class_name
         FROM lessons l
         JOIN classes c ON c.id = l.class_id
         WHERE c.teacher_id = ?
         ORDER BY l.created_at DESC`
      )
      .all(user.id) as Array<
      Omit<Lesson, "attachments" | "is_published"> & {
        attachments: string;
        is_published: number;
      }
    >;
    return rows.map((r) => ({
      ...r,
      attachments: JSON.parse(r.attachments || "[]"),
      is_published: Boolean(r.is_published),
    }));
  }

  const rows = db
    .prepare(
      `SELECT l.*, c.name as class_name
       FROM lessons l
       JOIN classes c ON c.id = l.class_id
       JOIN class_members cm ON cm.class_id = c.id
       WHERE cm.student_id = ? AND cm.status = 'active' AND c.is_archived = 0 AND l.is_published = 1
       ORDER BY l.created_at DESC`
    )
    .all(user.id) as Array<
    Omit<Lesson, "attachments" | "is_published"> & {
      attachments: string;
      is_published: number;
    }
  >;
  return rows.map((r) => ({
    ...r,
    attachments: JSON.parse(r.attachments || "[]"),
    is_published: Boolean(r.is_published),
  }));
}

async function notifyClassStudents(
  classId: string,
  title: string,
  message: string,
  link: string
) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return;
    const { data: members } = await supabase
      .from("class_members")
      .select("student_id")
      .eq("class_id", classId)
      .eq("status", "active");
    await createNotifications(
      (members ?? []).map((m) => ({
        userId: m.student_id,
        title,
        message,
        link,
      }))
    );
    return;
  }

  const db = getLocalDb();
  const members = db
    .prepare(
      "SELECT student_id FROM class_members WHERE class_id = ? AND status = 'active'"
    )
    .all(classId) as Array<{ student_id: string }>;
  await createNotifications(
    members.map((m) => ({
      userId: m.student_id,
      title,
      message,
      link,
    }))
  );
}

export async function createLesson(
  teacher: Profile,
  input: z.infer<typeof lessonSchema>
): Promise<Lesson> {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);
  const owns = await assertTeacherOwnsClass(teacher.id, input.class_id);
  if (!owns) throw new ServiceError("Class not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data, error } = await supabase
      .from("lessons")
      .insert({
        class_id: input.class_id,
        title: input.title,
        description: input.description,
        content: input.content,
        attachments: input.attachments,
        is_published: input.is_published,
        created_at: now,
        updated_at: now,
      })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed to create lesson.", 400);

    if (input.is_published) {
      await notifyClassStudents(
        input.class_id,
        "New lesson published",
        `"${input.title}" is now available in your class.`,
        `/student/classes/${input.class_id}`
      );
    }
    return data as Lesson;
  }

  const db = getLocalDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO lessons (id, class_id, title, description, content, attachments, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.class_id,
    input.title,
    input.description,
    input.content,
    JSON.stringify(input.attachments),
    input.is_published ? 1 : 0,
    now,
    now
  );

  if (input.is_published) {
    await notifyClassStudents(
      input.class_id,
      "New lesson published",
      `"${input.title}" is now available in your class.`,
      `/student/classes/${input.class_id}`
    );
  }

  return {
    id,
    class_id: input.class_id,
    title: input.title,
    description: input.description,
    content: input.content,
    attachments: input.attachments,
    is_published: input.is_published,
    created_at: now,
    updated_at: now,
  };
}

export async function updateLesson(
  teacherId: string,
  lessonId: string,
  updates: Partial<z.infer<typeof lessonSchema>>
): Promise<Lesson> {
  const ctx = await getLessonAccessContext(teacherId, "teacher", lessonId);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const payload: Record<string, unknown> = { updated_at: now };
    if (updates.title !== undefined) payload.title = updates.title;
    if (updates.description !== undefined) payload.description = updates.description;
    if (updates.content !== undefined) payload.content = updates.content;
    if (updates.attachments !== undefined) payload.attachments = updates.attachments;
    if (updates.is_published !== undefined) payload.is_published = updates.is_published;

    const { data, error } = await supabase
      .from("lessons")
      .update(payload)
      .eq("id", lessonId)
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Update failed.", 400);

    if (!ctx.isPublished && updates.is_published) {
      await notifyClassStudents(
        ctx.classId,
        "New lesson published",
        `"${data.title}" is now available in ${ctx.className}.`,
        `/student/classes/${ctx.classId}`
      );
    }
    return data as Lesson;
  }

  const db = getLocalDb();
  const current = db.prepare("SELECT * FROM lessons WHERE id = ?").get(lessonId) as Record<
    string,
    unknown
  >;
  db.prepare(
    `UPDATE lessons
     SET title = ?, description = ?, content = ?, attachments = ?, is_published = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    updates.title ?? current.title,
    updates.description ?? current.description,
    updates.content ?? current.content,
    updates.attachments ? JSON.stringify(updates.attachments) : current.attachments,
    updates.is_published !== undefined ? (updates.is_published ? 1 : 0) : current.is_published,
    now,
    lessonId
  );

  if (!ctx.isPublished && updates.is_published) {
    await notifyClassStudents(
      ctx.classId,
      "New lesson published",
      `"${updates.title ?? ctx.lessonTitle}" is now available in ${ctx.className}.`,
      `/student/classes/${ctx.classId}`
    );
  }

  const updated = db.prepare("SELECT * FROM lessons WHERE id = ?").get(lessonId) as Omit<
    Lesson,
    "attachments" | "is_published"
  > & { attachments: string; is_published: number };
  return {
    ...updated,
    attachments: JSON.parse(updated.attachments || "[]"),
    is_published: Boolean(updated.is_published),
  };
}

export async function deleteLesson(teacherId: string, lessonId: string) {
  const ctx = await getLessonAccessContext(teacherId, "teacher", lessonId);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    await supabase.from("lessons").delete().eq("id", lessonId);
    return;
  }

  const db = getLocalDb();
  db.prepare("DELETE FROM lessons WHERE id = ?").run(lessonId);
}

export async function getLessonDetail(user: Profile, lessonId: string) {
  const ctx = await getLessonAccessContext(user.id, user.role, lessonId);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: lesson } = await supabase
      .from("lessons")
      .select("*")
      .eq("id", lessonId)
      .single();

    let quizQuery = supabase
      .from("quizzes")
      .select("*, questions(*)")
      .eq("lesson_id", lessonId)
      .order("created_at", { ascending: false });
    if (user.role === "student") quizQuery = quizQuery.eq("is_published", true);
    const { data: quizzes } = await quizQuery;

    return {
      lesson: { ...(lesson as Lesson), class_name: ctx.className },
      quizzes: (quizzes ?? []) as Array<Quiz & { questions: Question[] }>,
    };
  }

  const db = getLocalDb();
  const lRow = db.prepare("SELECT * FROM lessons WHERE id = ?").get(lessonId) as Omit<
    Lesson,
    "attachments" | "is_published"
  > & { attachments: string; is_published: number };

  const qRows = db
    .prepare(
      `SELECT * FROM quizzes WHERE lesson_id = ? ${
        user.role === "student" ? "AND is_published = 1" : ""
      } ORDER BY created_at DESC`
    )
    .all(lessonId) as Array<
    Omit<Quiz, "allow_retry" | "is_published"> & {
      allow_retry: number;
      is_published: number;
    }
  >;

  const quizzes = qRows.map((qz) => {
    const qs = db
      .prepare("SELECT * FROM questions WHERE quiz_id = ? ORDER BY order_index ASC")
      .all(qz.id) as Array<Omit<Question, "options"> & { options: string }>;
    return {
      ...qz,
      allow_retry: Boolean(qz.allow_retry),
      is_published: Boolean(qz.is_published),
      questions: qs.map((q) => ({
        ...q,
        options: JSON.parse(q.options) as string[],
      })),
    };
  });

  return {
    lesson: {
      ...lRow,
      class_name: ctx.className,
      attachments: JSON.parse(lRow.attachments || "[]") as LessonAttachment[],
      is_published: Boolean(lRow.is_published),
    },
    quizzes,
  };
}

export async function createQuizWithQuestions(
  teacher: Profile,
  input: z.infer<typeof quizSchema>
): Promise<Quiz> {
  if (teacher.role !== "teacher") throw new ServiceError("Forbidden.", 403);
  const ctx = await getLessonAccessContext(teacher.id, "teacher", input.lesson_id);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);

    const { data: quiz, error } = await supabase
      .from("quizzes")
      .insert({
        lesson_id: input.lesson_id,
        title: input.title,
        description: input.description,
        allow_retry: input.allow_retry,
        is_published: input.is_published,
        created_at: now,
      })
      .select("*")
      .single();

    if (error || !quiz) throw new ServiceError(error?.message || "Failed to create quiz.", 400);

    await supabase.from("questions").insert(
      input.questions.map((q, idx) => ({
        quiz_id: quiz.id,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation,
        concept_tag: q.concept_tag,
        points: q.points,
        order_index: idx,
      }))
    );

    if (input.is_published) {
      await notifyClassStudents(
        ctx.classId,
        "New quiz available",
        `Quiz "${input.title}" was published for ${ctx.lessonTitle}.`,
        `/student/quizzes/${quiz.id}`
      );
    }

    return quiz as Quiz;
  }

  const db = getLocalDb();
  const quizId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO quizzes (id, lesson_id, title, description, allow_retry, is_published, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    quizId,
    input.lesson_id,
    input.title,
    input.description,
    input.allow_retry ? 1 : 0,
    input.is_published ? 1 : 0,
    now
  );

  const qStmt = db.prepare(
    `INSERT INTO questions (id, quiz_id, question_text, question_type, options, correct_answer, explanation, concept_tag, points, order_index)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  input.questions.forEach((q, idx) => {
    qStmt.run(
      crypto.randomUUID(),
      quizId,
      q.question_text,
      q.question_type,
      JSON.stringify(q.options),
      q.correct_answer,
      q.explanation,
      q.concept_tag,
      q.points,
      idx
    );
  });

  if (input.is_published) {
    await notifyClassStudents(
      ctx.classId,
      "New quiz available",
      `Quiz "${input.title}" was published for ${ctx.lessonTitle}.`,
      `/student/quizzes/${quizId}`
    );
  }

  return {
    id: quizId,
    lesson_id: input.lesson_id,
    title: input.title,
    description: input.description,
    allow_retry: input.allow_retry,
    is_published: input.is_published,
    created_at: now,
    question_count: input.questions.length,
  };
}

export async function getQuizForTaking(user: Profile, quizId: string) {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data: quiz } = await supabase
      .from("quizzes")
      .select("*, questions(*)")
      .eq("id", quizId)
      .single();
    if (!quiz) throw new ServiceError("Quiz not found.", 404);

    const ctx = await getLessonAccessContext(user.id, user.role, quiz.lesson_id);
    if (!ctx || (user.role === "student" && !quiz.is_published)) {
      throw new ServiceError("Quiz access denied.", 403);
    }

    const { data: attempts } = await supabase
      .from("quiz_attempts")
      .select("*, quiz_answers(*)")
      .eq("quiz_id", quizId)
      .eq("student_id", user.id)
      .order("submitted_at", { ascending: false });

    const questions = ((quiz.questions ?? []) as Question[]).sort(
      (a, b) => a.order_index - b.order_index
    );

    // Hide correct answers from students before submission unless reviewing past attempts
    const sanitizedQuestions =
      user.role === "teacher"
        ? questions
        : questions.map(({ correct_answer: _, ...rest }) => {
            void _;
            return rest;
          });

    return {
      quiz: quiz as Quiz,
      lessonTitle: ctx.lessonTitle,
      classId: ctx.classId,
      className: ctx.className,
      questions: sanitizedQuestions,
      attempts: (attempts ?? []) as QuizAttempt[],
    };
  }

  const db = getLocalDb();
  const quizRow = db.prepare("SELECT * FROM quizzes WHERE id = ?").get(quizId) as
    | (Omit<Quiz, "allow_retry" | "is_published"> & {
        allow_retry: number;
        is_published: number;
      })
    | undefined;
  if (!quizRow) throw new ServiceError("Quiz not found.", 404);

  const ctx = await getLessonAccessContext(user.id, user.role, quizRow.lesson_id);
  if (!ctx || (user.role === "student" && !quizRow.is_published)) {
    throw new ServiceError("Quiz access denied.", 403);
  }

  const qRows = db
    .prepare("SELECT * FROM questions WHERE quiz_id = ? ORDER BY order_index ASC")
    .all(quizId) as Array<Omit<Question, "options"> & { options: string }>;

  const questions: Question[] = qRows.map((q) => ({
    ...q,
    options: JSON.parse(q.options) as string[],
  }));

  const attemptRows = db
    .prepare(
      "SELECT * FROM quiz_attempts WHERE quiz_id = ? AND student_id = ? ORDER BY submitted_at DESC"
    )
    .all(quizId, user.id) as QuizAttempt[];

  const attempts: QuizAttempt[] = attemptRows.map((att) => {
    const ans = db
      .prepare(
        `SELECT qa.*, qu.question_text, qu.correct_answer, qu.explanation, qu.concept_tag, qu.points
         FROM quiz_answers qa
         JOIN questions qu ON qu.id = qa.question_id
         WHERE qa.attempt_id = ?`
      )
      .all(att.id) as Array<
      Omit<QuizAnswerDetail, "is_correct"> & { is_correct: number }
    >;
    return {
      ...att,
      answers: ans.map((a) => ({ ...a, is_correct: Boolean(a.is_correct) })),
    };
  });

  const sanitizedQuestions =
    user.role === "teacher"
      ? questions
      : questions.map(({ correct_answer: _, ...rest }) => {
          void _;
          return rest;
        });

  return {
    quiz: {
      ...quizRow,
      allow_retry: Boolean(quizRow.allow_retry),
      is_published: Boolean(quizRow.is_published),
    },
    lessonTitle: ctx.lessonTitle,
    classId: ctx.classId,
    className: ctx.className,
    questions: sanitizedQuestions,
    attempts,
  };
}

export async function submitQuizAttempt(
  student: Profile,
  input: z.infer<typeof quizSubmissionSchema>
): Promise<QuizAttempt> {
  if (student.role !== "student") {
    throw new ServiceError("Only students can submit quiz attempts.", 403);
  }

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);

    const { data: quiz } = await supabase
      .from("quizzes")
      .select("*, questions(*)")
      .eq("id", input.quiz_id)
      .single();
    if (!quiz || !quiz.is_published) {
      throw new ServiceError("Quiz not found or unpublished.", 404);
    }

    const ctx = await getLessonAccessContext(student.id, "student", quiz.lesson_id);
    if (!ctx) throw new ServiceError("Access denied.", 403);

    if (!quiz.allow_retry) {
      const { count } = await supabase
        .from("quiz_attempts")
        .select("*", { count: "exact", head: true })
        .eq("quiz_id", quiz.id)
        .eq("student_id", student.id);
      if ((count ?? 0) > 0) {
        throw new ServiceError("Retries are disabled for this quiz.", 400);
      }
    }

    if (input.understanding_before) {
      await supabase.from("understanding_checks").insert({
        student_id: student.id,
        lesson_id: quiz.lesson_id,
        understanding_level: input.understanding_before,
        timing: "before_quiz",
        created_at: now,
      });
    }
    if (input.understanding_after) {
      await supabase.from("understanding_checks").insert({
        student_id: student.id,
        lesson_id: quiz.lesson_id,
        understanding_level: input.understanding_after,
        timing: "after_quiz",
        created_at: now,
      });
    }

    const questions = (quiz.questions ?? []) as Question[];
    let score = 0;
    let totalPoints = 0;

    const graded = questions.map((q) => {
      totalPoints += q.points;
      const submitted = (input.answers[q.id] ?? "").trim();
      const isCorrect =
        submitted.toLowerCase() === q.correct_answer.trim().toLowerCase();
      if (isCorrect) score += q.points;
      return { question: q, submitted, isCorrect };
    });

    const percentage =
      totalPoints > 0 ? Math.round((score / totalPoints) * 10000) / 100 : 0;

    const { data: attempt, error } = await supabase
      .from("quiz_attempts")
      .insert({
        quiz_id: quiz.id,
        student_id: student.id,
        score,
        total_points: Math.max(1, totalPoints),
        percentage,
        submitted_at: now,
      })
      .select("*")
      .single();

    if (error || !attempt) {
      throw new ServiceError(error?.message || "Failed to save quiz attempt.", 400);
    }

    await supabase.from("quiz_answers").insert(
      graded.map((g) => ({
        attempt_id: attempt.id,
        question_id: g.question.id,
        answer: g.submitted || "(No answer)",
        is_correct: g.isCorrect,
      }))
    );

    await createNotifications([
      {
        userId: ctx.teacherId,
        title: "New quiz attempt submitted",
        message: `${student.full_name} scored ${score}/${totalPoints} (${Math.round(percentage)}%) on "${quiz.title}".`,
        link: `/teacher/students?student=${student.id}`,
      },
    ]);

    await runLearningAnalysisForStudentLesson(student.id, quiz.lesson_id);

    return {
      ...(attempt as QuizAttempt),
      answers: graded.map((g) => ({
        id: g.question.id,
        attempt_id: attempt.id,
        question_id: g.question.id,
        answer: g.submitted || "(No answer)",
        is_correct: g.isCorrect,
        question_text: g.question.question_text,
        correct_answer: g.question.correct_answer,
        explanation: g.question.explanation,
        concept_tag: g.question.concept_tag,
        points: g.question.points,
      })),
    };
  }

  const db = getLocalDb();
  const quiz = db.prepare("SELECT * FROM quizzes WHERE id = ?").get(input.quiz_id) as
    | (Omit<Quiz, "allow_retry" | "is_published"> & {
        allow_retry: number;
        is_published: number;
      })
    | undefined;
  if (!quiz || !quiz.is_published) {
    throw new ServiceError("Quiz not found or unpublished.", 404);
  }

  const ctx = await getLessonAccessContext(student.id, "student", quiz.lesson_id);
  if (!ctx) throw new ServiceError("Access denied.", 403);

  if (!quiz.allow_retry) {
    const existingCount = db
      .prepare(
        "SELECT COUNT(*) as cnt FROM quiz_attempts WHERE quiz_id = ? AND student_id = ?"
      )
      .get(quiz.id, student.id) as { cnt: number };
    if (existingCount.cnt > 0) {
      throw new ServiceError("Retries are disabled for this quiz.", 400);
    }
  }

  if (input.understanding_before) {
    db.prepare(
      `INSERT INTO understanding_checks (id, student_id, lesson_id, understanding_level, timing, created_at)
       VALUES (?, ?, ?, ?, 'before_quiz', ?)`
    ).run(crypto.randomUUID(), student.id, quiz.lesson_id, input.understanding_before, now);
  }
  if (input.understanding_after) {
    db.prepare(
      `INSERT INTO understanding_checks (id, student_id, lesson_id, understanding_level, timing, created_at)
       VALUES (?, ?, ?, ?, 'after_quiz', ?)`
    ).run(crypto.randomUUID(), student.id, quiz.lesson_id, input.understanding_after, now);
  }

  const qRows = db
    .prepare("SELECT * FROM questions WHERE quiz_id = ? ORDER BY order_index ASC")
    .all(quiz.id) as Array<Omit<Question, "options"> & { options: string }>;

  let score = 0;
  let totalPoints = 0;
  const graded = qRows.map((q) => {
    totalPoints += q.points;
    const submitted = (input.answers[q.id] ?? "").trim();
    const isCorrect =
      submitted.toLowerCase() === q.correct_answer.trim().toLowerCase();
    if (isCorrect) score += q.points;
    return { question: q, submitted, isCorrect };
  });

  const percentage =
    totalPoints > 0 ? Math.round((score / totalPoints) * 10000) / 100 : 0;

  const attemptId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO quiz_attempts (id, quiz_id, student_id, score, total_points, percentage, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(attemptId, quiz.id, student.id, score, Math.max(1, totalPoints), percentage, now);

  const ansStmt = db.prepare(
    `INSERT INTO quiz_answers (id, attempt_id, question_id, answer, is_correct)
     VALUES (?, ?, ?, ?, ?)`
  );
  const answerDetails: QuizAnswerDetail[] = graded.map((g) => {
    const ansId = crypto.randomUUID();
    const ansText = g.submitted || "(No answer)";
    ansStmt.run(ansId, attemptId, g.question.id, ansText, g.isCorrect ? 1 : 0);
    return {
      id: ansId,
      attempt_id: attemptId,
      question_id: g.question.id,
      answer: ansText,
      is_correct: g.isCorrect,
      question_text: g.question.question_text,
      correct_answer: g.question.correct_answer,
      explanation: g.question.explanation,
      concept_tag: g.question.concept_tag,
      points: g.question.points,
    };
  });

  await createNotifications([
    {
      userId: ctx.teacherId,
      title: "New quiz attempt submitted",
      message: `${student.full_name} scored ${score}/${totalPoints} (${Math.round(percentage)}%) on "${quiz.title}".`,
      link: `/teacher/students?student=${student.id}`,
    },
  ]);

  await runLearningAnalysisForStudentLesson(student.id, quiz.lesson_id);

  return {
    id: attemptId,
    quiz_id: quiz.id,
    student_id: student.id,
    score,
    total_points: Math.max(1, totalPoints),
    percentage,
    submitted_at: now,
    answers: answerDetails,
  };
}

export async function recordUnderstandingCheck(
  student: Profile,
  input: z.infer<typeof understandingCheckSchema>
): Promise<UnderstandingCheck> {
  if (student.role !== "student") throw new ServiceError("Forbidden.", 403);
  const ctx = await getLessonAccessContext(student.id, "student", input.lesson_id);
  if (!ctx) throw new ServiceError("Lesson not found or access denied.", 403);

  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new ServiceError("Supabase unavailable.", 500);
    const { data, error } = await supabase
      .from("understanding_checks")
      .insert({
        student_id: student.id,
        lesson_id: input.lesson_id,
        understanding_level: input.understanding_level,
        timing: input.timing,
        created_at: now,
      })
      .select("*")
      .single();
    if (error || !data) throw new ServiceError(error?.message || "Failed to save check.", 400);
    await runLearningAnalysisForStudentLesson(student.id, input.lesson_id);
    return data as UnderstandingCheck;
  }

  const db = getLocalDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO understanding_checks (id, student_id, lesson_id, understanding_level, timing, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, student.id, input.lesson_id, input.understanding_level, input.timing, now);

  await runLearningAnalysisForStudentLesson(student.id, input.lesson_id);

  return {
    id,
    student_id: student.id,
    lesson_id: input.lesson_id,
    understanding_level: input.understanding_level,
    timing: input.timing,
    created_at: now,
  };
}
