import { initialStudents, classesList as canonicalClassCodes } from "../data/teacherDashboardData";
import { assignedClassesData } from "../data/teacherData";

export const STUDENTS_STORE_KEY = "unisphere_students_v3";
export const LEGACY_STUDENTS_KEY = "unisphere_teacher_students_v2";
export const CLASSES_STORE_KEY = "unisphere_classes_v3";
export const SUBJECTS_CATALOG = [
  { id: "CS-301", code: "CS-301", name: "Data Structures & Algorithms", department: "Computer Science & Engineering", credits: 4 },
  { id: "CS-302", code: "CS-302", name: "Database Management Systems", department: "Computer Science & Engineering", credits: 4 },
  { id: "CS-303", code: "CS-303", name: "Operating Systems Principles", department: "Computer Science & Engineering", credits: 3 },
  { id: "CS-402", code: "CS-402", name: "Advanced Algorithms & Optimization", department: "Computer Science & Engineering", credits: 4 }
];

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const LEGACY_TO_CANONICAL_CLASS = {
  "cls-1": "CSE-A",
  "cls-2": "CSE-B",
  "cls-3": "CSE-C",
  "cls-4": "CSE-D",
  "CSE A": "CSE-A",
  "CSE B": "CSE-B",
  "CSE C": "CSE-C",
  "CSE D": "CSE-D",
  "CSE-A": "CSE-A",
  "CSE-B": "CSE-B",
  "CSE-C": "CSE-C",
  "CSE-D": "CSE-D"
};

const DEFAULT_CLASSES = [
  {
    id: "CSE-A",
    legacy_class_id: "cls-1",
    code: "CSE-A",
    subjectCode: "CS-301",
    name: "CSE Section A",
    section: "Section A",
    subjectName: "Data Structures & Algorithms",
    semester: "Semester IV • Academic Year 2026",
    department: "Computer Science & Engineering",
    schedule: assignedClassesData[0]?.schedule || "Tue / Thu • 09:30 AM – 11:00 AM",
    room: assignedClassesData[0]?.room || "Lecture Hall 302",
    credits: 4,
    lectures_held: 18
  },
  {
    id: "CSE-B",
    legacy_class_id: "cls-2",
    code: "CSE-B",
    subjectCode: "CS-301",
    name: "CSE Section B",
    section: "Section B",
    subjectName: "Data Structures & Algorithms",
    semester: "Semester IV • Academic Year 2026",
    department: "Computer Science & Engineering",
    schedule: assignedClassesData[1]?.schedule || "Mon / Wed • 11:15 AM – 12:45 PM",
    room: assignedClassesData[1]?.room || "Lecture Hall 204",
    credits: 4,
    lectures_held: 18
  },
  {
    id: "CSE-C",
    legacy_class_id: "cls-3",
    code: "CSE-C",
    subjectCode: "CS-303",
    name: "CSE Section C",
    section: "Section C",
    subjectName: "Operating Systems Principles",
    semester: "Semester IV • Academic Year 2026",
    department: "Computer Science & Engineering",
    schedule: assignedClassesData[2]?.schedule || "Wed / Fri • 02:00 PM – 03:30 PM",
    room: assignedClassesData[2]?.room || "Hall 108",
    credits: 3,
    lectures_held: 18
  },
  {
    id: "CSE-D",
    legacy_class_id: "cls-4",
    code: "CSE-D",
    subjectCode: "CS-402",
    name: "CSE Section D",
    section: "Section D",
    subjectName: "Advanced Algorithms & Optimization",
    semester: "Semester IV • Academic Year 2026",
    department: "Computer Science & Engineering",
    schedule: assignedClassesData[3]?.schedule || "Tue / Fri • 03:45 PM – 05:15 PM",
    room: assignedClassesData[3]?.room || "Systems Lab 3",
    credits: 4,
    lectures_held: 18
  }
];

export function canonicalizeClassId(rawClassId) {
  const cleaned = String(rawClassId || "").trim();
  return LEGACY_TO_CANONICAL_CLASS[cleaned] || (canonicalClassCodes.includes(cleaned) ? cleaned : "CSE-A");
}

export function extractNumericRoll(rollValue) {
  if (typeof rollValue === "number" && Number.isInteger(rollValue) && rollValue > 0) {
    return rollValue;
  }
  const str = String(rollValue || "").trim();
  if (!str) return null;
  if (/^\d+$/.test(str)) {
    return parseInt(str, 10);
  }
  const tailMatch = str.match(/(\d+)$/);
  return tailMatch ? parseInt(tailMatch[1], 10) : null;
}

export function validateOptionalEmail(rawEmail) {
  const cleaned = (rawEmail || "").trim().toLowerCase();
  if (!cleaned) return null;
  if (!EMAIL_REGEX.test(cleaned)) {
    throw new Error(`Invalid email format: "${rawEmail}". Please enter a valid email or leave blank.`);
  }
  return cleaned;
}

function normalizeFirstNameToken(name) {
  const firstWord = String(name || "")
    .trim()
    .split(/\s+/)[0] || "student";
  const lettersOnly = firstWord.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return lettersOnly || "student";
}

function computeSeedDemoEmails() {
  const counts = new Map();
  for (const st of initialStudents) {
    const token = normalizeFirstNameToken(st.name);
    counts.set(token, (counts.get(token) || 0) + 1);
  }

  const emailByRoll = new Map();
  for (const st of initialStudents) {
    const token = normalizeFirstNameToken(st.name);
    const email =
      (counts.get(token) || 0) > 1
        ? `${token}${st.rollNo}@gmail.com`
        : `${token}@gmail.com`;
    emailByRoll.set(Number(st.rollNo), email);
  }
  return emailByRoll;
}

const SEED_DEMO_EMAILS = computeSeedDemoEmails();

function formatStudentRecord(raw) {
  const numericRoll = Number(raw.rollNo || raw.id);
  const classId = canonicalizeClassId(raw.classId || raw.className);
  const present = Number(raw.attendance?.present ?? raw.classesAttended ?? 0);
  const total = Math.max(1, Number(raw.attendance?.total ?? raw.totalClasses ?? 18));
  const internal = Number(raw.marks?.internal ?? 0);
  const midTerm = Number(raw.marks?.midTerm ?? 0);
  const endTerm = Number(raw.marks?.endTerm ?? 0);
  const pct = total > 0 ? Number(((present / total) * 100).toFixed(1)) : 0;
  const totalMarks = internal + midTerm + endTerm;
  const rawEmail = typeof raw.email === "string" && raw.email.trim() ? raw.email.trim().toLowerCase() : null;

  return {
    id: raw.id ?? numericRoll,
    studentId: raw.studentId ?? raw.id ?? numericRoll,
    rollNo: numericRoll,
    universityRollCode: raw.universityRollCode || null,
    displayRollNo: raw.universityRollCode || String(numericRoll),
    name: String(raw.name || "").trim(),
    email: rawEmail,
    emailVerified: Boolean(rawEmail && raw.emailVerified),
    emailIsDemo: Boolean(rawEmail && raw.emailIsDemo),
    isDemoSeed: Boolean(raw.isDemoSeed || SEED_DEMO_EMAILS.has(numericRoll)),
    isActive: raw.isActive !== false,
    phone: raw.phone || null,
    department: raw.department || "Computer Science & Engineering",
    semester: raw.semester || "4th Semester",
    classId,
    className: classId,
    attendance: { present, total },
    marks: { internal, midTerm, endTerm },
    classesAttended: present,
    totalClasses: total,
    attendancePercentage: pct,
    gradeAverage: totalMarks,
    status: pct >= 75 ? "Safe" : "At Risk",
    mentorshipNotes: raw.mentorshipNotes || "",
    history: Array.isArray(raw.history) ? raw.history : []
  };
}

export function buildInitial80SeedStudents() {
  return initialStudents.map((st) =>
    formatStudentRecord({
      ...st,
      email: SEED_DEMO_EMAILS.get(Number(st.rollNo)) || null,
      emailIsDemo: true,
      emailVerified: false,
      isDemoSeed: true
    })
  );
}

function readJsonArray(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeStudentsStore(students) {
  const normalized = [];
  const seenRolls = new Set();

  for (const item of students) {
    const rec = formatStudentRecord(item);
    if (!rec.rollNo || seenRolls.has(rec.rollNo)) continue;
    seenRolls.add(rec.rollNo);
    normalized.push(rec);
  }

  normalized.sort((a, b) => a.rollNo - b.rollNo);

  try {
    localStorage.setItem(STUDENTS_STORE_KEY, JSON.stringify(normalized));
    localStorage.setItem(LEGACY_STUDENTS_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.error("Failed saving students to localStorage:", err);
  }
  return normalized;
}

export function initializeStudentsStore() {
  const existingV3 = readJsonArray(STUDENTS_STORE_KEY);
  if (existingV3 && existingV3.length > 0) {
    return existingV3.map(formatStudentRecord).sort((a, b) => a.rollNo - b.rollNo);
  }

  // Safe migration: preserve existing localStorage edits if v2 exists
  const legacyV2 = readJsonArray(LEGACY_STUDENTS_KEY);
  const byRoll = new Map();

  if (legacyV2 && legacyV2.length > 0) {
    for (const item of legacyV2) {
      const roll = extractNumericRoll(item.rollNo ?? item.id);
      if (!roll) continue;
      const demoEmail = SEED_DEMO_EMAILS.get(roll) || null;
      const existingEmail =
        typeof item.email === "string" && item.email.trim() ? item.email.trim().toLowerCase() : null;
      const emailToUse = existingEmail || demoEmail;
      const isDemo = existingEmail
        ? Boolean(item.emailIsDemo || (demoEmail && existingEmail === demoEmail))
        : Boolean(demoEmail);

      byRoll.set(
        roll,
        formatStudentRecord({
          ...item,
          rollNo: roll,
          email: emailToUse,
          emailIsDemo: isDemo,
          isDemoSeed: SEED_DEMO_EMAILS.has(roll)
        })
      );
    }
  }

  // Ensure all 80 seeded students are present without overwriting existing records
  for (const seed of buildInitial80SeedStudents()) {
    if (!byRoll.has(seed.rollNo)) {
      byRoll.set(seed.rollNo, seed);
    }
  }

  return writeStudentsStore(Array.from(byRoll.values()));
}

export function initializeClassesStore() {
  const existing = readJsonArray(CLASSES_STORE_KEY);
  if (existing && existing.length > 0) {
    return existing;
  }
  try {
    localStorage.setItem(CLASSES_STORE_KEY, JSON.stringify(DEFAULT_CLASSES));
  } catch (err) {
    console.error("Failed saving classes to localStorage:", err);
  }
  return DEFAULT_CLASSES;
}

export function broadcastRosterUpdate(detail = {}) {
  try {
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new CustomEvent("unisphere:roster-updated", { detail }));
  } catch {
    // Non-fatal
  }
}

export async function fetchClassesFromSupabase() {
  return initializeClassesStore();
}

export async function fetchAttendanceRoster({ classId = null } = {}) {
  const roster = initializeStudentsStore().filter((s) => s.isActive !== false);
  if (!classId) return roster;
  const target = canonicalizeClassId(classId);
  return roster.filter((s) => s.classId === target);
}

export function getRosterSnapshot() {
  return initializeStudentsStore().filter((s) => s.isActive !== false);
}

function assertUniqueEmail(roster, candidateEmail, excludeRollOrId) {
  if (!candidateEmail) return;
  const conflict = roster.find(
    (s) =>
      s.isActive !== false &&
      s.email &&
      s.email.toLowerCase() === candidateEmail.toLowerCase() &&
      String(s.rollNo) !== String(excludeRollOrId) &&
      String(s.id) !== String(excludeRollOrId)
  );
  if (conflict) {
    throw new Error(
      `Email "${candidateEmail}" is already assigned to ${conflict.name} (Roll ${conflict.rollNo}).`
    );
  }
}

export async function addStudentToAttendanceRegister({
  name,
  rollNo,
  universityRollCode,
  email,
  phone,
  classId,
  department = "Computer Science & Engineering",
  semester = "4th Semester"
}) {
  const trimmedName = (name || "").trim();
  if (!trimmedName) {
    throw new Error("Student full name is required.");
  }

  const targetClassId = canonicalizeClassId(classId);
  const validEmail = validateOptionalEmail(email);
  const roster = initializeStudentsStore();

  let numericRoll = extractNumericRoll(rollNo);
  if (rollNo && String(rollNo).trim() && !numericRoll) {
    throw new Error("Roll number must include digits (e.g. 421 or 2024-CSE-421).");
  }

  if (!numericRoll) {
    const maxRoll = roster.reduce((max, s) => Math.max(max, Number(s.rollNo) || 0), 420);
    numericRoll = maxRoll + 1;
  }

  const existingSameRoll = roster.find(
    (s) => s.isActive !== false && Number(s.rollNo) === Number(numericRoll)
  );
  if (existingSameRoll) {
    throw new Error(
      `Roll Number ${numericRoll} is already registered to ${existingSameRoll.name} (${existingSameRoll.className}).`
    );
  }

  if (validEmail) {
    assertUniqueEmail(roster, validEmail, numericRoll);
  }

  // Newly added students NEVER get auto-generated emails: blank stays null, manual stays verbatim
  const newStudent = formatStudentRecord({
    id: numericRoll,
    studentId: numericRoll,
    rollNo: numericRoll,
    universityRollCode:
      universityRollCode?.trim() ||
      (String(rollNo || "").trim() && !/^\d+$/.test(String(rollNo).trim())
        ? String(rollNo).trim()
        : null),
    name: trimmedName,
    email: validEmail,
    emailVerified: false,
    emailIsDemo: false,
    isDemoSeed: false,
    isActive: true,
    phone: phone?.trim() || null,
    department,
    semester,
    classId: targetClassId,
    className: targetClassId,
    attendance: { present: 0, total: 18 },
    marks: { internal: 0, midTerm: 0, endTerm: 0 },
    mentorshipNotes: "Newly added student in Attendance Register."
  });

  const updated = [
    ...roster.filter((s) => Number(s.rollNo) !== Number(numericRoll)),
    newStudent
  ];
  writeStudentsStore(updated);
  broadcastRosterUpdate({ action: "added", studentId: newStudent.id, classId: targetClassId });

  return { studentId: newStudent.id, rollNo: newStudent.rollNo, classId: targetClassId, student: newStudent };
}

export async function updateStudentInAttendanceRegister({
  studentId,
  name,
  rollNo,
  universityRollCode,
  email,
  phone,
  department,
  semester,
  originalClassId,
  targetClassId
}) {
  const trimmedName = (name || "").trim();
  if (!trimmedName) {
    throw new Error("Student name is required.");
  }

  const validEmail = validateOptionalEmail(email);
  const numericRoll = extractNumericRoll(rollNo);
  if (!numericRoll) {
    throw new Error("A valid numeric Roll Number is required.");
  }

  const roster = initializeStudentsStore();
  const idx = roster.findIndex(
    (s) => String(s.id) === String(studentId) || String(s.rollNo) === String(studentId)
  );
  if (idx === -1) {
    throw new Error("Student record not found.");
  }

  const currentRow = roster[idx];
  const rollConflict = roster.find(
    (s, i) => i !== idx && s.isActive !== false && Number(s.rollNo) === Number(numericRoll)
  );
  if (rollConflict) {
    throw new Error(`Roll Number ${numericRoll} already belongs to ${rollConflict.name}.`);
  }

  if (
    currentRow.emailVerified &&
    currentRow.email &&
    (validEmail || "") !== currentRow.email.toLowerCase()
  ) {
    throw new Error(
      `Verified email (${currentRow.email}) is locked and cannot be overwritten or cleared.`
    );
  }

  if (validEmail) {
    assertUniqueEmail(roster, validEmail, currentRow.rollNo);
  }

  const nextClassId = canonicalizeClassId(targetClassId || originalClassId || currentRow.classId);
  const prevLower = (currentRow.email || "").toLowerCase();
  const nextLower = (validEmail || "").toLowerCase();
  const nextEmailIsDemo =
    nextLower !== prevLower ? false : Boolean(validEmail && currentRow.emailIsDemo);

  const updatedRecord = formatStudentRecord({
    ...currentRow,
    name: trimmedName,
    rollNo: numericRoll,
    id: numericRoll,
    studentId: numericRoll,
    universityRollCode: universityRollCode?.trim() || null,
    phone: phone?.trim() || null,
    department: department || currentRow.department || "Computer Science & Engineering",
    semester: semester || currentRow.semester || "4th Semester",
    classId: nextClassId,
    className: nextClassId,
    email: currentRow.emailVerified ? currentRow.email : validEmail,
    emailIsDemo: currentRow.emailVerified ? false : nextEmailIsDemo
  });

  const nextRoster = [...roster];
  nextRoster[idx] = updatedRecord;
  writeStudentsStore(nextRoster);
  broadcastRosterUpdate({ action: "updated", studentId: updatedRecord.id, classId: nextClassId });
  return updatedRecord;
}

export async function removeStudentFromClassMembership(studentId, classId) {
  const cleanClassId = canonicalizeClassId(classId);
  const roster = initializeStudentsStore();
  const nextRoster = roster.filter(
    (s) => String(s.id) !== String(studentId) && String(s.rollNo) !== String(studentId)
  );
  writeStudentsStore(nextRoster);
  broadcastRosterUpdate({ action: "removed", studentId, classId: cleanClassId });
}

export async function deactivateStudentFromRegister(studentId) {
  const roster = initializeStudentsStore();
  const nextRoster = roster.filter(
    (s) => String(s.id) !== String(studentId) && String(s.rollNo) !== String(studentId)
  );
  writeStudentsStore(nextRoster);
  broadcastRosterUpdate({ action: "deactivated", studentId });
}

export async function persistStudentAttendance({ studentId, classId, present, total }) {
  const roster = initializeStudentsStore();
  const nextRoster = roster.map((s) => {
    if (String(s.id) === String(studentId) || String(s.rollNo) === String(studentId)) {
      return formatStudentRecord({
        ...s,
        attendance: { present: Number(present), total: Number(total) }
      });
    }
    return s;
  });
  writeStudentsStore(nextRoster);
  broadcastRosterUpdate({ action: "attendance", studentId, classId: canonicalizeClassId(classId) });
}

export async function persistStudentMarks({ studentId, classId, internal, midTerm, endTerm }) {
  const roster = initializeStudentsStore();
  const nextRoster = roster.map((s) => {
    if (String(s.id) === String(studentId) || String(s.rollNo) === String(studentId)) {
      return formatStudentRecord({
        ...s,
        marks: {
          internal: Number(internal ?? 0),
          midTerm: Number(midTerm ?? 0),
          endTerm: Number(endTerm ?? 0)
        }
      });
    }
    return s;
  });
  writeStudentsStore(nextRoster);
  broadcastRosterUpdate({ action: "marks", studentId, classId: canonicalizeClassId(classId) });
}

export async function persistStudentMentorshipNote(studentId, note) {
  const roster = initializeStudentsStore();
  const nextRoster = roster.map((s) => {
    if (String(s.id) === String(studentId) || String(s.rollNo) === String(studentId)) {
      return { ...s, mentorshipNotes: String(note || "") };
    }
    return s;
  });
  writeStudentsStore(nextRoster);
  broadcastRosterUpdate({ action: "note", studentId });
}

export function buildMissingEmailCsvTemplate(students) {
  const header = "roll_no,name,class_id,email";
  const rows = (students || []).map(
    (s) =>
      `${s.rollNo},"${String(s.name || "").replace(/"/g, '""')}",${s.className || s.classId},${s.email || ""}`
  );
  return [header, ...rows].join("\n");
}

function splitCsvLine(line, delimiter) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseStudentEmailCsv(csvText, existingRoster = []) {
  const lines = String(csvText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { validRows: [], invalidRows: [], skippedBlankEmailCount: 0 };
  }

  const firstLine = lines[0];
  const delimiter =
    firstLine.includes("\t") && !firstLine.includes(",")
      ? "\t"
      : firstLine.includes(";") && !firstLine.includes(",")
      ? ";"
      : ",";

  const firstCells = splitCsvLine(firstLine, delimiter).map((c) => c.toLowerCase());
  const hasHeader = firstCells.some(
    (c) => c.includes("roll") || c.includes("email") || c.includes("name")
  );

  let rollIdx = 0;
  let emailIdx;
  let startRow = 0;

  if (hasHeader) {
    startRow = 1;
    rollIdx = firstCells.findIndex((c) => c === "roll_no" || c === "roll" || c.includes("roll"));
    emailIdx = firstCells.findIndex((c) => c === "email" || c.includes("email"));
    if (rollIdx === -1) rollIdx = 0;
    if (emailIdx === -1) emailIdx = firstCells.length - 1;
  } else {
    emailIdx = firstCells.length >= 4 ? 3 : firstCells.length === 3 ? 2 : 1;
  }

  const roster = existingRoster.length > 0 ? existingRoster : getRosterSnapshot();
  const rosterByRoll = new Map(roster.map((s) => [Number(s.rollNo), s]));
  const rosterEmailOwner = new Map();
  for (const s of roster) {
    if (s.email) {
      rosterEmailOwner.set(s.email.toLowerCase(), s);
    }
  }

  const seenRolls = new Set();
  const seenEmails = new Set();
  const validRows = [];
  const invalidRows = [];
  let skippedBlankEmailCount = 0;

  for (let i = startRow; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i], delimiter);
    const rawRoll = cells[rollIdx] ?? "";
    const numericRoll = extractNumericRoll(rawRoll);
    const rawEmail = (cells[emailIdx] ?? "").trim().toLowerCase();

    if (!rawEmail) {
      skippedBlankEmailCount++;
      continue;
    }

    const matchedStudent = numericRoll ? rosterByRoll.get(numericRoll) : null;

    if (!numericRoll) {
      invalidRows.push({ line: i + 1, roll_no: rawRoll, email: rawEmail, reason: "Invalid roll number" });
      continue;
    }

    if (roster.length > 0 && !matchedStudent) {
      invalidRows.push({
        line: i + 1,
        roll_no: numericRoll,
        email: rawEmail,
        reason: "Roll number not found in Attendance Register"
      });
      continue;
    }

    if (!EMAIL_REGEX.test(rawEmail)) {
      invalidRows.push({
        line: i + 1,
        roll_no: numericRoll,
        name: matchedStudent?.name,
        email: rawEmail,
        reason: "Invalid email format"
      });
      continue;
    }

    if (seenRolls.has(numericRoll)) {
      invalidRows.push({
        line: i + 1,
        roll_no: numericRoll,
        name: matchedStudent?.name,
        email: rawEmail,
        reason: "Duplicate roll number in import"
      });
      continue;
    }

    if (seenEmails.has(rawEmail)) {
      invalidRows.push({
        line: i + 1,
        roll_no: numericRoll,
        name: matchedStudent?.name,
        email: rawEmail,
        reason: "Duplicate email address in import"
      });
      continue;
    }

    const existingOwner = rosterEmailOwner.get(rawEmail);
    if (existingOwner && Number(existingOwner.rollNo) !== numericRoll) {
      invalidRows.push({
        line: i + 1,
        roll_no: numericRoll,
        name: matchedStudent?.name,
        email: rawEmail,
        reason: `Email already assigned to Roll ${existingOwner.rollNo} (${existingOwner.name})`
      });
      continue;
    }

    seenRolls.add(numericRoll);
    seenEmails.add(rawEmail);

    validRows.push({
      line: i + 1,
      roll_no: numericRoll,
      name: matchedStudent?.name || null,
      class_id: matchedStudent?.className || null,
      existingEmail: matchedStudent?.email || null,
      existingVerified: Boolean(matchedStudent?.emailVerified),
      existingIsDemo: Boolean(matchedStudent?.emailIsDemo),
      email: rawEmail
    });
  }

  return { validRows, invalidRows, skippedBlankEmailCount };
}

export async function importStudentEmailsCsv(records, { overwriteUnverified = false } = {}) {
  const roster = initializeStudentsStore();
  let updatedCount = 0;
  let skippedVerifiedCount = 0;
  let skippedExistingCount = 0;

  const byRoll = new Map(roster.map((s) => [Number(s.rollNo), s]));

  for (const row of records || []) {
    const roll = Number(row.roll_no);
    const nextEmail = validateOptionalEmail(row.email);
    const target = byRoll.get(roll);
    if (!target || !nextEmail) continue;

    if (target.emailVerified && target.email) {
      skippedVerifiedCount++;
      continue;
    }
    if (target.email && !target.emailIsDemo && !overwriteUnverified) {
      skippedExistingCount++;
      continue;
    }

    assertUniqueEmail(Array.from(byRoll.values()), nextEmail, roll);
    byRoll.set(
      roll,
      formatStudentRecord({
        ...target,
        email: nextEmail,
        emailIsDemo: false
      })
    );
    updatedCount++;
  }

  writeStudentsStore(Array.from(byRoll.values()));
  const summary = { updatedCount, skippedVerifiedCount, skippedExistingCount };
  broadcastRosterUpdate({ action: "csv_email_import", summary });
  return summary;
}

export function resetDemoRegisterData() {
  const freshStudents = buildInitial80SeedStudents();
  writeStudentsStore(freshStudents);
  try {
    localStorage.setItem(CLASSES_STORE_KEY, JSON.stringify(DEFAULT_CLASSES));
    localStorage.removeItem("unisphere_faculty_classes");
    localStorage.removeItem("unisphere_faculty_students");
  } catch {
    // Non-fatal
  }
  broadcastRosterUpdate({ action: "reset_demo" });
  return freshStudents;
}

export function syncStudentsAfterRollCall(updatedStudents) {
  if (!Array.isArray(updatedStudents)) return [];
  const written = writeStudentsStore(updatedStudents);
  broadcastRosterUpdate({ action: "roll_call_saved" });
  return written;
}
