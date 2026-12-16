-- ==============================================================================
-- UNDERSTOOD Educational SaaS Platform — Row Level Security (RLS) Policies
-- ==============================================================================

-- Helper functions (SECURITY DEFINER to avoid recursive RLS lookups)
CREATE OR REPLACE FUNCTION public.is_teacher_of_class(p_class_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.classes c
    WHERE c.id = p_class_id AND c.teacher_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_active_member_of_class(p_class_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.class_members cm
    WHERE cm.class_id = p_class_id
      AND cm.student_id = auth.uid()
      AND cm.status = 'active'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.can_access_lesson(p_lesson_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.classes c ON c.id = l.class_id
    WHERE l.id = p_lesson_id
      AND (
        c.teacher_id = auth.uid()
        OR (
          l.is_published = TRUE
          AND EXISTS (
            SELECT 1 FROM public.class_members cm
            WHERE cm.class_id = c.id AND cm.student_id = auth.uid() AND cm.status = 'active'
          )
        )
      )
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_teacher_of_lesson(p_lesson_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.classes c ON c.id = l.class_id
    WHERE l.id = p_lesson_id AND c.teacher_id = auth.uid()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Secure join-by-code RPC so students cannot browse all private classes
CREATE OR REPLACE FUNCTION public.join_class_by_code(p_join_code TEXT)
RETURNS UUID AS $$
DECLARE
  v_class_id UUID;
  v_role TEXT;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
  IF v_role <> 'student' THEN
    RAISE EXCEPTION 'Only students can join classes.';
  END IF;

  SELECT id INTO v_class_id
  FROM public.classes
  WHERE upper(trim(join_code)) = upper(trim(p_join_code))
    AND is_archived = FALSE
  LIMIT 1;

  IF v_class_id IS NULL THEN
    RAISE EXCEPTION 'Invalid or archived class join code.';
  END IF;

  INSERT INTO public.class_members (class_id, student_id, status)
  VALUES (v_class_id, auth.uid(), 'active')
  ON CONFLICT (class_id, student_id)
  DO UPDATE SET status = 'active', joined_at = NOW();

  RETURN v_class_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.understanding_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.difficulty_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.explanations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.explanation_helpful_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.explanation_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_helpful_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alternative_explanations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alternative_explanation_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- PROFILES: Own profile + teachers can see their enrolled students + classmates can see display names for approved public posts
CREATE POLICY "profiles_select_scoped" ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.class_members cm
      JOIN public.classes c ON c.id = cm.class_id
      WHERE cm.student_id = profiles.id AND c.teacher_id = auth.uid() AND cm.status = 'active'
    )
    OR EXISTS (
      SELECT 1 FROM public.class_members cm1
      JOIN public.class_members cm2 ON cm1.class_id = cm2.class_id
      WHERE cm1.student_id = auth.uid() AND cm2.student_id = profiles.id
        AND cm1.status = 'active' AND cm2.status = 'active'
    )
    OR EXISTS (
      SELECT 1 FROM public.class_members cm
      JOIN public.classes c ON c.id = cm.class_id
      WHERE cm.student_id = auth.uid() AND c.teacher_id = profiles.id AND cm.status = 'active'
    )
  );

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- CLASSES
CREATE POLICY "classes_select_own_or_enrolled" ON public.classes
  FOR SELECT USING (
    teacher_id = auth.uid() OR public.is_active_member_of_class(id)
  );

CREATE POLICY "classes_insert_teacher" ON public.classes
  FOR INSERT WITH CHECK (
    teacher_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'teacher')
  );

CREATE POLICY "classes_update_teacher" ON public.classes
  FOR UPDATE USING (teacher_id = auth.uid()) WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "classes_delete_teacher" ON public.classes
  FOR DELETE USING (teacher_id = auth.uid());

-- CLASS_MEMBERS
CREATE POLICY "class_members_select_scoped" ON public.class_members
  FOR SELECT USING (
    student_id = auth.uid() OR public.is_teacher_of_class(class_id)
  );

CREATE POLICY "class_members_update_scoped" ON public.class_members
  FOR UPDATE USING (
    student_id = auth.uid() OR public.is_teacher_of_class(class_id)
  );

-- LESSONS
CREATE POLICY "lessons_select_scoped" ON public.lessons
  FOR SELECT USING (
    public.is_teacher_of_class(class_id)
    OR (is_published = TRUE AND public.is_active_member_of_class(class_id))
  );

CREATE POLICY "lessons_insert_teacher" ON public.lessons
  FOR INSERT WITH CHECK (public.is_teacher_of_class(class_id));

CREATE POLICY "lessons_update_teacher" ON public.lessons
  FOR UPDATE USING (public.is_teacher_of_class(class_id));

CREATE POLICY "lessons_delete_teacher" ON public.lessons
  FOR DELETE USING (public.is_teacher_of_class(class_id));

-- QUIZZES & QUESTIONS
CREATE POLICY "quizzes_select_scoped" ON public.quizzes
  FOR SELECT USING (
    public.is_teacher_of_lesson(lesson_id)
    OR (is_published = TRUE AND public.can_access_lesson(lesson_id))
  );

CREATE POLICY "quizzes_manage_teacher" ON public.quizzes
  FOR ALL USING (public.is_teacher_of_lesson(lesson_id))
  WITH CHECK (public.is_teacher_of_lesson(lesson_id));

CREATE POLICY "questions_select_scoped" ON public.questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.quizzes q
      WHERE q.id = questions.quiz_id
        AND (public.is_teacher_of_lesson(q.lesson_id) OR (q.is_published = TRUE AND public.can_access_lesson(q.lesson_id)))
    )
  );

CREATE POLICY "questions_manage_teacher" ON public.questions
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.quizzes q WHERE q.id = questions.quiz_id AND public.is_teacher_of_lesson(q.lesson_id))
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.quizzes q WHERE q.id = questions.quiz_id AND public.is_teacher_of_lesson(q.lesson_id))
  );

-- QUIZ_ATTEMPTS & QUIZ_ANSWERS (strictly private to student + class teacher)
CREATE POLICY "quiz_attempts_select_scoped" ON public.quiz_attempts
  FOR SELECT USING (
    student_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.quizzes q WHERE q.id = quiz_attempts.quiz_id AND public.is_teacher_of_lesson(q.lesson_id))
  );

CREATE POLICY "quiz_attempts_insert_student" ON public.quiz_attempts
  FOR INSERT WITH CHECK (
    student_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.quizzes q WHERE q.id = quiz_attempts.quiz_id AND q.is_published = TRUE AND public.can_access_lesson(q.lesson_id))
  );

CREATE POLICY "quiz_answers_select_scoped" ON public.quiz_answers
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.quiz_attempts qa
      JOIN public.quizzes q ON q.id = qa.quiz_id
      WHERE qa.id = quiz_answers.attempt_id
        AND (qa.student_id = auth.uid() OR public.is_teacher_of_lesson(q.lesson_id))
    )
  );

CREATE POLICY "quiz_answers_insert_student" ON public.quiz_answers
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.quiz_attempts qa WHERE qa.id = quiz_answers.attempt_id AND qa.student_id = auth.uid())
  );

-- UNDERSTANDING_CHECKS (private to student + class teacher)
CREATE POLICY "understanding_checks_select_scoped" ON public.understanding_checks
  FOR SELECT USING (student_id = auth.uid() OR public.is_teacher_of_lesson(lesson_id));

CREATE POLICY "understanding_checks_insert_student" ON public.understanding_checks
  FOR INSERT WITH CHECK (student_id = auth.uid() AND public.can_access_lesson(lesson_id));

-- DIFFICULTY_REPORTS (private to submitting student + class teacher; NEVER visible to other students)
CREATE POLICY "difficulty_reports_select_scoped" ON public.difficulty_reports
  FOR SELECT USING (student_id = auth.uid() OR public.is_teacher_of_lesson(lesson_id));

CREATE POLICY "difficulty_reports_insert_student" ON public.difficulty_reports
  FOR INSERT WITH CHECK (student_id = auth.uid() AND public.can_access_lesson(lesson_id));

CREATE POLICY "difficulty_reports_update_teacher" ON public.difficulty_reports
  FOR UPDATE USING (public.is_teacher_of_lesson(lesson_id));

-- EXPLANATIONS (Explain to a Friend: drafts/pending private to author+teacher; approved visible to class)
CREATE POLICY "explanations_select_scoped" ON public.explanations
  FOR SELECT USING (
    student_id = auth.uid()
    OR public.is_teacher_of_lesson(lesson_id)
    OR (status = 'approved' AND public.can_access_lesson(lesson_id))
  );

CREATE POLICY "explanations_insert_student" ON public.explanations
  FOR INSERT WITH CHECK (student_id = auth.uid() AND public.can_access_lesson(lesson_id));

CREATE POLICY "explanations_update_scoped" ON public.explanations
  FOR UPDATE USING (
    (student_id = auth.uid() AND status IN ('draft', 'needs_revision'))
    OR public.is_teacher_of_lesson(lesson_id)
  );

CREATE POLICY "explanation_votes_scoped" ON public.explanation_helpful_votes
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "explanation_comments_select_scoped" ON public.explanation_comments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.explanations e
      WHERE e.id = explanation_comments.explanation_id
        AND (e.status = 'approved' AND public.can_access_lesson(e.lesson_id) OR public.is_teacher_of_lesson(e.lesson_id))
    )
  );

CREATE POLICY "explanation_comments_insert_scoped" ON public.explanation_comments
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.explanations e
      WHERE e.id = explanation_comments.explanation_id
        AND e.status = 'approved'
        AND public.can_access_lesson(e.lesson_id)
    )
  );

-- DISCUSSION_QUESTIONS & ANSWERS (Let's Collaborate)
CREATE POLICY "discussion_questions_select_scoped" ON public.discussion_questions
  FOR SELECT USING (public.can_access_lesson(lesson_id) OR public.is_teacher_of_lesson(lesson_id));

CREATE POLICY "discussion_questions_insert_scoped" ON public.discussion_questions
  FOR INSERT WITH CHECK (student_id = auth.uid() AND public.can_access_lesson(lesson_id));

CREATE POLICY "discussion_questions_update_teacher" ON public.discussion_questions
  FOR UPDATE USING (public.is_teacher_of_lesson(lesson_id));

CREATE POLICY "discussion_answers_select_scoped" ON public.discussion_answers
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.discussion_questions dq
      WHERE dq.id = discussion_answers.question_id
        AND (public.can_access_lesson(dq.lesson_id) OR public.is_teacher_of_lesson(dq.lesson_id))
    )
  );

CREATE POLICY "discussion_answers_insert_scoped" ON public.discussion_answers
  FOR INSERT WITH CHECK (
    student_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.discussion_questions dq
      WHERE dq.id = discussion_answers.question_id
        AND (public.can_access_lesson(dq.lesson_id) OR public.is_teacher_of_lesson(dq.lesson_id))
    )
  );

CREATE POLICY "discussion_answers_update_teacher" ON public.discussion_answers
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.discussion_questions dq
      WHERE dq.id = discussion_answers.question_id AND public.is_teacher_of_lesson(dq.lesson_id)
    )
  );

CREATE POLICY "discussion_votes_scoped" ON public.discussion_helpful_votes
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- LESSON_FEEDBACK (private to submitting student + class teacher; NEVER exposed to other students)
CREATE POLICY "lesson_feedback_select_scoped" ON public.lesson_feedback
  FOR SELECT USING (student_id = auth.uid() OR public.is_teacher_of_lesson(lesson_id));

CREATE POLICY "lesson_feedback_insert_student" ON public.lesson_feedback
  FOR INSERT WITH CHECK (student_id = auth.uid() AND public.can_access_lesson(lesson_id));

-- ALTERNATIVE_EXPLANATIONS
CREATE POLICY "alt_explanations_select_scoped" ON public.alternative_explanations
  FOR SELECT USING (
    public.is_teacher_of_lesson(lesson_id)
    OR (status = 'published' AND public.can_access_lesson(lesson_id))
  );

CREATE POLICY "alt_explanations_manage_teacher" ON public.alternative_explanations
  FOR ALL USING (teacher_id = auth.uid() AND public.is_teacher_of_lesson(lesson_id))
  WITH CHECK (teacher_id = auth.uid() AND public.is_teacher_of_lesson(lesson_id));

CREATE POLICY "alt_explanation_views_scoped" ON public.alternative_explanation_views
  FOR ALL USING (student_id = auth.uid() OR EXISTS (
    SELECT 1 FROM public.alternative_explanations ae
    WHERE ae.id = alternative_explanation_views.alternative_explanation_id AND ae.teacher_id = auth.uid()
  ))
  WITH CHECK (student_id = auth.uid());

-- LEARNING_ALERTS (strictly private to the class teacher; students cannot view or alter alerts)
CREATE POLICY "learning_alerts_teacher_only" ON public.learning_alerts
  FOR ALL USING (public.is_teacher_of_lesson(lesson_id))
  WITH CHECK (public.is_teacher_of_lesson(lesson_id));

-- NOTIFICATIONS
CREATE POLICY "notifications_own_select" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "notifications_own_update" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
