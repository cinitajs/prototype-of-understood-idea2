import crypto from "node:crypto";
import {
  evaluateStudentLessonSignals,
  type StudentLessonSignals,
} from "@/lib/analysis/rule-engine";
import { createNotifications } from "@/lib/backend/helpers";
import { getLocalDb } from "@/lib/local-db/sqlite";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  DifficultyReport,
  DiscussionQuestion,
  LessonFeedback,
  UnderstandingCheck,
} from "@/types/domain";

/**
 * Re-evaluates all transparent rule-based signals for a given student & lesson,
 * creating or updating a learning alert in the database if multiple indicators converge.
 */
export async function runLearningAnalysisForStudentLesson(
  studentId: string,
  lessonId: string
) {
  if (isSupabaseConfigured()) {
    const client = createSupabaseAdminClient() ?? (await createSupabaseServerClient());
    if (!client) return null;

    const { data: student } = await client
      .from("profiles")
      .select("id, full_name")
      .eq("id", studentId)
      .single();
    const { data: lesson } = await client
      .from("lessons")
      .select("id, title, class_id, classes!inner(teacher_id)")
      .eq("id", lessonId)
      .single();
    if (!student || !lesson) return null;
    const cls = Array.isArray(lesson.classes) ? lesson.classes[0] : lesson.classes;

    const { data: quizzes } = await client
      .from("quizzes")
      .select("id")
      .eq("lesson_id", lessonId);
    const quizIds = (quizzes ?? []).map((q) => q.id);

    const attemptsFormatted: StudentLessonSignals["attempts"] = [];
    if (quizIds.length > 0) {
      const { data: attempts } = await client
        .from("quiz_attempts")
        .select("id, percentage, submitted_at")
        .eq("student_id", studentId)
        .in("quiz_id", quizIds)
        .order("submitted_at", { ascending: false });

      for (const att of attempts ?? []) {
        const { data: wrongAns } = await client
          .from("quiz_answers")
          .select("is_correct, questions(concept_tag)")
          .eq("attempt_id", att.id)
          .eq("is_correct", false);

        attemptsFormatted.push({
          attemptId: att.id,
          percentage: Number(att.percentage),
          submittedAt: att.submitted_at,
          incorrectCount: (wrongAns ?? []).length,
          incorrectConcepts: (wrongAns ?? []).map((w) => {
            const q = Array.isArray(w.questions) ? w.questions[0] : w.questions;
            return q?.concept_tag || "";
          }),
        });
      }
    }

    const { data: checks } = await client
      .from("understanding_checks")
      .select("*")
      .eq("student_id", studentId)
      .eq("lesson_id", lessonId)
      .order("created_at", { ascending: false });

    const { data: reports } = await client
      .from("difficulty_reports")
      .select("*")
      .eq("student_id", studentId)
      .eq("lesson_id", lessonId)
      .order("created_at", { ascending: false });

    const { data: questions } = await client
      .from("discussion_questions")
      .select("*")
      .eq("student_id", studentId)
      .eq("lesson_id", lessonId);

    const { data: feedback } = await client
      .from("lesson_feedback")
      .select("*")
      .eq("student_id", studentId)
      .eq("lesson_id", lessonId);

    const result = evaluateStudentLessonSignals({
      studentId,
      studentName: student.full_name,
      lessonId,
      lessonTitle: lesson.title,
      attempts: attemptsFormatted,
      understandingChecks: (checks ?? []) as UnderstandingCheck[],
      difficultyReports: (reports ?? []) as DifficultyReport[],
      discussionQuestions: (questions ?? []) as DiscussionQuestion[],
      feedbackEntries: (feedback ?? []) as LessonFeedback[],
    });

    if (!result.shouldAlert) return null;

    const { data: existingAlert } = await client
      .from("learning_alerts")
      .select("id, status")
      .eq("student_id", studentId)
      .eq("lesson_id", lessonId)
      .in("status", ["active", "reviewed"])
      .maybeSingle();

    const now = new Date().toISOString();
    if (existingAlert) {
      await client
        .from("learning_alerts")
        .update({
          alert_type: result.alertType,
          title: result.title,
          severity: result.severity,
          evidence: result.evidence,
          recommendation: result.recommendation,
          updated_at: now,
        })
        .eq("id", existingAlert.id);
    } else {
      await client.from("learning_alerts").insert({
        student_id: studentId,
        lesson_id: lessonId,
        alert_type: result.alertType,
        title: result.title,
        severity: result.severity,
        evidence: result.evidence,
        recommendation: result.recommendation,
        status: "active",
        created_at: now,
        updated_at: now,
      });

      if (cls?.teacher_id) {
        await createNotifications([
          {
            userId: cls.teacher_id,
            title: "Learning alert generated",
            message: `${result.title} for ${student.full_name}.`,
            link: `/teacher/students?student=${studentId}`,
          },
        ]);
      }
    }
    return result;
  }

  const db = getLocalDb();
  const student = db
    .prepare("SELECT id, full_name FROM profiles WHERE id = ?")
    .get(studentId) as { id: string; full_name: string } | undefined;
  const lesson = db
    .prepare(
      `SELECT l.id, l.title, c.teacher_id
       FROM lessons l
       JOIN classes c ON c.id = l.class_id
       WHERE l.id = ?`
    )
    .get(lessonId) as { id: string; title: string; teacher_id: string } | undefined;

  if (!student || !lesson) return null;

  const attemptRows = db
    .prepare(
      `SELECT qa.id as attemptId, qa.percentage, qa.submitted_at as submittedAt
       FROM quiz_attempts qa
       JOIN quizzes q ON q.id = qa.quiz_id
       WHERE qa.student_id = ? AND q.lesson_id = ?
       ORDER BY qa.submitted_at DESC`
    )
    .all(studentId, lessonId) as Array<{
    attemptId: string;
    percentage: number;
    submittedAt: string;
  }>;

  const attemptsFormatted: StudentLessonSignals["attempts"] = attemptRows.map((att) => {
    const wrong = db
      .prepare(
        `SELECT qu.concept_tag
         FROM quiz_answers qans
         JOIN questions qu ON qu.id = qans.question_id
         WHERE qans.attempt_id = ? AND qans.is_correct = 0`
      )
      .all(att.attemptId) as Array<{ concept_tag: string }>;
    return {
      attemptId: att.attemptId,
      percentage: Number(att.percentage),
      submittedAt: att.submittedAt,
      incorrectCount: wrong.length,
      incorrectConcepts: wrong.map((w) => w.concept_tag || ""),
    };
  });

  const checks = db
    .prepare(
      "SELECT * FROM understanding_checks WHERE student_id = ? AND lesson_id = ? ORDER BY created_at DESC"
    )
    .all(studentId, lessonId) as unknown as UnderstandingCheck[];

  const reports = db
    .prepare(
      "SELECT * FROM difficulty_reports WHERE student_id = ? AND lesson_id = ? ORDER BY created_at DESC"
    )
    .all(studentId, lessonId) as unknown as DifficultyReport[];

  const questions = db
    .prepare(
      "SELECT * FROM discussion_questions WHERE student_id = ? AND lesson_id = ?"
    )
    .all(studentId, lessonId) as unknown as DiscussionQuestion[];

  const feedback = db
    .prepare(
      "SELECT * FROM lesson_feedback WHERE student_id = ? AND lesson_id = ?"
    )
    .all(studentId, lessonId) as unknown as LessonFeedback[];

  const result = evaluateStudentLessonSignals({
    studentId,
    studentName: student.full_name,
    lessonId,
    lessonTitle: lesson.title,
    attempts: attemptsFormatted,
    understandingChecks: checks,
    difficultyReports: reports,
    discussionQuestions: questions,
    feedbackEntries: feedback,
  });

  if (!result.shouldAlert) return null;

  const existingAlert = db
    .prepare(
      "SELECT id FROM learning_alerts WHERE student_id = ? AND lesson_id = ? AND status IN ('active', 'reviewed')"
    )
    .get(studentId, lessonId) as { id: string } | undefined;

  const now = new Date().toISOString();
  if (existingAlert) {
    db.prepare(
      `UPDATE learning_alerts
       SET alert_type = ?, title = ?, severity = ?, evidence = ?, recommendation = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      result.alertType,
      result.title,
      result.severity,
      JSON.stringify(result.evidence),
      result.recommendation,
      now,
      existingAlert.id
    );
  } else {
    db.prepare(
      `INSERT INTO learning_alerts (id, student_id, lesson_id, alert_type, title, severity, evidence, recommendation, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
    ).run(
      crypto.randomUUID(),
      studentId,
      lessonId,
      result.alertType,
      result.title,
      result.severity,
      JSON.stringify(result.evidence),
      result.recommendation,
      now,
      now
    );

    await createNotifications([
      {
        userId: lesson.teacher_id,
        title: "Learning alert generated",
        message: `${result.title} for ${student.full_name}.`,
        link: `/teacher/students?student=${studentId}`,
      },
    ]);
  }

  return result;
}
