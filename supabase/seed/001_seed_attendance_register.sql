-- ============================================================================
-- UniSphere Idempotent Attendance Register Migration Seed
-- Generated cleanly from src/data/teacherDashboardData.js (80 students across CSE-A..D)
-- Preserves exact student IDs (101..420), roll numbers, names, attendance & marks.
-- NOTE: student emails remain NULL until real registration or authorized import.
-- ============================================================================

BEGIN;

-- 1. Seed Primary Faculty Account (Dr. Ananya Sharma from teacherDashboardData.js)
INSERT INTO public.teachers (
  faculty_code, name, title, department, email, cabin, office_hours, is_active
)
VALUES (
  'FAC-CSE-104',
  'Dr. Ananya Sharma',
  'Associate Professor',
  'Computer Science & Engineering',
  'ananya.sharma@unisphere.edu',
  'Faculty Block B, Room 304',
  'Mon-Thu 03:00 PM - 05:00 PM',
  true
)
ON CONFLICT (faculty_code) DO UPDATE SET
  name = EXCLUDED.name,
  title = EXCLUDED.title,
  department = EXCLUDED.department,
  email = EXCLUDED.email,
  cabin = EXCLUDED.cabin,
  office_hours = EXCLUDED.office_hours;

-- 2. Seed Subjects Catalog (from teacherData.js subjectsList & assignedClassesData)
INSERT INTO public.subjects (id, code, name, department, credits)
VALUES
  ('CS-301', 'CS-301', 'Data Structures & Algorithms', 'Computer Science & Engineering', 4),
  ('CS-302', 'CS-302', 'Database Management Systems', 'Computer Science & Engineering', 4),
  ('CS-303', 'CS-303', 'Operating Systems Principles', 'Computer Science & Engineering', 3),
  ('CS-402', 'CS-402', 'Advanced Algorithms & Optimization', 'Computer Science & Engineering', 4)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  department = EXCLUDED.department,
  credits = EXCLUDED.credits;

-- 3. Assign Subjects to Dr. Ananya Sharma
INSERT INTO public.teacher_subjects (teacher_id, subject_id, is_primary)
SELECT t.id, s.id, (s.id = 'CS-301')
FROM public.teachers t
CROSS JOIN public.subjects s
WHERE t.faculty_code = 'FAC-CSE-104'
ON CONFLICT (teacher_id, subject_id) DO NOTHING;

-- 4. Seed Canonical Attendance Register Classes (CSE-A..D + legacy cls-1..cls-4 refs)
INSERT INTO public.classes (id, legacy_class_id, name, section, semester, department, teacher_id, lectures_held)
SELECT
  v.id,
  v.legacy_id,
  v.name,
  v.section,
  'Semester IV • Academic Year 2026',
  'Computer Science & Engineering',
  t.id,
  18
FROM public.teachers t
CROSS JOIN (
  VALUES
    ('CSE-A', 'cls-1', 'CSE Section A', 'Section A'),
    ('CSE-B', 'cls-2', 'CSE Section B', 'Section B'),
    ('CSE-C', 'cls-3', 'CSE Section C', 'Section C'),
    ('CSE-D', 'cls-4', 'CSE Section D', 'Section D')
) AS v(id, legacy_id, name, section)
WHERE t.faculty_code = 'FAC-CSE-104'
ON CONFLICT (id) DO UPDATE SET
  legacy_class_id = EXCLUDED.legacy_class_id,
  name = EXCLUDED.name,
  section = EXCLUDED.section,
  teacher_id = EXCLUDED.teacher_id;

-- 5. Seed All 80 Existing Attendance Register Students (IDs 101..420 preserved, email = NULL)
INSERT INTO public.students (id, roll_no, name, email, department, semester, is_active)
VALUES
  (101, 101, 'Aarav Sharma', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (102, 102, 'Riya Gupta', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (103, 103, 'Arjun Verma', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (104, 104, 'Ananya Kapoor', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (105, 105, 'Rohan Mehta', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (106, 106, 'Sneha Patel', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (107, 107, 'Vikramaditya Rao', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (108, 108, 'Ishaan Joshi', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (109, 109, 'Kavya Iyer', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (110, 110, 'Devansh Singhania', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (111, 111, 'Priya Nair', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (112, 112, 'Aditya Kulkarni', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (113, 113, 'Tanvi Deshmukh', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (114, 114, 'Harsh Vardhan', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (115, 115, 'Pooja Choudhary', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (116, 116, 'Kabir Malhotra', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (117, 117, 'Meera Nambiar', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (118, 118, 'Ayush Saxena', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (119, 119, 'Neha Tiwari', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (120, 120, 'Siddharth Sen', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (201, 201, 'Manish Agarwal', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (202, 202, 'Deepika Padukone', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (203, 203, 'Rahul Bhatt', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (204, 204, 'Simran Kaur', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (205, 205, 'Varun Dhawan', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (206, 206, 'Divya Reddy', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (207, 207, 'Karan Johar', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (208, 208, 'Pallavi Ghosh', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (209, 209, 'Nikhil Menon', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (210, 210, 'Aparna Sundaram', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (211, 211, 'Gaurav Pandey', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (212, 212, 'Shreya Chawla', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (213, 213, 'Prateek Rawat', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (214, 214, 'Anusha Hegde', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (215, 215, 'Yash Chopra', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (216, 216, 'Bhavna Mishra', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (217, 217, 'Rishi Trivedi', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (218, 218, 'Komal Swaminathan', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (219, 219, 'Ashwin Pillai', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (220, 220, 'Isha Singhal', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (301, 301, 'Akash Singhal', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (302, 302, 'Trisha Mukherjee', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (303, 303, 'Dhruv Saxena', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (304, 304, 'Nandini Rathi', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (305, 305, 'Abhishek Jain', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (306, 306, 'Kritika Soni', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (307, 307, 'Samir Kothari', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (308, 308, 'Garima Kaushik', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (309, 309, 'Chirag Bhattacharya', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (310, 310, 'Payal Goswami', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (311, 311, 'Vikas Bishnoi', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (312, 312, 'Swati Narang', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (313, 313, 'Tarun Bajaj', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (314, 314, 'Monika Rathore', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (315, 315, 'Lalit Mohan', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (316, 316, 'Rachna Vohra', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (317, 317, 'Saurabh Goyal', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (318, 318, 'Pallavi Bhasin', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (319, 319, 'Kunal Somani', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (320, 320, 'Ekta Chhabra', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (401, 401, 'Deepak Yadav', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (402, 402, 'Pooja Hegde', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (403, 403, 'Sanjay Singhal', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (404, 404, 'Preeti Mahajan', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (405, 405, 'Manav Sood', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (406, 406, 'Natasha Roy', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (407, 407, 'Girish Kulkarni', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (408, 408, 'Lavanya Murthy', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (409, 409, 'Bhavesh Parmar', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (410, 410, 'Smriti Irani', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (411, 411, 'Mayank Dixit', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (412, 412, 'Ritu Chandra', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (413, 413, 'Omkar Salunkhe', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (414, 414, 'Anjali Sehgal', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (415, 415, 'Tanmay Deshmukh', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (416, 416, 'Vidya Balan', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (417, 417, 'Kishore Kumar', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (418, 418, 'Sunidhi Chauhan', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (419, 419, 'Hemant Bisht', NULL, 'Computer Science & Engineering', '4th Semester', true),
  (420, 420, 'Charu Lata', NULL, 'Computer Science & Engineering', '4th Semester', true)
ON CONFLICT (id) DO UPDATE SET
  roll_no = EXCLUDED.roll_no,
  name = EXCLUDED.name;

-- Sync identity sequence above max preserved ID so newly added students start at 421+
SELECT setval(
  pg_get_serial_sequence('public.students', 'id'),
  COALESCE((SELECT MAX(id) FROM public.students), 420),
  true
);

-- 6. Seed Class Memberships + Existing Attendance & Marks Metrics
INSERT INTO public.class_memberships (
  student_id, class_id, status, attendance_present, attendance_total, marks_internal, marks_midterm, marks_endterm
)
VALUES
  (101, 'CSE-A', 'active', 16, 18, 24, 22, 43),
  (102, 'CSE-A', 'active', 17, 18, 27, 24, 46),
  (103, 'CSE-A', 'active', 13, 18, 18, 19, 36),
  (104, 'CSE-A', 'active', 15, 18, 22, 20, 41),
  (105, 'CSE-A', 'active', 18, 18, 26, 25, 44),
  (106, 'CSE-A', 'active', 16, 18, 21, 23, 40),
  (107, 'CSE-A', 'active', 14, 18, 20, 21, 38),
  (108, 'CSE-A', 'active', 17, 18, 25, 23, 42),
  (109, 'CSE-A', 'active', 18, 18, 28, 26, 45),
  (110, 'CSE-A', 'active', 12, 18, 14, 15, 28),
  (111, 'CSE-A', 'active', 16, 18, 23, 22, 39),
  (112, 'CSE-A', 'active', 15, 18, 20, 21, 37),
  (113, 'CSE-A', 'active', 17, 18, 26, 24, 43),
  (114, 'CSE-A', 'active', 13, 18, 17, 18, 31),
  (115, 'CSE-A', 'active', 16, 18, 22, 21, 40),
  (116, 'CSE-A', 'active', 15, 18, 21, 20, 38),
  (117, 'CSE-A', 'active', 18, 18, 27, 25, 44),
  (118, 'CSE-A', 'active', 16, 18, 24, 22, 41),
  (119, 'CSE-A', 'active', 17, 18, 25, 24, 42),
  (120, 'CSE-A', 'active', 15, 18, 21, 21, 39),
  (201, 'CSE-B', 'active', 16, 18, 23, 21, 40),
  (202, 'CSE-B', 'active', 17, 18, 26, 24, 44),
  (203, 'CSE-B', 'active', 12, 18, 11, 12, 21),
  (204, 'CSE-B', 'active', 15, 18, 21, 20, 38),
  (205, 'CSE-B', 'active', 14, 18, 19, 18, 35),
  (206, 'CSE-B', 'active', 18, 18, 28, 25, 45),
  (207, 'CSE-B', 'active', 13, 18, 16, 17, 30),
  (208, 'CSE-B', 'active', 17, 18, 25, 23, 41),
  (209, 'CSE-B', 'active', 16, 18, 22, 22, 39),
  (210, 'CSE-B', 'active', 17, 18, 26, 24, 43),
  (211, 'CSE-B', 'active', 15, 18, 20, 19, 37),
  (212, 'CSE-B', 'active', 16, 18, 24, 22, 41),
  (213, 'CSE-B', 'active', 14, 18, 18, 18, 34),
  (214, 'CSE-B', 'active', 17, 18, 25, 23, 42),
  (215, 'CSE-B', 'active', 15, 18, 21, 20, 38),
  (216, 'CSE-B', 'active', 16, 18, 23, 22, 40),
  (217, 'CSE-B', 'active', 15, 18, 20, 21, 36),
  (218, 'CSE-B', 'active', 18, 18, 27, 25, 44),
  (219, 'CSE-B', 'active', 14, 18, 19, 19, 35),
  (220, 'CSE-B', 'active', 16, 18, 22, 21, 39),
  (301, 'CSE-C', 'active', 17, 18, 26, 24, 43),
  (302, 'CSE-C', 'active', 18, 18, 29, 26, 46),
  (303, 'CSE-C', 'active', 16, 18, 22, 21, 39),
  (304, 'CSE-C', 'active', 17, 18, 25, 24, 42),
  (305, 'CSE-C', 'active', 16, 18, 23, 22, 40),
  (306, 'CSE-C', 'active', 18, 18, 28, 25, 45),
  (307, 'CSE-C', 'active', 15, 18, 20, 20, 37),
  (308, 'CSE-C', 'active', 17, 18, 24, 23, 41),
  (309, 'CSE-C', 'active', 12, 18, 15, 16, 29),
  (310, 'CSE-C', 'active', 16, 18, 23, 22, 39),
  (311, 'CSE-C', 'active', 17, 18, 25, 23, 42),
  (312, 'CSE-C', 'active', 18, 18, 27, 25, 44),
  (313, 'CSE-C', 'active', 15, 18, 21, 20, 38),
  (314, 'CSE-C', 'active', 16, 18, 22, 21, 40),
  (315, 'CSE-C', 'active', 17, 18, 24, 23, 41),
  (316, 'CSE-C', 'active', 18, 18, 28, 26, 45),
  (317, 'CSE-C', 'active', 16, 18, 23, 22, 39),
  (318, 'CSE-C', 'active', 17, 18, 26, 24, 43),
  (319, 'CSE-C', 'active', 15, 18, 20, 21, 37),
  (320, 'CSE-C', 'active', 18, 18, 29, 26, 46),
  (401, 'CSE-D', 'active', 15, 18, 21, 20, 37),
  (402, 'CSE-D', 'active', 16, 18, 23, 22, 39),
  (403, 'CSE-D', 'active', 11, 18, 12, 14, 24),
  (404, 'CSE-D', 'active', 17, 18, 25, 23, 42),
  (405, 'CSE-D', 'active', 14, 18, 19, 18, 34),
  (406, 'CSE-D', 'active', 16, 18, 22, 21, 38),
  (407, 'CSE-D', 'active', 13, 18, 16, 17, 31),
  (408, 'CSE-D', 'active', 17, 18, 26, 24, 43),
  (409, 'CSE-D', 'active', 15, 18, 20, 19, 36),
  (410, 'CSE-D', 'active', 16, 18, 24, 22, 40),
  (411, 'CSE-D', 'active', 14, 18, 18, 18, 33),
  (412, 'CSE-D', 'active', 17, 18, 25, 23, 41),
  (413, 'CSE-D', 'active', 15, 18, 21, 20, 37),
  (414, 'CSE-D', 'active', 16, 18, 23, 21, 39),
  (415, 'CSE-D', 'active', 15, 18, 20, 20, 36),
  (416, 'CSE-D', 'active', 18, 18, 27, 25, 44),
  (417, 'CSE-D', 'active', 13, 18, 15, 16, 30),
  (418, 'CSE-D', 'active', 16, 18, 24, 22, 40),
  (419, 'CSE-D', 'active', 14, 18, 19, 19, 35),
  (420, 'CSE-D', 'active', 17, 18, 26, 24, 42)
ON CONFLICT (student_id, class_id) DO UPDATE SET
  attendance_present = EXCLUDED.attendance_present,
  attendance_total = EXCLUDED.attendance_total,
  marks_internal = EXCLUDED.marks_internal,
  marks_midterm = EXCLUDED.marks_midterm,
  marks_endterm = EXCLUDED.marks_endterm;

COMMIT;
