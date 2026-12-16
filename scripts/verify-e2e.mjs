/**
 * UNDERSTOOD — End-to-End 23-Step MVP Workflow & RBAC Security Test Suite
 *
 * Tests against a running server (default: http://localhost:3000)
 */

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

class CookieClient {
  constructor(name) {
    this.name = name;
    this.cookies = new Map();
  }

  async req(path, opts = {}) {
    const cookieHeader = Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    const headers = {
      ...(opts.body && !(opts.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      ...(opts.headers || {}),
    };
    const res = await fetch(`${BASE}${path}`, {
      ...opts,
      headers,
      redirect: "manual",
    });

    const setCookies =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : [];
    for (const sc of setCookies) {
      const [kv] = sc.split(";");
      const eq = kv.indexOf("=");
      if (eq > 0) {
        const k = kv.slice(0, eq).trim();
        const v = kv.slice(eq + 1).trim();
        if (v === "") this.cookies.delete(k);
        else this.cookies.set(k, v);
      }
    }

    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // non-JSON response (e.g. CSV)
    }
    return { status: res.status, json, text };
  }
}

async function main() {
  const runId = Date.now();
  const teacherA = new CookieClient("TeacherA");
  const teacherB = new CookieClient("TeacherB");
  const student1 = new CookieClient("Student1");
  const student2 = new CookieClient("Student2");

  console.log("1. Health check...");
  const health = await teacherA.req("/api/health");
  assert(health.status === 200 && health.json.status === "ok", "Health endpoint failed");
  console.log(`   Mode: ${health.json.mode}`);

  console.log("2. Teacher A registration, logout, login...");
  const tEmail = `teacher.e2e.${runId}@understood.edu`;
  const tReg = await teacherA.req("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      full_name: "Ms. E2E Teacher",
      email: tEmail,
      password: "Password123!",
      role: "teacher",
      subject: "English",
    }),
  });
  assert(tReg.status === 201 && tReg.json.profile.role === "teacher", "Teacher registration failed");

  await teacherA.req("/api/auth/logout", { method: "POST" });
  const unauthCheck = await teacherA.req("/api/classes");
  assert(unauthCheck.status === 401, "Logged-out user should get 401 on /api/classes");

  const tLogin = await teacherA.req("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: tEmail, password: "Password123!" }),
  });
  assert(tLogin.status === 200 && tLogin.json.profile.email === tEmail, "Teacher login failed");

  console.log("3. Teacher A creates class & checks join code...");
  const clsRes = await teacherA.req("/api/classes", {
    method: "POST",
    body: JSON.stringify({
      name: `E2E Grammar Class ${runId}`,
      grade_level: "Grade 7",
      subject: "English Grammar",
    }),
  });
  assert(clsRes.status === 201 && clsRes.json.classroom.join_code.length >= 6, "Class creation failed");
  const classId = clsRes.json.classroom.id;
  const joinCode = clsRes.json.classroom.join_code;

  console.log("4. Teacher A creates 'Present Simple' lesson & quiz...");
  const lessonRes = await teacherA.req("/api/lessons", {
    method: "POST",
    body: JSON.stringify({
      class_id: classId,
      title: "Present Simple",
      description: "Daily routines and third-person singular -s/-es.",
      content: "Use base verbs with I/you/we/they and +s/+es with he/she/it. Drop -s after doesn't.",
      is_published: true,
      attachments: [],
    }),
  });
  assert(lessonRes.status === 201, "Lesson creation failed");
  const lessonId = lessonRes.json.lesson.id;

  const quizRes = await teacherA.req("/api/quizzes", {
    method: "POST",
    body: JSON.stringify({
      lesson_id: lessonId,
      title: "Present Simple E2E Quiz",
      description: "Test third-person rules",
      allow_retry: true,
      is_published: true,
      questions: [
        {
          question_text: "She ___ to school every day.",
          question_type: "multiple_choice",
          options: ["go", "goes", "going"],
          correct_answer: "goes",
          explanation: "He/she/it adds -es to go.",
          concept_tag: "third_person_es",
          points: 1,
        },
        {
          question_text: "He doesn't ___ coffee.",
          question_type: "multiple_choice",
          options: ["likes", "like", "liking"],
          correct_answer: "like",
          explanation: "Use base verb after doesn't.",
          concept_tag: "negative_does_not",
          points: 1,
        },
      ],
    }),
  });
  assert(quizRes.status === 201, "Quiz creation failed");
  const quizId = quizRes.json.quiz.id;

  console.log("5. Students 1 & 2 register & verify RBAC guards...");
  const s1Reg = await student1.req("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      full_name: "Student One E2E",
      email: `s1.e2e.${runId}@understood.edu`,
      password: "Password123!",
      role: "student",
      student_identifier: "E2E-001",
    }),
  });
  assert(s1Reg.status === 201, "Student 1 registration failed");

  const s2Reg = await student2.req("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      full_name: "Student Two E2E",
      email: `s2.e2e.${runId}@understood.edu`,
      password: "Password123!",
      role: "student",
    }),
  });
  assert(s2Reg.status === 201, "Student 2 registration failed");

  // RBAC: Student cannot access teacher endpoints
  const forbiddenCreate = await student1.req("/api/classes", {
    method: "POST",
    body: JSON.stringify({ name: "Hack", grade_level: "7", subject: "Math" }),
  });
  assert(forbiddenCreate.status === 403, "Student must get 403 on POST /api/classes");

  const forbiddenAnalytics = await student1.req("/api/teacher/analytics");
  assert(forbiddenAnalytics.status === 403, "Student must get 403 on /api/teacher/analytics");

  // RBAC: Protected page check
  const studentOnTeacherPage = await fetch(`${BASE}/teacher/dashboard`, {
    headers: {
      Cookie: Array.from(student1.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    },
    redirect: "manual",
  });
  assert(
    studentOnTeacherPage.status === 307 &&
      studentOnTeacherPage.headers.get("location")?.includes("/student/dashboard"),
    "Student accessing /teacher/dashboard must redirect to /student/dashboard"
  );

  console.log("6. Invalid join code rejection & valid enrollment...");
  const badJoin = await student1.req("/api/classes/join", {
    method: "POST",
    body: JSON.stringify({ join_code: "BAD999" }),
  });
  assert(badJoin.status === 404, "Invalid join code should return 404");

  const s1Join = await student1.req("/api/classes/join", {
    method: "POST",
    body: JSON.stringify({ join_code: joinCode }),
  });
  assert(s1Join.status === 200 && s1Join.json.classroom.id === classId, "Student 1 join failed");

  const s2Join = await student2.req("/api/classes/join", {
    method: "POST",
    body: JSON.stringify({ join_code: joinCode }),
  });
  assert(s2Join.status === 200, "Student 2 join failed");

  console.log("7. Student 1 studies lesson, checks understanding, and takes quiz (0/2)...");
  const lessonDetail = await student1.req(`/api/lessons/${lessonId}`);
  assert(lessonDetail.status === 200 && lessonDetail.json.quizzes.length === 1, "Lesson detail failed");

  const ucRes = await student1.req("/api/understanding-checks", {
    method: "POST",
    body: JSON.stringify({
      lesson_id: lessonId,
      understanding_level: "complete",
      timing: "before_quiz",
    }),
  });
  assert(ucRes.status === 201, "Understanding check failed");

  const quizGet = await student1.req(`/api/quizzes/${quizId}`);
  assert(quizGet.status === 200, "Quiz fetch failed");
  const qs = quizGet.json.questions;
  assert(qs[0].correct_answer === undefined, "Quiz fetch must not leak correct_answer to student");

  const wrongAnswers = { [qs[0].id]: "go", [qs[1].id]: "likes" };
  const attempt1 = await student1.req(`/api/quizzes/${quizId}/submit`, {
    method: "POST",
    body: JSON.stringify({ answers: wrongAnswers }),
  });
  assert(attempt1.status === 201 && attempt1.json.attempt.score === 0, "Auto-grading failed for 0/2");

  console.log("8. Student 1 submits difficulty report (and Student 2 cannot view it)...");
  const diffRes = await student1.req("/api/difficulties", {
    method: "POST",
    body: JSON.stringify({
      lesson_id: lessonId,
      difficulty_type: "cannot_apply_rule",
      description: "I still add -s after doesn't.",
    }),
  });
  assert(diffRes.status === 201, "Difficulty report failed");

  const s2Diffs = await student2.req("/api/difficulties");
  assert(
    s2Diffs.status === 200 && s2Diffs.json.reports.length === 0,
    "Student 2 must NOT see Student 1's private difficulty report!"
  );

  console.log("9. Student 1 submits peer explanation -> Teacher approves -> Student 2 votes helpful...");
  const expRes = await student1.req("/api/explanations", {
    method: "POST",
    body: JSON.stringify({
      lesson_id: lessonId,
      title: "Remember doesn't steals the S",
      content: "When doesn't is in the sentence, keep the main verb in its simple base form.",
      examples: "She doesn't like apples.",
      status: "pending_review",
    }),
  });
  assert(expRes.status === 201, "Explanation submit failed");
  const expId = expRes.json.explanation.id;

  // Before approval, Student 2 must NOT see it
  const s2ExpBefore = await student2.req("/api/explanations");
  assert(!s2ExpBefore.json.explanations.some((e) => e.id === expId), "Pending explanation leaked to classmate");

  const modRes = await teacherA.req(`/api/explanations/${expId}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "approved", moderation_notes: "Great mnemonic!" }),
  });
  assert(modRes.status === 200, "Teacher approval failed");

  const s2ExpAfter = await student2.req("/api/explanations");
  assert(s2ExpAfter.json.explanations.some((e) => e.id === expId), "Approved explanation not visible to classmate");

  const helpfulRes = await student2.req(`/api/explanations/${expId}/helpful`, { method: "POST" });
  assert(helpfulRes.status === 200 && helpfulRes.json.helpful_count === 1, "Helpful vote failed");

  console.log("10. Student 1 asks discussion questions -> Student 2 answers -> Student 1 submits feedback...");
  const q1Res = await student1.req("/api/discussions", {
    method: "POST",
    body: JSON.stringify({
      lesson_id: lessonId,
      title: "Why drop -s after doesn't?",
      content: "It feels weird to write doesn't like instead of doesn't likes.",
      concept_tag: "negative_does_not",
    }),
  });
  assert(q1Res.status === 201, "Discussion question failed");

  const ansRes = await student2.req(`/api/discussions/${q1Res.json.question.id}/answers`, {
    method: "POST",
    body: JSON.stringify({ content: "Does already carries the -es ending!" }),
  });
  assert(ansRes.status === 201, "Discussion answer failed");

  const fbRes = await student1.req("/api/feedback", {
    method: "POST",
    body: JSON.stringify({
      lesson_id: lessonId,
      clarity_rating: "a_little_difficult",
      preferred_learning_method: "additional_examples",
      teaching_speed: "sometimes",
      comments: "Need more doesn't examples.",
    }),
  });
  assert(fbRes.status === 201, "Feedback submit failed");

  console.log("11. Verify Rule-Based Engine generated Learning Alert & Teacher Analytics...");
  const analytics = await teacherA.req(`/api/teacher/analytics?classId=${classId}`);
  assert(analytics.status === 200, "Teacher analytics failed");
  assert(analytics.json.alerts.length >= 1, "Rule engine should generate learning alert for Student 1");
  assert(analytics.json.feedbackSummary.totalResponses === 1, "Feedback count mismatch");
  assert(!analytics.json.feedbackSummary.anonymousComments[0].student_id, "Feedback comments must remain anonymous");
  const alertId = analytics.json.alerts[0].id;

  console.log("12. Teacher publishes alternative explanation, Student 1 views, retries quiz (2/2), CSV export...");
  const altRes = await teacherA.req("/api/alternative-explanations", {
    method: "POST",
    body: JSON.stringify({
      lesson_id: lessonId,
      title: "Visual Doesn't Chart",
      content: "Does/Doesn't holds the -s so the verb stays clean.",
      examples: "He doesn't run. / Does he run?",
      practice_exercises: "She doesn't (play/plays) tennis.",
      media_type: "none",
      status: "published",
    }),
  });
  assert(altRes.status === 201, "Alt explanation creation failed");

  const viewRes = await student1.req(
    `/api/alternative-explanations/${altRes.json.alternativeExplanation.id}/view`,
    { method: "POST" }
  );
  assert(viewRes.status === 200 && viewRes.json.viewCount === 1, "Alt view tracking failed");

  const rightAnswers = { [qs[0].id]: "goes", [qs[1].id]: "like" };
  const attempt2 = await student1.req(`/api/quizzes/${quizId}/submit`, {
    method: "POST",
    body: JSON.stringify({ answers: rightAnswers }),
  });
  assert(attempt2.status === 201 && attempt2.json.attempt.score === 2, "Retry auto-grading failed for 2/2");

  const recheck = await teacherA.req(`/api/teacher/alerts/${alertId}/recheck`, { method: "POST" });
  assert(recheck.status === 200, "Alert recheck failed");

  const csvRes = await teacherA.req(`/api/teacher/reports/csv?classId=${classId}`);
  assert(csvRes.status === 200 && csvRes.text.includes("Student One E2E"), "CSV report export failed");

  console.log("13. Cross-teacher isolation check...");
  await teacherB.req("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      full_name: "Unrelated Teacher B",
      email: `teacherb.e2e.${runId}@understood.edu`,
      password: "Password123!",
      role: "teacher",
    }),
  });
  const crossAccess = await teacherB.req(`/api/classes/${classId}`);
  assert(crossAccess.status === 403, "Unrelated Teacher B must get 403 accessing Teacher A's class");

  console.log("ALL 13 END-TO-END & SECURITY CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
