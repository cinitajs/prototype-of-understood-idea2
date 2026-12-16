import { QuizRunnerClient } from "@/components/student/quiz-runner-client";
import { requireProfile } from "@/lib/auth/session";
import { getQuizForTaking } from "@/lib/backend/lessons-quizzes-service";

export default async function StudentQuizPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireProfile("student");
  const { id } = await params;

  const data = await getQuizForTaking(profile, id);

  return (
    <QuizRunnerClient
      quiz={data.quiz}
      lessonTitle={data.lessonTitle}
      questions={data.questions}
      initialAttempts={data.attempts}
    />
  );
}
