export type UserRole = "student" | "teacher";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  student_identifier?: string | null;
  subject?: string | null;
  avatar_url?: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface ClassRoom {
  id: string;
  teacher_id: string;
  name: string;
  grade_level: string;
  subject: string;
  join_code: string;
  is_archived: boolean;
  is_demo: boolean;
  created_at: string;
  teacher_name?: string;
  student_count?: number;
  lesson_count?: number;
}

export interface ClassMember {
  id: string;
  class_id: string;
  student_id: string;
  joined_at: string;
  status: "active" | "removed" | "left";
  student?: Profile;
}

export interface LessonAttachment {
  name: string;
  url: string;
  type: string;
  size: number;
}

export interface Lesson {
  id: string;
  class_id: string;
  title: string;
  description: string;
  content: string;
  attachments: LessonAttachment[];
  is_published: boolean;
  created_at: string;
  updated_at: string;
  class_name?: string;
}

export interface Quiz {
  id: string;
  lesson_id: string;
  title: string;
  description: string;
  allow_retry: boolean;
  is_published: boolean;
  created_at: string;
  question_count?: number;
}

export interface Question {
  id: string;
  quiz_id: string;
  question_text: string;
  question_type: "multiple_choice" | "true_false";
  options: string[];
  correct_answer: string;
  explanation: string;
  concept_tag: string;
  points: number;
  order_index: number;
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  student_id: string;
  score: number;
  total_points: number;
  percentage: number;
  submitted_at: string;
  quiz_title?: string;
  student_name?: string;
  answers?: QuizAnswerDetail[];
}

export interface QuizAnswerDetail {
  id: string;
  attempt_id: string;
  question_id: string;
  answer: string;
  is_correct: boolean;
  question_text?: string;
  correct_answer?: string;
  explanation?: string;
  concept_tag?: string;
  points?: number;
}

export type UnderstandingLevel = "complete" | "mostly" | "little" | "none";

export interface UnderstandingCheck {
  id: string;
  student_id: string;
  lesson_id: string;
  understanding_level: UnderstandingLevel;
  timing: "before_quiz" | "after_quiz" | "lesson_check";
  created_at: string;
  student_name?: string;
  lesson_title?: string;
}

export type DifficultyType =
  | "main_idea"
  | "teacher_example"
  | "partial_understanding"
  | "cannot_apply_rule"
  | "need_more_examples";

export interface DifficultyReport {
  id: string;
  student_id: string;
  lesson_id: string;
  difficulty_type: DifficultyType;
  description: string;
  teacher_response?: string | null;
  responded_at?: string | null;
  status: "pending" | "reviewed" | "resolved";
  created_at: string;
  student_name?: string;
  lesson_title?: string;
  class_name?: string;
}

export type ExplanationStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "rejected"
  | "needs_revision";

export interface PeerExplanation {
  id: string;
  student_id: string;
  lesson_id: string;
  title: string;
  content: string;
  examples: string;
  image_url?: string | null;
  audio_url?: string | null;
  status: ExplanationStatus;
  moderation_notes?: string | null;
  helpful_count: number;
  created_at: string;
  updated_at: string;
  author_name?: string;
  lesson_title?: string;
  class_name?: string;
  user_voted?: boolean;
  comments?: ExplanationComment[];
}

export interface ExplanationComment {
  id: string;
  explanation_id: string;
  user_id: string;
  author_name?: string;
  author_role?: UserRole;
  content: string;
  created_at: string;
}

export interface DiscussionQuestion {
  id: string;
  student_id: string;
  lesson_id: string;
  title: string;
  content: string;
  concept_tag: string;
  is_moderated: boolean;
  created_at: string;
  author_name?: string;
  lesson_title?: string;
  class_name?: string;
  answers?: DiscussionAnswer[];
}

export interface DiscussionAnswer {
  id: string;
  question_id: string;
  student_id: string;
  parent_answer_id?: string | null;
  content: string;
  is_highlighted: boolean;
  is_teacher_correction: boolean;
  is_moderated: boolean;
  helpful_count: number;
  created_at: string;
  author_name?: string;
  author_role?: UserRole;
  user_voted?: boolean;
}

export type ClarityRating =
  | "very_clear"
  | "clear"
  | "a_little_difficult"
  | "difficult";

export type PreferredLearningMethod =
  | "additional_examples"
  | "slower_explanations"
  | "images_and_videos"
  | "group_activities"
  | "more_exercises";

export type TeachingSpeed = "yes" | "no" | "sometimes";

export interface LessonFeedback {
  id: string;
  student_id: string;
  lesson_id: string;
  clarity_rating: ClarityRating;
  preferred_learning_method: PreferredLearningMethod;
  teaching_speed: TeachingSpeed;
  comments: string;
  created_at: string;
  lesson_title?: string;
}

export interface AlternativeExplanation {
  id: string;
  teacher_id: string;
  lesson_id: string;
  title: string;
  content: string;
  examples: string;
  practice_exercises: string;
  media_url?: string | null;
  media_type: "none" | "image" | "video" | "audio";
  status: "draft" | "published";
  view_count: number;
  created_at: string;
  lesson_title?: string;
  class_name?: string;
  teacher_name?: string;
}

export interface AlertEvidenceItem {
  ruleId: string;
  label: string;
  detail: string;
  count: number;
}

export interface LearningAlert {
  id: string;
  student_id: string;
  lesson_id: string;
  alert_type: string;
  title: string;
  severity: "low" | "medium" | "high";
  evidence: AlertEvidenceItem[];
  recommendation: string;
  teacher_intervention_notes?: string | null;
  status: "active" | "reviewed" | "dismissed" | "resolved";
  created_at: string;
  updated_at: string;
  student_name?: string;
  student_email?: string;
  lesson_title?: string;
  class_name?: string;
  class_id?: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  link?: string | null;
  is_read: boolean;
  created_at: string;
}
