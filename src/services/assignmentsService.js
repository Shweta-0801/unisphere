import { invokeAssignmentEmailEdgeFunction } from "../lib/supabaseClient";
import { initialTeacherAssignments } from "../data/teacherData";
import {
  SUBJECTS_CATALOG,
  canonicalizeClassId,
  fetchAttendanceRoster,
  fetchClassesFromSupabase
} from "./attendanceService";

export const ASSIGNMENTS_STORE_KEY = "unisphere_assignments_v3";
export const LEGACY_ASSIGNMENTS_KEY = "unisphere_faculty_assignments";
const inFlightNotificationDispatches = new Map();

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_LOCAL_DATA_URL_BYTES = 350 * 1024;

export const ALLOWED_ATTACHMENT_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".xls",
  ".xlsx",
  ".txt",
  ".zip"
];

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "application/zip",
  "application/x-zip-compressed"
]);

export function validateAttachmentFile(file) {
  if (!file) return null;
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return `Attachment "${file.name}" exceeds the 10 MB limit.`;
  }
  const lowerName = (file.name || "").toLowerCase();
  const hasAllowedExt = ALLOWED_ATTACHMENT_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime = !file.type || ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type);
  if (!hasAllowedExt || !hasAllowedMime) {
    return `Unsupported file format for "${file.name}". Allowed: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, ZIP.`;
  }
  return null;
}

function normalizeStatus(rawStatus) {
  const s = String(rawStatus || "published").trim().toLowerCase();
  if (s === "draft" || s === "archived") return s;
  return "published";
}

function normalizeAssignmentRecord(raw) {
  const classId = canonicalizeClassId(raw.classId || raw.class_id || raw.classCode);
  const subjectCode = raw.subjectCode || raw.subjectId || raw.classCode || "CS-301";
  const matchedSubject =
    SUBJECTS_CATALOG.find((s) => s.id === subjectCode || s.code === subjectCode) ||
    SUBJECTS_CATALOG[0];

  const submissions = Array.isArray(raw.submissions) ? raw.submissions : [];
  const submittedOnly = submissions.filter((s) => s.status && s.status !== "Not Submitted");
  const pendingCount = submittedOnly.filter((s) => s.status === "Pending Review").length;
  const gradedCount = submittedOnly.filter((s) => s.status === "Graded").length;

  return {
    id: raw.id || `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: raw.title || "Untitled Assignment",
    description: raw.description || "",
    status: normalizeStatus(raw.status),
    publishDate: raw.publishDate || raw.publish_date || raw.createdDate || new Date().toISOString().split("T")[0],
    deadline: raw.deadline || raw.dueDate || new Date().toISOString().split("T")[0],
    maxMarks: raw.maxMarks ?? raw.totalMarks ?? null,
    classId,
    classCode: classId,
    className: raw.className || classId,
    subjectId: matchedSubject.id,
    subjectCode: matchedSubject.code,
    subjectName: raw.subjectName || matchedSubject.name,
    teacherId: raw.teacherId || "fac-ananya",
    teacherName: raw.teacherName || "Dr. Ananya Sharma",
    category: raw.category || "Written / Digital",
    attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    submissions,
    totalSubmissions: submittedOnly.length,
    pendingGrading: pendingCount,
    gradedCount,
    notificationSummary: raw.notificationSummary || null,
    notificationLogs: Array.isArray(raw.notificationLogs) ? raw.notificationLogs : [],
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString()
  };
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

function writeAssignmentsStore(assignments) {
  const normalized = assignments.map(normalizeAssignmentRecord);
  try {
    localStorage.setItem(ASSIGNMENTS_STORE_KEY, JSON.stringify(normalized));
    localStorage.setItem(LEGACY_ASSIGNMENTS_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.error("Failed saving assignments to localStorage:", err);
  }
  return normalized;
}

export function broadcastAssignmentsUpdate(detail = {}) {
  try {
    window.dispatchEvent(new Event("storage"));
    window.dispatchEvent(new CustomEvent("unisphere:assignments-updated", { detail }));
  } catch {
    // Non-fatal
  }
}

export function initializeAssignmentsStore() {
  const existing = readJsonArray(ASSIGNMENTS_STORE_KEY);
  if (existing) {
    return existing.map(normalizeAssignmentRecord);
  }

  const legacy = readJsonArray(LEGACY_ASSIGNMENTS_KEY);
  const source = legacy && legacy.length > 0 ? legacy : initialTeacherAssignments;
  return writeAssignmentsStore(source);
}

export async function fetchTeacherFormMetadata() {
  const classes = await fetchClassesFromSupabase();
  return {
    classes: classes.map((c) => ({
      id: c.id,
      name: c.name || c.id,
      section: c.section || "",
      semester: c.semester || "",
      department: c.department || "Computer Science & Engineering"
    })),
    subjects: SUBJECTS_CATALOG
  };
}

export async function fetchClassEligibilitySummary(classId) {
  const target = canonicalizeClassId(classId);
  const roster = await fetchAttendanceRoster({ classId: target });
  let eligibleWithEmail = 0;
  let demoPlaceholderCount = 0;
  let missingEmailCount = 0;

  for (const st of roster) {
    if (!st.email) {
      missingEmailCount++;
    } else if (st.emailIsDemo) {
      demoPlaceholderCount++;
    } else {
      eligibleWithEmail++;
    }
  }

  return {
    totalActiveStudents: roster.length,
    eligibleWithEmail,
    demoPlaceholderCount,
    missingEmailCount
  };
}

export async function fetchTeacherAssignments() {
  return initializeAssignmentsStore().sort(
    (a, b) => new Date(b.createdAt || b.publishDate).getTime() - new Date(a.createdAt || a.publishDate).getTime()
  );
}

export async function fetchStudentAssignments({ studentId, rollNo, classIds } = {}) {
  const all = initializeAssignmentsStore();
  const activeClasses = Array.isArray(classIds) && classIds.length > 0
    ? classIds.map(canonicalizeClassId)
    : ["CSE-A"];
  const allowedSet = new Set(activeClasses);

  const visible = all
    .filter((a) => a.status === "published" && allowedSet.has(canonicalizeClassId(a.classId)))
    .map((a) => {
      const mySubmission =
        (a.submissions || []).find(
          (sub) =>
            (studentId && String(sub.studentId) === String(studentId)) ||
            (rollNo && String(sub.rollNo) === String(rollNo))
        ) || null;
      return { ...a, mySubmission };
    })
    .sort(
      (a, b) => new Date(b.createdAt || b.publishDate).getTime() - new Date(a.createdAt || a.publishDate).getTime()
    );

  return {
    activeClasses: activeClasses.map((id) => ({ id, name: id })),
    assignments: visible
  };
}

function readSmallFileAsDataUrl(file) {
  return new Promise((resolve) => {
    if (!file || file.size > MAX_LOCAL_DATA_URL_BYTES) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export async function saveAssignmentWithOptionalAttachment({
  existingId,
  title,
  subjectId,
  classId,
  publishDate,
  deadline,
  maxMarks,
  description,
  status,
  teacherId,
  teacherName,
  attachmentFile,
  removeAttachmentId
}) {
  const targetClassId = canonicalizeClassId(classId);
  const assignments = initializeAssignmentsStore();
  const subjectObj =
    SUBJECTS_CATALOG.find((s) => s.id === subjectId || s.code === subjectId) || SUBJECTS_CATALOG[0];

  if (attachmentFile) {
    const fileErr = validateAttachmentFile(attachmentFile);
    if (fileErr) throw new Error(fileErr);
  }

  let newAttachment = null;
  if (attachmentFile) {
    const localDataUrl = await readSmallFileAsDataUrl(attachmentFile);
    newAttachment = {
      id: `att-${Date.now()}`,
      file_name: attachmentFile.name,
      mime_type: attachmentFile.type || "application/octet-stream",
      file_size_bytes: attachmentFile.size,
      localDataUrl
    };
  }

  let savedRecord;
  if (existingId) {
    const next = assignments.map((asg) => {
      if (asg.id !== existingId) return asg;
      let nextAttachments = [...(asg.attachments || [])];
      if (removeAttachmentId) {
        nextAttachments = nextAttachments.filter((a) => a.id !== removeAttachmentId);
      }
      if (newAttachment) {
        nextAttachments = [newAttachment];
      }
      savedRecord = normalizeAssignmentRecord({
        ...asg,
        title: title.trim(),
        subjectId: subjectObj.id,
        subjectCode: subjectObj.code,
        subjectName: subjectObj.name,
        classId: targetClassId,
        classCode: targetClassId,
        publishDate,
        deadline,
        maxMarks: maxMarks === "" || maxMarks === null ? null : Number(maxMarks),
        description: description.trim(),
        status: normalizeStatus(status),
        attachments: nextAttachments,
        updatedAt: new Date().toISOString()
      });
      return savedRecord;
    });
    writeAssignmentsStore(next);
  } else {
    savedRecord = normalizeAssignmentRecord({
      id: `asg-${Date.now()}`,
      title: title.trim(),
      subjectId: subjectObj.id,
      subjectCode: subjectObj.code,
      subjectName: subjectObj.name,
      classId: targetClassId,
      classCode: targetClassId,
      publishDate,
      deadline,
      maxMarks: maxMarks === "" || maxMarks === null ? null : Number(maxMarks),
      description: description.trim(),
      status: normalizeStatus(status),
      teacherId: teacherId || "fac-ananya",
      teacherName: teacherName || "Dr. Ananya Sharma",
      attachments: newAttachment ? [newAttachment] : [],
      submissions: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    writeAssignmentsStore([savedRecord, ...assignments]);
  }

  broadcastAssignmentsUpdate({ action: existingId ? "updated" : "created", assignmentId: savedRecord.id });
  return savedRecord;
}

export async function updateAssignmentLifecycleStatus(assignmentId, newStatus) {
  const assignments = initializeAssignmentsStore();
  let updatedRow = null;
  const next = assignments.map((a) => {
    if (a.id !== assignmentId) return a;
    updatedRow = normalizeAssignmentRecord({
      ...a,
      status: normalizeStatus(newStatus),
      updatedAt: new Date().toISOString()
    });
    return updatedRow;
  });
  if (!updatedRow) throw new Error("Assignment not found.");
  writeAssignmentsStore(next);
  broadcastAssignmentsUpdate({ action: "status", assignmentId });
  return updatedRow;
}

export async function deleteAssignmentAndAttachments(assignment) {
  const assignments = initializeAssignmentsStore();
  const next = assignments.filter((a) => a.id !== assignment.id);
  writeAssignmentsStore(next);
  broadcastAssignmentsUpdate({ action: "deleted", assignmentId: assignment.id });
}

export async function getAttachmentSignedDownloadUrl(attachmentOrPath) {
  if (typeof attachmentOrPath === "object" && attachmentOrPath?.localDataUrl) {
    return attachmentOrPath.localDataUrl;
  }
  throw new Error(
    "Attachment metadata is saved locally in browser storage; full binary file preview applies to files under 350 KB."
  );
}

export async function triggerAssignmentEmailNotifications(
  assignmentId,
  { retryFailedOnly = false } = {}
) {
  if (inFlightNotificationDispatches.has(assignmentId)) {
    return inFlightNotificationDispatches.get(assignmentId);
  }

  const dispatchPromise = (async () => {
    const assignments = initializeAssignmentsStore();
    const assignment = assignments.find((a) => a.id === assignmentId);
    if (!assignment) {
      throw new Error("Assignment not found in localStorage.");
    }
    if (assignment.status !== "published") {
      throw new Error("Only published assignments can send email notifications.");
    }

    const existingSummary = assignment.notificationSummary || {};
    const alreadyCleanlyDispatched =
      !retryFailedOnly &&
      Boolean(existingSummary.lastDispatchedAt) &&
      !existingSummary.lastError &&
      (existingSummary.failedCount || 0) === 0 &&
      ((existingSummary.sentCount || 0) > 0 || Boolean(existingSummary.demoRoutedEmailSent));

    if (alreadyCleanlyDispatched) {
      return {
        ...existingSummary,
        resendConfigured: true,
        alreadyDispatched: true,
        results: assignment.notificationLogs || []
      };
    }

    const classId = canonicalizeClassId(assignment.classId);
    const roster = await fetchAttendanceRoster({ classId });
    const classes = await fetchClassesFromSupabase();
    const classInfo = classes.find((c) => c.id === classId);
    const previousLogs = new Map(
      (assignment.notificationLogs || []).map((l) => [String(l.studentId ?? l.rollNo), l])
    );

    const studentsPayload = roster.map((st) => {
      const prev = previousLogs.get(String(st.id ?? st.rollNo));
      const wasDemoDelivered =
        Boolean(existingSummary.demoRoutedEmailSent) && prev?.status === "simulated_demo";
      return {
        id: st.id,
        rollNo: st.rollNo,
        name: st.name,
        email: st.email || null,
        emailIsDemo: Boolean(st.emailIsDemo),
        alreadySent: prev?.status === "sent" || wasDemoDelivered
      };
    });

    try {
      const summary = await invokeAssignmentEmailEdgeFunction({
        retryFailedOnly,
        assignment: {
          id: assignment.id,
          title: assignment.title,
          description: assignment.description,
          subjectName: `${assignment.subjectName} (${assignment.subjectCode})`,
          subjectShort: assignment.subjectCode || assignment.subjectName,
          teacherName: assignment.teacherName,
          classId,
          classLabel: classInfo ? `${classId} • ${classInfo.name}` : classId,
          publishDate: assignment.publishDate,
          deadline: assignment.deadline,
          maxMarks: assignment.maxMarks,
          status: assignment.status,
          attachments: (assignment.attachments || []).map((att) => ({
            file_name: att.file_name,
            file_size_bytes: att.file_size_bytes
          }))
        },
        students: studentsPayload
      });

      const resultMap = new Map(previousLogs);
      for (const r of summary.results || []) {
        resultMap.set(String(r.studentId ?? r.rollNo), r);
      }

      const dispatchError = !summary.resendConfigured
        ? "RESEND_API_KEY secret is not configured in Supabase Edge Functions."
        : summary.demoRouteError || null;

      const updatedSummary = {
        sentCount: (existingSummary.sentCount || 0) + (summary.sentCount || 0),
        alreadySentCount: summary.alreadySentCount || 0,
        simulatedDemoCount: Math.max(
          existingSummary.simulatedDemoCount || 0,
          summary.simulatedDemoCount || 0
        ),
        demoRoutedEmailSent:
          Boolean(existingSummary.demoRoutedEmailSent) || Boolean(summary.demoRoutedEmailSent),
        demoRecipient: summary.demoRecipient || existingSummary.demoRecipient || null,
        demoRouteError: summary.demoRouteError || null,
        failedCount: summary.failedCount || 0,
        skippedNoEmailCount: summary.skippedNoEmailCount || 0,
        skippedInvalidEmailCount: summary.skippedInvalidEmailCount || 0,
        lastError: dispatchError,
        lastDispatchedAt: new Date().toISOString()
      };

      const latestAssignments = initializeAssignmentsStore();
      const nextAssignments = latestAssignments.map((a) =>
        a.id === assignment.id
          ? {
              ...a,
              notificationSummary: updatedSummary,
              notificationLogs: Array.from(resultMap.values()),
              updatedAt: new Date().toISOString()
            }
          : a
      );
      writeAssignmentsStore(nextAssignments);
      broadcastAssignmentsUpdate({ action: "notified", assignmentId: assignment.id });

      return summary;
    } catch (err) {
      const errorMessage = err?.message || "Email notification Edge Function unavailable.";
      const latestAssignments = initializeAssignmentsStore();
      const nextAssignments = latestAssignments.map((a) =>
        a.id === assignment.id
          ? {
              ...a,
              notificationSummary: {
                ...existingSummary,
                lastError: errorMessage,
                lastAttemptedAt: new Date().toISOString()
              },
              updatedAt: new Date().toISOString()
            }
          : a
      );
      writeAssignmentsStore(nextAssignments);
      broadcastAssignmentsUpdate({ action: "notify_failed", assignmentId: assignment.id });
      throw err;
    }
  })();

  inFlightNotificationDispatches.set(assignmentId, dispatchPromise);
  try {
    return await dispatchPromise;
  } finally {
    inFlightNotificationDispatches.delete(assignmentId);
  }
}

export async function submitStudentAssignmentWork({
  assignmentId,
  studentId,
  rollNo,
  studentName,
  fileName,
  solutionUrl,
  notes
}) {
  const assignments = initializeAssignmentsStore();
  let updatedSub = null;
  const nowStr = new Date().toISOString().replace("T", " ").slice(0, 16);

  const next = assignments.map((a) => {
    if (a.id !== assignmentId) return a;
    const subs = [...(a.submissions || [])];
    const matchIdx = subs.findIndex(
      (s) =>
        (studentId && String(s.studentId) === String(studentId)) ||
        (rollNo && String(s.rollNo) === String(rollNo))
    );
    const payload = {
      id: matchIdx >= 0 ? subs[matchIdx].id : `sub-${Date.now()}`,
      studentId: studentId || rollNo,
      rollNo: String(rollNo || studentId || ""),
      studentName: studentName || "Student",
      status: "Pending Review",
      fileName: fileName || null,
      file_name: fileName || null,
      solutionUrl: solutionUrl?.trim() || null,
      solution_url: solutionUrl?.trim() || null,
      notes: notes?.trim() || null,
      submittedAt: nowStr,
      submitted_at: new Date().toISOString(),
      marks: null,
      feedback: ""
    };
    updatedSub = payload;
    if (matchIdx >= 0) {
      subs[matchIdx] = { ...subs[matchIdx], ...payload };
    } else {
      subs.push(payload);
    }
    return normalizeAssignmentRecord({ ...a, submissions: subs });
  });

  writeAssignmentsStore(next);
  broadcastAssignmentsUpdate({ action: "submitted", assignmentId });
  return updatedSub;
}

export async function gradeStudentAssignmentSubmission({
  assignmentId,
  submissionId,
  marks,
  feedback
}) {
  const assignments = initializeAssignmentsStore();
  const nowDate = new Date().toISOString().split("T")[0];
  let gradedRow = null;

  const next = assignments.map((a) => {
    if (assignmentId && a.id !== assignmentId) return a;
    const subs = (a.submissions || []).map((sub) => {
      if (sub.id !== submissionId) return sub;
      gradedRow = {
        ...sub,
        marks: Number(marks),
        feedback: (feedback || "").trim() || "Evaluated by faculty.",
        status: "Graded",
        gradedAt: nowDate
      };
      return gradedRow;
    });
    return normalizeAssignmentRecord({ ...a, submissions: subs });
  });

  writeAssignmentsStore(next);
  broadcastAssignmentsUpdate({ action: "graded", assignmentId });
  return gradedRow;
}

export function resetDemoAssignmentsData() {
  const fresh = writeAssignmentsStore(initialTeacherAssignments);
  broadcastAssignmentsUpdate({ action: "reset_demo" });
  return fresh;
}
