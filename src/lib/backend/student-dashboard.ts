import { listClassesForUser } from "@/lib/backend/classes-service";
import { listAllAccessibleLessons } from "@/lib/backend/lessons-quizzes-service";
import {
  listDifficultyReports,
  listExplanations,
  listOwnLessonFeedback,
} from "@/lib/backend/student-services";
import {
  listAlternativeExplanations,
  listNotificationsForUser,
} from "@/lib/backend/teacher-services";
import { getLocalDb } from "@/lib/local-db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile, Quiz, QuizAttempt } from "@/types/domain";

export async function getStudentDashboardData(student: Profile) {
  const [classes, lessons, reports, explanations, feedback, altExplanations, notifications] =
    await Promise.all([
      listClassesForUser(student),
      listAllAccessibleLessons(student),
      listDifficultyReports(student),
      listExplanations(student),
      listOwnLessonFeedback(student),
      listAlternativeExplanations(student),
      listNotificationsForUser(student.id),
    ]);

  let availableQuizzes: Array<Quiz & { lesson_title?: string; class_name?: string }> = [];
  let recentAttempts: QuizAttempt[] = [];

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const lessonIds = lessons.map((l) => l.id);
    if (supabase && lessonIds.length > 0) {
      const { data: qData } = await supabase
        .from("quizzes")
        .select("*")
        .in("lesson_id", lessonIds)
        .eq("is_published", true)
        .order("created_at", { ascending: false });
      availableQuizzes = (qData ?? []).map((q) => {
        const l = lessons.find((ls) => ls.id === q.lesson_id);
        return { ...(q as Quiz), lesson_title: l?.title, class_name: l?.class_name };
      });
    }
    if (supabase) {
      const { data: aData } = await supabase
        .from("quiz_attempts")
        .select("*, quizzes(title)")
        .eq("student_id", student.id)
        .order("submitted_at", { ascending: false })
        .limit(10);
      recentAttempts = (aData ?? []).map((a) => {
        const qz = Array.isArray(a.quizzes) ? a.quizzes[0] : a.quizzes;
        return { ...(a as QuizAttempt), quiz_title: qz?.title };
      });
    }
  } else {
    const db = getLocalDb();
    const lessonIds = lessons.map((l) => l.id);
    if (lessonIds.length > 0) {
      const placeholders = lessonIds.map(() => "?").join(",");
      const qRows = db
        .prepare(
          `SELECT * FROM quizzes WHERE lesson_id IN (${placeholders}) AND is_published = 1 ORDER BY created_at DESC`
        )
        .all(...lessonIds) as Array<
        Omit<Quiz, "allow_retry" | "is_published"> & {
          allow_retry: number;
          is_published: number;
        }
      >;
      availableQuizzes = qRows.map((q) => {
        const l = lessons.find((ls) => ls.id === q.lesson_id);
        return {
          ...q,
          allow_retry: Boolean(q.allow_retry),
          is_published: Boolean(q.is_published),
          lesson_title: l?.title,
          class_name: l?.class_name,
        };
      });
    }
    recentAttempts = db
      .prepare(
        `SELECT qa.*, q.title as quiz_title
         FROM quiz_attempts qa
         JOIN quizzes q ON q.id = qa.quiz_id
         WHERE qa.student_id = ?
         ORDER BY qa.submitted_at DESC
         LIMIT 10`
      )
      .all(student.id) as unknown as QuizAttempt[];
  }

  const avgScore =
    recentAttempts.length > 0
      ? Math.round(
          recentAttempts.reduce((s, a) => s + Number(a.percentage), 0) /
            recentAttempts.length
        )
      : null;

  return {
    classes,
    lessons,
    availableQuizzes,
    recentAttempts,
    avgScore,
    myReports: reports,
    myExplanations: explanations.filter((e) => e.student_id === student.id),
    approvedPeerExplanations: explanations.filter((e) => e.status === "approved"),
    myFeedbackCount: feedback.length,
    altExplanations,
    notifications,
  };
}
