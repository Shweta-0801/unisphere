-- ============================================================================
-- UniSphere Storage Bucket & RLS Policies for Assignment Attachments
-- Path structure: <class_id>/<assignment_id>/<uuid>-<sanitized_filename>
-- Example:        CSE-A/550e8400-e29b-41d4-a716-446655440000/1700000000-dbms_lab.pdf
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'assignment-attachments',
  'assignment-attachments',
  false, -- Private bucket: access controlled via RLS + Signed URLs
  10485760, -- 10 MB per attachment
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'application/zip'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing policies cleanly if re-running migration
DROP POLICY IF EXISTS "Teachers can upload attachments for own assignments" ON storage.objects;
DROP POLICY IF EXISTS "Teachers can update attachments for own assignments" ON storage.objects;
DROP POLICY IF EXISTS "Teachers can delete attachments for own assignments" ON storage.objects;
DROP POLICY IF EXISTS "Authorized teachers and enrolled students can read attachments" ON storage.objects;

-- 1. Upload: Only authenticated Teachers owning the target assignment (folder segment 2 = assignment_id)
CREATE POLICY "Teachers can upload attachments for own assignments"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'assignment-attachments'
    AND EXISTS (
      SELECT 1
      FROM public.assignments a
      WHERE a.id::text = (storage.foldername(name))[2]
        AND a.class_id = (storage.foldername(name))[1]
        AND a.teacher_id = public.current_teacher_id()
    )
  );

-- 2. Update: Only owning Teacher
CREATE POLICY "Teachers can update attachments for own assignments"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'assignment-attachments'
    AND EXISTS (
      SELECT 1
      FROM public.assignments a
      WHERE a.id::text = (storage.foldername(name))[2]
        AND a.teacher_id = public.current_teacher_id()
    )
  )
  WITH CHECK (
    bucket_id = 'assignment-attachments'
    AND EXISTS (
      SELECT 1
      FROM public.assignments a
      WHERE a.id::text = (storage.foldername(name))[2]
        AND a.teacher_id = public.current_teacher_id()
    )
  );

-- 3. Delete: Only owning Teacher
CREATE POLICY "Teachers can delete attachments for own assignments"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'assignment-attachments'
    AND EXISTS (
      SELECT 1
      FROM public.assignments a
      WHERE a.id::text = (storage.foldername(name))[2]
        AND a.teacher_id = public.current_teacher_id()
    )
  );

-- 4. Download / Create Signed URL:
--    - Owning Teacher (draft or published)
--    - Actively enrolled Student in assignment's class_id (published assignments ONLY)
CREATE POLICY "Authorized teachers and enrolled students can read attachments"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'assignment-attachments'
    AND (
      EXISTS (
        SELECT 1
        FROM public.assignments a
        WHERE a.id::text = (storage.foldername(name))[2]
          AND a.teacher_id = public.current_teacher_id()
      )
      OR EXISTS (
        SELECT 1
        FROM public.assignments a
        JOIN public.class_memberships cm ON cm.class_id = a.class_id
        WHERE a.id::text = (storage.foldername(name))[2]
          AND a.status = 'published'
          AND cm.student_id = public.current_student_id()
          AND cm.status = 'active'
      )
    )
  );
