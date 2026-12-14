-- ============================================================================
-- UniSphere Verified Email Protection & Authorized Faculty CSV Import (Stage 3)
-- Safe and idempotent to run on top of 001..003 migrations.
-- ============================================================================

-- 1. Enforce Requirement 13 at the database level:
-- Do not allow API / UI / Faculty CSV updates to overwrite an existing verified student email.
CREATE OR REPLACE FUNCTION public.guard_verified_student_email()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
    AND OLD.email_verified = true
    AND OLD.email IS NOT NULL
    AND LOWER(TRIM(COALESCE(NEW.email, ''))) IS DISTINCT FROM LOWER(TRIM(OLD.email))
  THEN
    RAISE EXCEPTION 'Cannot overwrite an existing verified student email address (%)', OLD.email;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_verified_student_email ON public.students;
CREATE TRIGGER trg_guard_verified_student_email
  BEFORE UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_verified_student_email();

-- 2. Authorized Faculty Bulk CSV Email Import RPC
-- Populates real student emails matched by Attendance Register roll_no.
-- Never invents addresses, rejects duplicates/invalid formats, and never overwrites verified emails.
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
        'roll_no', v_roll_raw,
        'email', v_email,
        'status', 'invalid_roll_no',
        'message', 'Numeric roll number is required'
      );
      CONTINUE;
    END IF;

    v_roll_no := v_roll_raw::INTEGER;

    IF v_email = '' OR v_email !~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' THEN
      v_invalid := v_invalid + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no,
        'email', v_email,
        'status', 'invalid_email',
        'message', 'Invalid email address format'
      );
      CONTINUE;
    END IF;

    SELECT id, name, email, email_verified, is_active
    INTO v_student
    FROM public.students
    WHERE roll_no = v_roll_no
      AND is_active = true
    LIMIT 1;

    IF NOT FOUND THEN
      v_not_found := v_not_found + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no,
        'email', v_email,
        'status', 'not_found',
        'message', 'No active student found with this roll number'
      );
      CONTINUE;
    END IF;

    IF v_student.email IS NOT NULL AND LOWER(v_student.email) = v_email THEN
      v_unchanged := v_unchanged + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no,
        'name', v_student.name,
        'email', v_email,
        'status', 'unchanged',
        'message', 'Already set to this email'
      );
      CONTINUE;
    END IF;

    IF v_student.email_verified = true AND v_student.email IS NOT NULL THEN
      v_skipped_verified := v_skipped_verified + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no,
        'name', v_student.name,
        'email', v_email,
        'status', 'skipped_verified',
        'message', 'Existing verified email preserved'
      );
      CONTINUE;
    END IF;

    IF v_student.email IS NOT NULL AND NOT p_overwrite_unverified THEN
      v_skipped_existing := v_skipped_existing + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no,
        'name', v_student.name,
        'email', v_email,
        'status', 'skipped_existing',
        'message', 'Existing email preserved (enable overwrite unverified to replace)'
      );
      CONTINUE;
    END IF;

    SELECT id INTO v_duplicate_id
    FROM public.students
    WHERE LOWER(email) = v_email
      AND id <> v_student.id
    LIMIT 1;

    IF v_duplicate_id IS NOT NULL THEN
      v_duplicate := v_duplicate + 1;
      v_details := v_details || jsonb_build_object(
        'roll_no', v_roll_no,
        'name', v_student.name,
        'email', v_email,
        'status', 'duplicate_email',
        'message', 'Email is already assigned to another student'
      );
      CONTINUE;
    END IF;

    UPDATE public.students
    SET email = v_email
    WHERE id = v_student.id;

    v_updated := v_updated + 1;
    v_details := v_details || jsonb_build_object(
      'roll_no', v_roll_no,
      'name', v_student.name,
      'email', v_email,
      'status', 'updated',
      'message', 'Email saved to Attendance Register'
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

REVOKE ALL ON FUNCTION public.faculty_import_student_emails(JSONB, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.faculty_import_student_emails(JSONB, BOOLEAN) TO authenticated;
