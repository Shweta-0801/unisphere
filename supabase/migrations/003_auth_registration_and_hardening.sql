-- ============================================================================
-- UniSphere Auth Hardening, Self-Registration & Trigger Safety (Stage 2)
-- Safe and idempotent to run on top of 001_unisphere_core_schema.sql
-- Never drops tables or deletes existing student/class/assignment rows.
-- ============================================================================

-- 1. Prevent students from mutating privileged columns on their own row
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
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
    THEN
      RAISE EXCEPTION 'Students cannot modify roll number, email verification, active status, or account link';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_student_self_update ON public.students;
CREATE TRIGGER trg_guard_student_self_update
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_student_self_update();

-- 2. Automatically stamp published_at when an assignment becomes published
CREATE OR REPLACE FUNCTION public.stamp_assignment_published_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    NEW.published_at = COALESCE(NEW.published_at, now());
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stamp_assignment_published_at ON public.assignments;
CREATE TRIGGER trg_stamp_assignment_published_at
  BEFORE INSERT OR UPDATE ON public.assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.stamp_assignment_published_at();

-- 3. Public non-PII class list for Registration form dropdown
CREATE OR REPLACE FUNCTION public.get_registration_classes()
RETURNS TABLE (
  id TEXT,
  name TEXT,
  section TEXT,
  semester TEXT,
  department TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, name, section, semester, department
  FROM public.classes
  ORDER BY id ASC;
$$;

REVOKE ALL ON FUNCTION public.get_registration_classes() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_registration_classes() TO anon, authenticated;

-- 4. Student-Only Registration / Profile Binding RPC
-- Strictly assigns Student domain records; NEVER creates or grants Faculty privileges.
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

  -- Prevent a faculty account from calling student registration
  IF EXISTS (SELECT 1 FROM public.teachers WHERE auth_user_id = v_uid AND is_active = true) THEN
    RAISE EXCEPTION 'Account is already registered as Faculty';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.classes WHERE id = v_target_class) THEN
    RAISE EXCEPTION 'Selected class (%) does not exist', v_target_class;
  END IF;

  -- Already linked?
  SELECT id INTO v_student_id
  FROM public.students
  WHERE auth_user_id = v_uid
  LIMIT 1;

  -- Match existing Attendance Register record by email (unlinked)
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
          name = COALESCE(NULLIF(TRIM(p_name), ''), name),
          department = COALESCE(NULLIF(TRIM(p_department), ''), department),
          semester = COALESCE(NULLIF(TRIM(p_semester), ''), semester),
          university_roll_code = COALESCE(NULLIF(TRIM(p_university_roll_code), ''), university_roll_code)
      WHERE id = v_student_id;
    END IF;
  END IF;

  -- Match existing seeded Attendance Register row by numeric roll_no ONLY if email is not yet claimed
  IF v_student_id IS NULL AND p_roll_no IS NOT NULL THEN
    SELECT id INTO v_student_id
    FROM public.students
    WHERE roll_no = p_roll_no
      AND auth_user_id IS NULL
      AND email IS NULL
    LIMIT 1;

    IF v_student_id IS NOT NULL THEN
      UPDATE public.students
      SET auth_user_id = v_uid,
          email = v_email,
          email_verified = true,
          name = COALESCE(NULLIF(TRIM(p_name), ''), name),
          department = COALESCE(NULLIF(TRIM(p_department), ''), department),
          semester = COALESCE(NULLIF(TRIM(p_semester), ''), semester),
          university_roll_code = COALESCE(NULLIF(TRIM(p_university_roll_code), ''), university_roll_code)
      WHERE id = v_student_id;
    END IF;
  END IF;

  -- Otherwise insert brand-new student record in the single Attendance Register source of truth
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
      COALESCE(NULLIF(TRIM(p_department), ''), 'Computer Science & Engineering'),
      COALESCE(NULLIF(TRIM(p_semester), ''), '4th Semester'),
      true
    )
    RETURNING id INTO v_student_id;
  END IF;

  -- Ensure active class membership in selected Attendance Register group
  INSERT INTO public.class_memberships (
    student_id,
    class_id,
    status,
    attendance_present,
    attendance_total,
    marks_internal,
    marks_midterm,
    marks_endterm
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

REVOKE ALL ON FUNCTION public.register_student_profile(TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_student_profile(TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT) TO authenticated;
