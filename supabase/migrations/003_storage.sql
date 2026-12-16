-- ==============================================================================
-- UNDERSTOOD Educational SaaS Platform — Supabase Storage Buckets & Policies
-- ==============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'lesson-resources',
    'lesson-resources',
    TRUE,
    10485760, -- 10 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf', 'audio/mpeg', 'audio/wav', 'audio/webm', 'video/mp4', 'video/webm']
  ),
  (
    'student-explanations',
    'student-explanations',
    TRUE,
    10485760, -- 10 MB
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'audio/mpeg', 'audio/wav', 'audio/webm', 'audio/ogg']
  )
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "authenticated_read_lesson_resources" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id IN ('lesson-resources', 'student-explanations'));

CREATE POLICY "teachers_upload_lesson_resources" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'lesson-resources'
    AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'teacher')
  );

CREATE POLICY "students_upload_explanation_media" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'student-explanations'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "owners_delete_own_uploads" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id IN ('lesson-resources', 'student-explanations')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
