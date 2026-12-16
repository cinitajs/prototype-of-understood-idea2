import type {
  AlertEvidenceItem,
  DifficultyReport,
  DiscussionQuestion,
  LessonFeedback,
  QuizAttempt,
  UnderstandingCheck,
} from "@/types/domain";

export interface RuleEngineConfig {
  minIncorrectAnswersForSignal: number;
  lowQuizPercentageThreshold: number;
  minQuestionsForRepeatSignal: number;
  minReportsForRepeatSignal: number;
  minIndicatorsToTriggerAlert: number;
}

export const DEFAULT_RULE_CONFIG: RuleEngineConfig = {
  minIncorrectAnswersForSignal: 2,
  lowQuizPercentageThreshold: 65,
  minQuestionsForRepeatSignal: 2,
  minReportsForRepeatSignal: 2,
  minIndicatorsToTriggerAlert: 2,
};

export interface StudentLessonSignals {
  studentId: string;
  studentName: string;
  lessonId: string;
  lessonTitle: string;
  attempts: Array<{
    attemptId: string;
    percentage: number;
    submittedAt: string;
    incorrectCount: number;
    incorrectConcepts: string[];
  }>;
  understandingChecks: UnderstandingCheck[];
  difficultyReports: DifficultyReport[];
  discussionQuestions: DiscussionQuestion[];
  feedbackEntries: LessonFeedback[];
}

export interface EvaluatedAlertCandidate {
  shouldAlert: boolean;
  alertType: string;
  title: string;
  severity: "low" | "medium" | "high";
  evidence: AlertEvidenceItem[];
  recommendation: string;
}

/**
 * Transparent, configurable rule-based learning analysis engine.
 * Never diagnoses learners and never flags based on a single isolated mistake.
 * Requires multiple converging indicators across attempts and interactions.
 */
export function evaluateStudentLessonSignals(
  signals: StudentLessonSignals,
  config: RuleEngineConfig = DEFAULT_RULE_CONFIG
): EvaluatedAlertCandidate {
  const evidence: AlertEvidenceItem[] = [];
  const recommendationParts: string[] = [];

  const totalIncorrectAnswers = signals.attempts.reduce(
    (sum, a) => sum + a.incorrectCount,
    0
  );
  const avgQuizPct =
    signals.attempts.length > 0
      ? signals.attempts.reduce((sum, a) => sum + a.percentage, 0) /
        signals.attempts.length
      : null;

  // Rule 1: Repeated incorrect answers across attempts (>= 2)
  if (totalIncorrectAnswers >= config.minIncorrectAnswersForSignal) {
    const conceptCounts = new Map<string, number>();
    for (const a of signals.attempts) {
      for (const c of a.incorrectConcepts) {
        const key = c || "general concept";
        conceptCounts.set(key, (conceptCounts.get(key) ?? 0) + 1);
      }
    }
    const topConcept =
      Array.from(conceptCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ??
      signals.lessonTitle;

    evidence.push({
      ruleId: "RULE_REPEATED_INCORRECT",
      label: "Repeated incorrect answers",
      detail: `${totalIncorrectAnswers} incorrect answers across ${signals.attempts.length} quiz attempt(s), concentrated around "${topConcept}".`,
      count: totalIncorrectAnswers,
    });
    recommendationParts.push(
      `Review the core rule in "${signals.lessonTitle}" and assign a short targeted practice exercise.`
    );
  }

  // Rule 2: Contradiction between high self-reported understanding and low quiz performance
  const latestCheck = signals.understandingChecks[0];
  const reportedHigh =
    latestCheck &&
    (latestCheck.understanding_level === "complete" ||
      latestCheck.understanding_level === "mostly");

  if (
    reportedHigh &&
    avgQuizPct !== null &&
    avgQuizPct < config.lowQuizPercentageThreshold &&
    totalIncorrectAnswers >= 2
  ) {
    evidence.push({
      ruleId: "RULE_UNDERSTANDING_CONTRADICTION",
      label: "Self-assessment vs. quiz mismatch",
      detail: `Student reported "${latestCheck.understanding_level === "complete" ? "I understand completely" : "I understand most of it"}", while average quiz score is ${Math.round(avgQuizPct)}%.`,
      count: 1,
    });
    recommendationParts.push(
      "Hold a brief 1-on-1 check-in to uncover hidden misconceptions before moving forward."
    );
  }

  // Rule 3: Low self-reported understanding
  const lowChecks = signals.understandingChecks.filter(
    (c) => c.understanding_level === "little" || c.understanding_level === "none"
  );
  if (lowChecks.length >= 1) {
    evidence.push({
      ruleId: "RULE_LOW_SELF_UNDERSTANDING",
      label: "Low self-reported confidence",
      detail: `Student indicated "${lowChecks[0].understanding_level === "none" ? "I don't understand" : "I understand a little"}" in ${lowChecks.length} check-in(s).`,
      count: lowChecks.length,
    });
    recommendationParts.push("Check understanding again after guided review.");
  }

  // Rule 4: Difficulty reports & requests for examples/application help
  if (signals.difficultyReports.length > 0) {
    const requestedExamples = signals.difficultyReports.some(
      (r) =>
        r.difficulty_type === "need_more_examples" ||
        r.difficulty_type === "cannot_apply_rule"
    );
    evidence.push({
      ruleId: "RULE_DIFFICULTY_REPORTS",
      label:
        signals.difficultyReports.length >= config.minReportsForRepeatSignal
          ? "Multiple difficulty reports"
          : "Difficulty report submitted",
      detail: `${signals.difficultyReports.length} report(s) submitted (${signals.difficultyReports.map((r) => r.difficulty_type.replaceAll("_", " ")).join(", ")}).`,
      count: signals.difficultyReports.length,
    });
    if (requestedExamples) {
      recommendationParts.push(
        "Provide additional step-by-step worked examples and publish an alternative explanation."
      );
    }
  }

  // Rule 5: Repeated discussion questions on the same lesson
  if (signals.discussionQuestions.length >= config.minQuestionsForRepeatSignal) {
    evidence.push({
      ruleId: "RULE_REPEATED_QUESTIONS",
      label: "Multiple related questions",
      detail: `Student asked ${signals.discussionQuestions.length} discussion questions related to "${signals.lessonTitle}".`,
      count: signals.discussionQuestions.length,
    });
    recommendationParts.push(
      "Address recurring questions directly or highlight a peer explanation in class."
    );
  } else if (
    signals.discussionQuestions.length === 1 &&
    evidence.length >= 1
  ) {
    evidence.push({
      ruleId: "RULE_RELATED_QUESTION",
      label: "Follow-up question asked",
      detail: `Asked "${signals.discussionQuestions[0].title}" in Let's Collaborate.`,
      count: 1,
    });
  }

  // Rule 6: Lesson feedback indicating difficulty or pace too fast
  const hardFeedback = signals.feedbackEntries.filter(
    (f) =>
      f.clarity_rating === "difficult" ||
      f.clarity_rating === "a_little_difficult" ||
      f.teaching_speed === "yes"
  );
  if (hardFeedback.length >= 1 && evidence.length >= 1) {
    evidence.push({
      ruleId: "RULE_FEEDBACK_SIGNAL",
      label: "Lesson clarity/pace feedback",
      detail: `Indicated lesson clarity was "${hardFeedback[0].clarity_rating.replaceAll("_", " ")}" and requested "${hardFeedback[0].preferred_learning_method.replaceAll("_", " ")}".`,
      count: hardFeedback.length,
    });
  }

  // Require multiple converging indicators so one isolated mistake never triggers an alert
  const hasMultipleIndicators =
    evidence.length >= config.minIndicatorsToTriggerAlert;
  const hasSevereRepeat =
    signals.difficultyReports.length >= config.minReportsForRepeatSignal ||
    (totalIncorrectAnswers >= 3 && signals.attempts.length >= 2);

  const shouldAlert = hasMultipleIndicators || hasSevereRepeat;

  const severity: "low" | "medium" | "high" =
    evidence.length >= 3 || (reportedHigh && totalIncorrectAnswers >= 3)
      ? "high"
      : evidence.length >= 2
      ? "medium"
      : "low";

  const alertType =
    reportedHigh && totalIncorrectAnswers >= 2
      ? "comprehension_mismatch"
      : totalIncorrectAnswers >= 2
      ? "repeated_mistakes"
      : "sustained_difficulty";

  const uniqueRecommendations = Array.from(new Set(recommendationParts));
  const recommendation =
    uniqueRecommendations.length > 0
      ? `${uniqueRecommendations.join(" ")} (Recommendation based on classroom activity — not a formal diagnosis.)`
      : "Provide additional worked examples, review the concept together, and recheck understanding.";

  return {
    shouldAlert,
    alertType,
    title: `Possible difficulty detected: ${signals.lessonTitle}`,
    severity,
    evidence,
    recommendation,
  };
}
