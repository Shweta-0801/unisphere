-- ============================================================================
-- UniSphere Demo Placeholder Emails & Safe DEMO_EMAIL_RECIPIENT Routing (Stage 4)
-- Safe and idempotent to run on top of 001..004 migrations.
-- Never overwrites real or verified student emails.
-- ============================================================================

-- 1. Distinguish demo placeholder emails from real / verified student emails
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS email_is_demo BOOLEAN NOT NULL DEFAULT false;

-- 2. Track routed destination and simulated_demo status cleanly in notifications log
ALTER TABLE public.assignment_notifications
  ADD COLUMN IF NOT EXISTS routed_to_email TEXT;

ALTER TABLE public.assignment_notifications
  DROP CONSTRAINT IF EXISTS assignment_notifications_status_check;

ALTER TABLE public.assignment_notifications
  ADD CONSTRAINT assignment_notifications_status_check
  CHECK (
    status IN (
      'pending',
      'sent',
      'failed',
      'skipped_no_email',
      'skipped_invalid_email',
      'simulated_demo'
    )
  );

-- 3. Update student-self-update guard so students also cannot spoof email_is_demo
CREATE OR REPLACE FUNCTION public.guard_student_self_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_faculty() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
      OR NEW.roll_no IS DISTINCT FROM OLD.roll_no
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.email_verified IS DISTINCT FROM OLD.email_verified
      OR NEW.email_is_demo IS DISTINCT FROM OLD.email_is_demo
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
    THEN
      RAISE EXCEPTION 'Students cannot modify roll number, email verification, demo flag, active status, or account link';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 4. Update link_authenticated_profile so signing in as a real student flips email_is_demo = false
CREATE OR REPLACE FUNCTION public.link_authenticated_profile()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT := LOWER(COALESCE(auth.jwt() ->> 'email', ''));
  v_teacher_id UUID;
  v_student_id BIGINT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT id INTO v_teacher_id
  FROM public.teachers
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF v_teacher_id IS NULL AND v_email <> '' THEN
    UPDATE public.teachers
    SET auth_user_id = v_uid
    WHERE LOWER(email) = v_email
      AND auth_user_id IS NULL
    RETURNING id INTO v_teacher_id;
  END IF;

  IF v_teacher_id IS NOT NULL THEN
    RETURN jsonb_build_object('role', 'Faculty', 'teacher_id', v_teacher_id);
  END IF;

  SELECT id INTO v_student_id
  FROM public.students
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF v_student_id IS NULL AND v_email <> '' THEN
    UPDATE public.students
    SET auth_user_id = v_uid,
        email_verified = true,
        email_is_demo = false
    WHERE LOWER(email) = v_email
      AND auth_user_id IS NULL
    RETURNING id INTO v_student_id;
  END IF;

  IF v_student_id IS NOT NULL THEN
    RETURN jsonb_build_object('role', 'Student', 'student_id', v_student_id);
  END IF;

  RETURN jsonb_build_object('role', 'Unlinked', 'email', v_email);
END;
$$;

-- 5. Allow real Student registration to claim a seeded row holding NULL or a demo placeholder email
CREATE OR REPLACE FUNCTION public.register_student_profile(
  p_name TEXT,
  p_roll_no INTEGER DEFAULT NULL,
  p_university_roll_code TEXT DEFAULT NULL,
  p_department TEXT DEFAULT 'Computer Science & Engineering',
  p_semester TEXT DEFAULT '4th Semester',
  p_class_id TEXT DEFAULT 'CSE-A'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT := LOWER(TRIM(COALESCE(auth.jwt() ->> 'email', '')));
  v_student_id BIGINT;
  v_next_roll INTEGER;
  v_target_class TEXT := TRIM(COALESCE(p_class_id, 'CSE-A'));
BEGIN
  IF v_uid IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Authenticated session with verified email is required';
  END IF;

  IF EXISTS (SELECT 1 FROM public.teachers WHERE auth_user_id = v_uid AND is_active = true) THEN
    RAISE EXCEPTION 'Account is already registered as Faculty';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.classes WHERE id = v_target_class) THEN
    RAISE EXCEPTION 'Selected class (%) does not exist', v_target_class;
  END IF;

  SELECT id INTO v_student_id
  FROM public.students
  WHERE auth_user_id = v_uid
  LIMIT 1;

  IF v_student_id IS NULL THEN
    SELECT id INTO v_student_id
    FROM public.students
    WHERE LOWER(email) = v_email
      AND auth_user_id IS NULL
    LIMIT 1;

    IF v_student_id IS NOT NULL THEN
      UPDATE public.students
      SET auth_user_id = v_uid,
          email_verified = true,
          email_is_demo = false,
          name = COALESCE(NULLIF(TRIM(p_name), ''), name),
          department = COALESCE(NULLIF(TRIM(p_department), ''), department),
          semester = COALESCE(NULLIF(TRIM(p_semester), ''), semester),
          university_roll_code = COALESCE(NULLIF(TRIM(p_university_roll_code), ''), university_roll_code)
      WHERE id = v_student_id;
    END IF;
  END IF;

  -- Claim existing unlinked row by numeric roll_no if email is NULL or a demo placeholder
  IF v_student_id IS NULL AND p_roll_no IS NOT NULL THEN
    SELECT id INTO v_student_id
    FROM public.students
    WHERE roll_no = p_roll_no
      AND auth_user_id IS NULL
      AND (email IS NULL OR email_is_demo = true)
    LIMIT 1;

    IF v_student_id IS NOT NULL THEN
      UPDATE public.students
      SET auth_user_id = v_uid,
          email = v_email,
          email_verified = true,
          email_is_demo = false,
          name = COALESCE(NULLIF(TRIM(p_name), ''), name),
          department = COALESCE(NULLIF(TRIM(p_department), ''), department),
          semester = COALESCE(NULLIF(TRIM(p_semester), ''), semester),
          university_roll_code = COALESCE(NULLIF(TRIM(p_university_roll_code), ''), university_roll_code)
      WHERE id = v_student_id;
    END IF;
  END IF;

  IF v_student_id IS NULL THEN
    IF p_roll_no IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.students WHERE roll_no = p_roll_no) THEN
      v_next_roll := p_roll_no;
    ELSE
      SELECT COALESCE(MAX(roll_no), 420) + 1 INTO v_next_roll FROM public.students;
    END IF;

    INSERT INTO public.students (
      auth_user_id,
      roll_no,
      university_roll_code,
      name,
      email,
      email_verified,
      email_is_demo,
      department,
      semester,
      is_active
    )
    VALUES (
      v_uid,
      v_next_roll,
      NULLIF(TRIM(p_university_roll_code), ''),
      COALESCE(NULLIF(TRIM(p_name), ''), split_part(v_email, '@', 1)),
      v_email,
      true,
      false,
      COALESCE(NULLIF(TRIM(p_department), ''), 'Computer Science & Engineering'),
      COALESCE(NULLIF(TRIM(p_semester), ''), '4th Semester'),
      true
    )
    RETURNING id INTO v_student_id;
  END IF;

  INSERT INTO public.class_memberships (
    student_id, class_id, status, attendance_present, attendance_total,
    marks_internal, marks_midterm, marks_endterm
  )
  VALUES (v_student_id, v_target_class, 'active', 0, 18, 0, 0, 0)
  ON CONFLICT (student_id, class_id) DO UPDATE SET
    status = 'active',
    removed_at = NULL;

  RETURN jsonb_build_object(
    'role', 'Student',
    'student_id', v_student_id,
    'class_id', v_target_class
  );
END;
$$;

-- 6. Update Faculty CSV Bulk Import so real emails replace demo placeholders & clear email_is_demo = false
CREATE OR REPLACE FUNCTION public.faculty_import_student_emails(
  p_records JSONB,
  p_overwrite_unverified BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
  v_roll_raw TEXT;
  v_roll_no INTEGER;
  v_email TEXT;
  v_student RECORD;
  v_duplicate_id BIGINT;
  v_updated INTEGER := 0;
  v_skipped_verified INTEGER := 0;
  v_skipped_existing INTEGER := 0;
  v_duplicate INTEGER := 0;
  v_invalid INTEGER := 0;
  v_not_found INTEGER := 0;
  v_unchanged INTEGER := 0;
  v_details JSONB := '[]'::JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_faculty() THEN
    RAISE EXCEPTION 'Forbidden: Authorized faculty access required to import student emails';
  END IF;

  IF p_records IS NULL OR jsonb_typeof(p_records) <> 'array' THEN
    RAISE EXCEPTION 'Invalid payload: expected a JSON array of { roll_no, email } objects';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_records)
  LOOP
    v_roll_raw := TRIM(COALESCE(v_item ->> 'roll_no', ''));
    v_email := LOWER(TRIM(COALESCE(v_item ->> 'email', '')));

    IF v_roll_raw !~ '^\d+$' THEN
      v_invalid := v_invalid + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_raw, 'email', v_email, 'status', 'invalid_roll_no',
        'message', 'Numeric roll number is required'
      );
      CONTINUE;
    END IF;

    v_roll_no := v_roll_raw::INTEGER;

    IF v_email = '' OR v_email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
      v_invalid := v_invalid + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no, 'email', v_email, 'status', 'invalid_email',
        'message', 'Invalid email address format'
      );
      CONTINUE;
    END IF;

    SELECT id, name, email, email_verified, email_is_demo, is_active
    INTO v_student
    FROM public.students
    WHERE roll_no = v_roll_no AND is_active = true
    LIMIT 1;

    IF NOT FOUND THEN
      v_not_found := v_not_found + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no, 'email', v_email, 'status', 'not_found',
        'message', 'No active student found with this roll number'
      );
      CONTINUE;
    END IF;

    IF v_student.email IS NOT NULL AND LOWER(v_student.email) = v_email THEN
      IF v_student.email_is_demo = true THEN
        -- Faculty explicitly confirmed/imported this address as real
        UPDATE public.students SET email_is_demo = false WHERE id = v_student.id;
        v_updated := v_updated + 1;
        v_details := v_details || jsonb_build_object(
          'roll_no', v_roll_no, 'name', v_student.name, 'email', v_email,
          'status', 'updated', 'message', 'Promoted email to active recipient'
        );
      ELSE
        v_unchanged := v_unchanged + 1;
        v_details := v_details || jsonb_build_object(
          'roll_no', v_roll_no, 'name', v_student.name, 'email', v_email,
          'status', 'unchanged', 'message', 'Already set to this email'
        );
      END IF;
      CONTINUE;
    END IF;

    IF v_student.email_verified = true AND v_student.email IS NOT NULL THEN
      v_skipped_verified := v_skipped_verified + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no, 'name', v_student.name, 'email', v_email,
        'status', 'skipped_verified', 'message', 'Existing verified email preserved'
      );
      CONTINUE;
    END IF;

    -- Preserve real non-demo emails unless overwrite_unverified is checked,
    -- while always allowing demo placeholders (email_is_demo = true) to be replaced cleanly.
    IF v_student.email IS NOT NULL AND v_student.email_is_demo = false AND NOT p_overwrite_unverified THEN
      v_skipped_existing := v_skipped_existing + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no, 'name', v_student.name, 'email', v_email,
        'status', 'skipped_existing', 'message', 'Existing real email preserved'
      );
      CONTINUE;
    END IF;

    SELECT id INTO v_duplicate_id
    FROM public.students
    WHERE LOWER(email) = v_email AND id <> v_student.id
    LIMIT 1;

    IF v_duplicate_id IS NOT NULL THEN
      v_duplicate := v_duplicate + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no, 'name', v_student.name, 'email', v_email,
        'status', 'duplicate_email', 'message', 'Email is already assigned to another student'
      );
      CONTINUE;
    END IF;

    UPDATE public.students
    SET email = v_email,
        email_is_demo = false
    WHERE id = v_student.id;

    v_updated := v_updated + 1;
    v_details := v_details || jsonb_build_object(
      'roll_no', v_roll_no, 'name', v_student.name, 'email', v_email,
      'status', 'updated', 'message', 'Saved real student email'
    );
  END LOOP;

  RETURN jsonb_build_object(
    'updatedCount', v_updated,
    'skippedVerifiedCount', v_skipped_verified,
    'skippedExistingCount', v_skipped_existing,
    'duplicateCount', v_duplicate,
    'invalidCount', v_invalid,
    'notFoundCount', v_not_found,
    'unchangedCount', v_unchanged,
    'details', v_details
  );
END;
$$;

-- 7. Update eligibility summary RPC to distinguish Real vs Demo Placeholder vs Missing
DROP FUNCTION IF EXISTS public.get_class_notification_eligibility(TEXT);

CREATE FUNCTION public.get_class_notification_eligibility(p_class_id TEXT)
RETURNS TABLE (
  total_active_students BIGINT,
  eligible_with_email BIGINT,
  demo_placeholder_count BIGINT,
  missing_email_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COUNT(*) FILTER (WHERE cm.status = 'active' AND s.is_active = true) AS total_active_students,
    COUNT(*) FILTER (
      WHERE cm.status = 'active'
        AND s.is_active = true
        AND s.email IS NOT NULL
        AND s.email_is_demo = false
        AND s.email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'
    ) AS eligible_with_email,
    COUNT(*) FILTER (
      WHERE cm.status = 'active'
        AND s.is_active = true
        AND s.email IS NOT NULL
        AND s.email_is_demo = true
    ) AS demo_placeholder_count,
    COUNT(*) FILTER (
      WHERE cm.status = 'active'
        AND s.is_active = true
        AND (s.email IS NULL OR trim(s.email) = '')
    ) AS missing_email_count
  FROM public.class_memberships cm
  JOIN public.students s ON s.id = cm.student_id
  WHERE cm.class_id = p_class_id
    AND public.is_faculty();
$$;

REVOKE ALL ON FUNCTION public.get_class_notification_eligibility(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_class_notification_eligibility(TEXT) TO authenticated;

-- 8. Deterministically populate demo placeholder emails for existing seeded students (IDs 101..420)
-- ONLY when email is currently NULL & unverified & unlinked.
WITH name_counts AS (
  SELECT
    id,
    roll_no,
    regexp_replace(lower(split_part(trim(name), ' ', 1)), '[^a-z0-9]', '', 'g') AS first_name,
    count(*) OVER (
      PARTITION BY regexp_replace(lower(split_part(trim(name), ' ', 1)), '[^a-z0-9]', '', 'g')
    ) AS name_cnt
  FROM public.students
  WHERE id BETWEEN 101 AND 420
),
computed_demo AS (
  SELECT
    id,
    CASE
      WHEN name_cnt > 1 THEN first_name || roll_no::text || '@gmail.com'
      ELSE first_name || '@gmail.com'
    END AS demo_email
  FROM name_counts
)
UPDATE public.students s
SET email = c.demo_email,
    email_is_demo = true,
    email_verified = false
FROM computed_demo c
WHERE s.id = c.id
  AND s.email IS NULL
  AND s.auth_user_id IS NULL
  AND s.email_verified = false
  AND NOT EXISTS (
    SELECT 1 FROM public.students other
    WHERE lower(other.email) = lower(c.demo_email)
      AND other.id <> s.id
  );
