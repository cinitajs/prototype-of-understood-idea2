import { z } from "zod";

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  role: z.enum(["student", "teacher"]),
  student_identifier: z.string().trim().max(50).optional().or(z.literal("")),
  subject: z.string().trim().max(80).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const resetPasswordRequestSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
});

export const resetPasswordConfirmSchema = z.object({
  token: z.string().min(1).optional(),
  password: z.string().min(8, "New password must be at least 8 characters"),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(100),
  student_identifier: z.string().trim().max(50).optional().nullable(),
  subject: z.string().trim().max(80).optional().nullable(),
});

export const classSchema = z.object({
  name: z.string().trim().min(2, "Class name is required").max(120),
  grade_level: z.string().trim().min(1, "Grade level is required").max(60),
  subject: z.string().trim().min(2, "Subject is required").max(80),
});

export const joinClassSchema = z.object({
  join_code: z
    .string()
    .trim()
    .min(4, "Enter a valid class join code")
    .max(20)
    .transform((v) => v.toUpperCase()),
});

export const lessonSchema = z.object({
  class_id: z.string().min(1, "Please select a class"),
  title: z.string().trim().min(2, "Lesson title is required").max(160),
  description: z.string().trim().max(500).default(""),
  content: z.string().trim().min(10, "Lesson content must be at least 10 characters"),
  is_published: z.boolean().default(false),
  attachments: z
    .array(
      z.object({
        name: z.string(),
        url: z.string(),
        type: z.string(),
        size: z.number(),
      })
    )
    .default([]),
});

export const questionInputSchema = z.object({
  question_text: z.string().trim().min(3, "Question text is required"),
  question_type: z.enum(["multiple_choice", "true_false"]).default("multiple_choice"),
  options: z.array(z.string().trim().min(1)).min(2, "Provide at least 2 answer options"),
  correct_answer: z.string().trim().min(1, "Select the correct answer"),
  explanation: z.string().trim().default(""),
  concept_tag: z.string().trim().default(""),
  points: z.coerce.number().int().min(1).max(20).default(1),
});

export const quizSchema = z.object({
  lesson_id: z.string().min(1, "Please select a lesson"),
  title: z.string().trim().min(2, "Quiz title is required").max(160),
  description: z.string().trim().max(500).default(""),
  allow_retry: z.boolean().default(true),
  is_published: z.boolean().default(true),
  questions: z.array(questionInputSchema).min(1, "Add at least one question"),
});

export const quizSubmissionSchema = z.object({
  quiz_id: z.string().min(1),
  answers: z.record(z.string(), z.string()),
  understanding_before: z.enum(["complete", "mostly", "little", "none"]).optional(),
  understanding_after: z.enum(["complete", "mostly", "little", "none"]).optional(),
});

export const understandingCheckSchema = z.object({
  lesson_id: z.string().min(1, "Please select a lesson"),
  understanding_level: z.enum(["complete", "mostly", "little", "none"]),
  timing: z.enum(["before_quiz", "after_quiz", "lesson_check"]).default("lesson_check"),
});

export const difficultyReportSchema = z.object({
  lesson_id: z.string().min(1, "Please select a lesson"),
  difficulty_type: z.enum([
    "main_idea",
    "teacher_example",
    "partial_understanding",
    "cannot_apply_rule",
    "need_more_examples",
  ]),
  description: z.string().trim().max(2000).default(""),
});

export const difficultyResponseSchema = z.object({
  status: z.enum(["pending", "reviewed", "resolved"]),
  teacher_response: z.string().trim().min(2, "Please write a helpful response").max(2000),
});

export const explanationSchema = z.object({
  lesson_id: z.string().min(1, "Please select a lesson"),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(160),
  content: z.string().trim().min(15, "Explanation must be at least 15 characters"),
  examples: z.string().trim().max(3000).default(""),
  image_url: z.string().optional().nullable(),
  audio_url: z.string().optional().nullable(),
  status: z.enum(["draft", "pending_review"]).default("pending_review"),
});

export const moderationSchema = z.object({
  status: z.enum(["approved", "rejected", "needs_revision"]),
  moderation_notes: z.string().trim().max(1000).default(""),
});

export const discussionQuestionSchema = z.object({
  lesson_id: z.string().min(1, "Please select a lesson"),
  title: z.string().trim().min(4, "Question title must be at least 4 characters").max(180),
  content: z.string().trim().min(8, "Please provide context for your question").max(3000),
  concept_tag: z.string().trim().max(80).default(""),
});

export const discussionAnswerSchema = z.object({
  question_id: z.string().min(1),
  parent_answer_id: z.string().optional().nullable(),
  content: z.string().trim().min(2, "Answer cannot be empty").max(3000),
  is_teacher_correction: z.boolean().optional(),
});

export const lessonFeedbackSchema = z.object({
  lesson_id: z.string().min(1, "Please select a lesson"),
  clarity_rating: z.enum(["very_clear", "clear", "a_little_difficult", "difficult"]),
  preferred_learning_method: z.enum([
    "additional_examples",
    "slower_explanations",
    "images_and_videos",
    "group_activities",
    "more_exercises",
  ]),
  teaching_speed: z.enum(["yes", "no", "sometimes"]),
  comments: z.string().trim().max(1500).default(""),
});

export const alternativeExplanationSchema = z.object({
  lesson_id: z.string().min(1, "Please select a lesson"),
  title: z.string().trim().min(3, "Title is required").max(160),
  content: z.string().trim().min(15, "Explanation content is required"),
  examples: z.string().trim().max(4000).default(""),
  practice_exercises: z.string().trim().max(4000).default(""),
  media_url: z.string().optional().nullable(),
  media_type: z.enum(["none", "image", "video", "audio"]).default("none"),
  status: z.enum(["draft", "published"]).default("published"),
});

export const alertActionSchema = z.object({
  status: z.enum(["active", "reviewed", "dismissed", "resolved"]),
  teacher_intervention_notes: z.string().trim().max(2000).optional(),
});

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/webm",
  "audio/ogg",
  "video/mp4",
  "video/webm",
]);
