import { useState, useEffect, useMemo, useCallback } from "react";
import {
  FileText,
  BookOpen,
  Calendar,
  Clock,
  CheckCircle2,
  Plus,
  Upload,
  Search,
  Send,
  Paperclip,
  Trash2,
  X,
  Sparkles,
  Download,
  Mail,
  AlertCircle,
  Pencil,
  Archive,
  RefreshCw,
  Users
} from "lucide-react";
import { initialStudyMaterials, assignedClassesData } from "../../data/teacherData";
import { loadFromStorage, saveToStorage } from "../../utils/storage";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { isEmailFunctionConfigured } from "../../lib/supabaseClient";
import {
  ALLOWED_ATTACHMENT_EXTENSIONS,
  fetchTeacherFormMetadata,
  fetchClassEligibilitySummary,
  fetchTeacherAssignments,
  fetchStudentAssignments,
  validateAttachmentFile,
  saveAssignmentWithOptionalAttachment,
  updateAssignmentLifecycleStatus,
  deleteAssignmentAndAttachments,
  getAttachmentSignedDownloadUrl,
  triggerAssignmentEmailNotifications,
  submitStudentAssignmentWork,
  gradeStudentAssignmentSubmission
} from "../../services/assignmentsService";
import "./Assignments.css";

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Assignments({ initialMode = "student" }) {
  const MAT_KEY = "unisphere_faculty_study_materials";

  const { user } = useAuth();
  const { t, td } = useLanguage();

  // Strict role guard: students stay in student portal
  const isFacultyUser = user?.role === "Faculty" || user?.role === "Teacher";
  const portalMode = initialMode === "faculty" && isFacultyUser ? "faculty" : "student";

  const todayIso = () => new Date().toISOString().split("T")[0];
  const defaultDeadlineIso = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  };

  // Assignments & metadata state (persisted in localStorage)
  const [assignments, setAssignments] = useState([]);
  const [studentActiveClasses, setStudentActiveClasses] = useState([]);
  const [studyMaterials, setStudyMaterials] = useState(() =>
    loadFromStorage(MAT_KEY, initialStudyMaterials)
  );
  const [teacherClasses, setTeacherClasses] = useState([]);
  const [teacherSubjects, setTeacherSubjects] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Active Tab & Filters
  const [activeTab, setActiveTab] = useState("assignments");
  const [searchQuery, setSearchQuery] = useState("");
  const [studentStatusFilter, setStudentStatusFilter] = useState("all");
  const [teacherStatusFilter, setTeacherStatusFilter] = useState("all");

  // Teacher Modals
  const [isAssignmentModalOpen, setIsAssignmentModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [activeGradingAsg, setActiveGradingAsg] = useState(null);

  // Teacher Assignment Form State
  const [formTitle, setFormTitle] = useState("");
  const [formSubjectId, setFormSubjectId] = useState("");
  const [formClassId, setFormClassId] = useState("CSE-A");
  const [formPublishDate, setFormPublishDate] = useState(todayIso);
  const [formDeadline, setFormDeadline] = useState(defaultDeadlineIso);
  const [formMaxMarks, setFormMaxMarks] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formAttachmentFile, setFormAttachmentFile] = useState(null);
  const [existingAttachment, setExistingAttachment] = useState(null);
  const [removeExistingAttachment, setRemoveExistingAttachment] = useState(null);
  const [formError, setFormError] = useState("");
  const [isSavingAssignment, setIsSavingAssignment] = useState(false);

  // Live Attendance Register recipient eligibility count
  const [eligibilityStats, setEligibilityStats] = useState({
    totalActiveStudents: 0,
    eligibleWithEmail: 0,
    missingEmailCount: 0
  });
  const [loadingEligibility, setLoadingEligibility] = useState(false);

  // Per-assignment notification status / action state
  const [notifyingAsgId, setNotifyingAsgId] = useState(null);

  // Study material upload state
  const [matTitle, setMatTitle] = useState("");
  const [matClassId, setMatClassId] = useState("cls-1");
  const [matUnit, setMatUnit] = useState("Unit 3");
  const [matType, setMatType] = useState("Lecture Slides");
  const [matDescription, setMatDescription] = useState("");

  const [gradingInputs, setGradingInputs] = useState({});

  // Student Submission Modal State
  const [activeSubmitAsg, setActiveSubmitAsg] = useState(null);
  const [submissionFileName, setSubmissionFileName] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [submissionNotes, setSubmissionNotes] = useState("");
  const [submissionError, setSubmissionError] = useState("");
  const [isSubmittingWork, setIsSubmittingWork] = useState(false);

  // Toast Feedback
  const [toastMessage, setToastMessage] = useState(null);
  const [toastIsError, setToastIsError] = useState(false);
  const showToast = (msg, isError = false) => {
    setToastIsError(isError);
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  const studentRollNo = user?.rollNo;
  const studentId = user?.studentId;
  const studentNumericRoll = user?.numericRollNo;
  const studentClassIds = user?.classIds;

  // Load Assignments from unified localStorage store
  const loadAssignmentsData = useCallback(async () => {
    setLoadError("");
    try {
      if (portalMode === "faculty") {
        const [meta, asgs] = await Promise.all([
          fetchTeacherFormMetadata(),
          fetchTeacherAssignments()
        ]);
        setTeacherClasses(meta.classes);
        setTeacherSubjects(meta.subjects);
        setAssignments(asgs);

        if (meta.classes.length > 0) {
          setFormClassId((prev) =>
            meta.classes.some((c) => c.id === prev) ? prev : meta.classes[0].id
          );
        }
        if (meta.subjects.length > 0) {
          setFormSubjectId((prev) =>
            meta.subjects.some((s) => s.id === prev) ? prev : meta.subjects[0].id
          );
        }
      } else {
        const { activeClasses, assignments: studentAsgs } = await fetchStudentAssignments({
          studentId,
          rollNo: studentNumericRoll || studentRollNo,
          classIds: studentClassIds
        });
        setStudentActiveClasses(activeClasses);
        setAssignments(studentAsgs);
      }
    } catch (err) {
      console.error("Error loading assignments:", err);
      setLoadError(err?.message || "Failed to load assignments.");
    } finally {
      setIsLoading(false);
    }
  }, [portalMode, studentId, studentNumericRoll, studentRollNo, studentClassIds]);

  useEffect(() => {
    Promise.resolve().then(() => loadAssignmentsData());
    const handleSync = () => loadAssignmentsData();
    window.addEventListener("unisphere:assignments-updated", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("unisphere:assignments-updated", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [loadAssignmentsData]);

  // Listen to Attendance Register updates so eligibility stays synchronized
  useEffect(() => {
    const handleRosterUpdate = () => {
      if (isAssignmentModalOpen && formClassId && portalMode === "faculty") {
        fetchClassEligibilitySummary(formClassId)
          .then(setEligibilityStats)
          .catch(() => {});
      }
    };
    window.addEventListener("unisphere:roster-updated", handleRosterUpdate);
    return () => window.removeEventListener("unisphere:roster-updated", handleRosterUpdate);
  }, [isAssignmentModalOpen, formClassId, portalMode]);

  // Fetch Attendance Register recipient count whenever target class changes in modal
  useEffect(() => {
    if (!isAssignmentModalOpen || portalMode !== "faculty" || !formClassId) {
      return;
    }
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoadingEligibility(true);
        return fetchClassEligibilitySummary(formClassId);
      })
      .then((stats) => {
        if (!cancelled) setEligibilityStats(stats);
      })
      .catch(() => {
        if (!cancelled) {
          setEligibilityStats({
            totalActiveStudents: 0,
            eligibleWithEmail: 0,
            demoPlaceholderCount: 0,
            missingEmailCount: 0
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingEligibility(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAssignmentModalOpen, formClassId, portalMode]);

  useEffect(() => {
    saveToStorage(MAT_KEY, studyMaterials);
  }, [studyMaterials]);

  // Filtered assignments (Teacher)
  const filteredTeacherAssignments = useMemo(() => {
    let list = assignments;
    if (teacherStatusFilter !== "all") {
      list = list.filter((a) => a.status === teacherStatusFilter);
    }
    const q = searchQuery.toLowerCase().trim();
    if (!q) return list;
    return list.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.classCode?.toLowerCase().includes(q) ||
        a.subjectName?.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q)
    );
  }, [assignments, searchQuery, teacherStatusFilter]);

  const getStudentSubmission = useCallback(
    (asg) => {
      if (asg.mySubmission) return asg.mySubmission;
      if (!asg.submissions || !Array.isArray(asg.submissions)) return null;
      return asg.submissions.find(
        (s) =>
          (studentId && String(s.studentId) === String(studentId)) ||
          (studentRollNo && String(s.rollNo) === String(studentRollNo))
      );
    },
    [studentRollNo, studentId]
  );

  // Filtered assignments (Student)
  const studentAssignments = useMemo(() => {
    let list = assignments;
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      list = list.filter(
        (a) =>
          a.title?.toLowerCase().includes(q) ||
          a.classCode?.toLowerCase().includes(q) ||
          a.subjectName?.toLowerCase().includes(q) ||
          a.description?.toLowerCase().includes(q)
      );
    }

    if (studentStatusFilter === "pending") {
      return list.filter((a) => {
        const sub = getStudentSubmission(a);
        return !sub || sub.status === "Not Submitted";
      });
    }
    if (studentStatusFilter === "submitted") {
      return list.filter((a) => {
        const sub = getStudentSubmission(a);
        return sub && sub.status === "Pending Review";
      });
    }
    if (studentStatusFilter === "graded") {
      return list.filter((a) => {
        const sub = getStudentSubmission(a);
        return sub && sub.status === "Graded";
      });
    }
    return list;
  }, [assignments, searchQuery, studentStatusFilter, getStudentSubmission]);

  // Filtered study materials
  const filteredMaterials = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return studyMaterials;
    return studyMaterials.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.classCode.toLowerCase().includes(q) ||
        m.unit.toLowerCase().includes(q)
    );
  }, [studyMaterials, searchQuery]);

  // Open Create or Edit Assignment Modal
  const openCreateModal = () => {
    setEditingAssignment(null);
    setFormTitle("");
    setFormSubjectId(teacherSubjects[0]?.id || "CS-301");
    setFormClassId(teacherClasses[0]?.id || "CSE-A");
    setFormPublishDate(todayIso());
    setFormDeadline(defaultDeadlineIso());
    setFormMaxMarks("");
    setFormDescription("");
    setFormAttachmentFile(null);
    setExistingAttachment(null);
    setRemoveExistingAttachment(null);
    setFormError("");
    setIsAssignmentModalOpen(true);
  };

  const openEditModal = (asg) => {
    setEditingAssignment(asg);
    setFormTitle(asg.title || "");
    setFormSubjectId(asg.subjectId || teacherSubjects[0]?.id || "CS-301");
    setFormClassId(asg.classId || asg.classCode || "CSE-A");
    setFormPublishDate(asg.publishDate || todayIso());
    setFormDeadline(asg.deadline || asg.dueDate || defaultDeadlineIso());
    setFormMaxMarks(asg.maxMarks !== null && asg.maxMarks !== undefined ? String(asg.maxMarks) : "");
    setFormDescription(asg.description || "");
    setFormAttachmentFile(null);
    setExistingAttachment((asg.attachments || [])[0] || null);
    setRemoveExistingAttachment(null);
    setFormError("");
    setIsAssignmentModalOpen(true);
  };

  const handleAttachmentFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setFormError("");
    if (!file) {
      setFormAttachmentFile(null);
      return;
    }
    const validationError = validateAttachmentFile(file);
    if (validationError) {
      setFormError(validationError);
      setFormAttachmentFile(null);
      e.target.value = "";
      return;
    }
    setFormAttachmentFile(file);
    if (existingAttachment) {
      setRemoveExistingAttachment(existingAttachment);
    }
  };

  // Save as Draft OR Publish Assignment
  const handleSaveAssignment = async (targetStatus) => {
    setFormError("");

    if (!formTitle.trim()) {
      setFormError("Assignment title is required.");
      return;
    }
    if (!formSubjectId) {
      setFormError("Please select a subject.");
      return;
    }
    if (!formClassId) {
      setFormError("Please select a target class / group.");
      return;
    }
    if (!formDescription.trim()) {
      setFormError("Assignment description / instructions are required.");
      return;
    }
    if (!formPublishDate || !formDeadline) {
      setFormError("Both publishing date and submission deadline are required.");
      return;
    }
    if (formDeadline < formPublishDate) {
      setFormError("Submission deadline cannot precede the publishing date.");
      return;
    }
    if (formMaxMarks !== "" && (!Number.isFinite(Number(formMaxMarks)) || Number(formMaxMarks) <= 0)) {
      setFormError("Maximum marks must be a positive number (or leave blank).");
      return;
    }

    const wasAlreadyPublished = editingAssignment?.status === "published";
    setIsSavingAssignment(true);
    try {
      const saved = await saveAssignmentWithOptionalAttachment({
        existingId: editingAssignment?.id || null,
        title: formTitle.trim(),
        subjectId: formSubjectId,
        classId: formClassId,
        description: formDescription.trim(),
        publishDate: formPublishDate,
        deadline: formDeadline,
        maxMarks: formMaxMarks === "" ? null : Number(formMaxMarks),
        status: targetStatus,
        teacherId: user?.teacherId || "fac-ananya",
        teacherName: user?.name || "Dr. Ananya Sharma",
        attachmentFile: formAttachmentFile,
        removeAttachmentId: removeExistingAttachment?.id || null
      });

      setIsAssignmentModalOpen(false);
      await loadAssignmentsData();

      if (targetStatus === "draft") {
        showToast(`Draft "${saved.title}" saved in localStorage. No emails sent.`);
        return;
      }

      // If editing an already published assignment, do NOT re-trigger duplicate "new assignment" blast
      if (wasAlreadyPublished) {
        showToast(`Published assignment "${saved.title}" updated in localStorage & Student Portal.`);
        return;
      }

      if (!isEmailFunctionConfigured) {
        showToast(
          `Assignment "${saved.title}" saved locally! Configure VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to trigger Edge Function email delivery.`,
          true
        );
        return;
      }

      // Newly published: automatically invoke stateless Resend Edge Function for notifications
      setNotifyingAsgId(saved.id);
      try {
        const res = await triggerAssignmentEmailNotifications(saved.id);
        await loadAssignmentsData();

        if (!res.resendConfigured) {
          showToast(
            `Assignment "${saved.title}" published successfully, but email delivery could not be initiated (RESEND_API_KEY is not configured on Supabase).`,
            true
          );
        } else if (res.failedCount > 0 || (res.simulatedDemoCount > 0 && !res.demoRoutedEmailSent)) {
          showToast(
            `Assignment "${saved.title}" published. Some emails failed — ${res.sentCount} sent, ${res.failedCount} failed${
              res.skippedNoEmailCount > 0 ? `, ${res.skippedNoEmailCount} missing email` : ""
            }${res.demoRouteError ? ` (${res.demoRouteError})` : ""}.`,
            true
          );
        } else if (res.sentCount > 0 || res.demoRoutedEmailSent) {
          showToast(
            `Assignment "${saved.title}" published successfully. Email notifications sent successfully (${res.sentCount} real sent${
              res.simulatedDemoCount
                ? ` • ${res.simulatedDemoCount} demo student(s) routed to ${res.demoRecipient}`
                : ""
            }${res.skippedNoEmailCount > 0 ? ` • ${res.skippedNoEmailCount} missing email` : ""}).`
          );
        } else {
          showToast(
            `Assignment "${saved.title}" published successfully. No eligible student emails found in ${saved.classCode} (${res.skippedNoEmailCount || 0} missing email).`,
            true
          );
        }
      } catch (notifyErr) {
        console.error("Email notification dispatch warning:", notifyErr);
        await loadAssignmentsData();
        showToast(
          `Assignment "${saved.title}" published successfully, but email delivery could not be initiated (${notifyErr.message}).`,
          true
        );
      } finally {
        setNotifyingAsgId(null);
      }
    } catch (err) {
      setFormError(err?.message || "Failed to save assignment.");
    } finally {
      setIsSavingAssignment(false);
    }
  };

  // Publish from existing draft and automatically trigger batch email notifications
  const handlePublishDraft = async (asg) => {
    setNotifyingAsgId(asg.id);
    try {
      await updateAssignmentLifecycleStatus(asg.id, "published");
      await loadAssignmentsData();

      try {
        const res = await triggerAssignmentEmailNotifications(asg.id);
        await loadAssignmentsData();

        if (!res.resendConfigured) {
          showToast(
            `Assignment "${asg.title}" published successfully, but email delivery could not be initiated (RESEND_API_KEY missing in Supabase).`,
            true
          );
        } else if (res.failedCount > 0 || (res.simulatedDemoCount > 0 && !res.demoRoutedEmailSent)) {
          showToast(
            `Assignment "${asg.title}" published. Some emails failed — ${res.sentCount} sent, ${res.failedCount} failed${
              res.skippedNoEmailCount > 0 ? `, ${res.skippedNoEmailCount} missing email` : ""
            }${res.demoRouteError ? ` (${res.demoRouteError})` : ""}.`,
            true
          );
        } else if (res.sentCount > 0 || res.demoRoutedEmailSent) {
          showToast(
            `Assignment "${asg.title}" published successfully. Email notifications sent successfully (${res.sentCount} real sent${
              res.simulatedDemoCount
                ? ` • ${res.simulatedDemoCount} demo student(s) routed to ${res.demoRecipient}`
                : ""
            }).`
          );
        } else {
          showToast(
            `Assignment "${asg.title}" published successfully. No eligible email addresses found (${res.skippedNoEmailCount || 0} missing email).`,
            true
          );
        }
      } catch (notifyErr) {
        await loadAssignmentsData();
        showToast(
          `Assignment "${asg.title}" published successfully, but email delivery could not be initiated (${notifyErr.message}).`,
          true
        );
      }
    } catch (err) {
      showToast(err?.message || "Failed to publish assignment.", true);
    } finally {
      setNotifyingAsgId(null);
    }
  };

  const handleRetryNotifications = async (asg, retryFailedOnly = true) => {
    setNotifyingAsgId(asg.id);
    try {
      const res = await triggerAssignmentEmailNotifications(asg.id, { retryFailedOnly });
      await loadAssignmentsData();
      showToast(
        `Notification sync complete for "${asg.title}": Real sent ${res.sentCount}${
          res.simulatedDemoCount
            ? `, Demo ${
                res.demoRoutedEmailSent
                  ? `routed to ${res.demoRecipient} (${res.simulatedDemoCount} students)`
                  : `simulated (${res.simulatedDemoCount})`
              }`
            : ""
        }, Failed ${res.failedCount}, Missing email ${res.skippedNoEmailCount}.`,
        res.failedCount > 0 || !res.resendConfigured || (res.simulatedDemoCount > 0 && !res.demoRoutedEmailSent)
      );
    } catch (err) {
      showToast(err?.message || "Failed to trigger email notifications.", true);
    } finally {
      setNotifyingAsgId(null);
    }
  };

  const handleArchiveAssignment = async (asg) => {
    try {
      await updateAssignmentLifecycleStatus(asg.id, "archived");
      await loadAssignmentsData();
      showToast(`Archived "${asg.title}". Hidden from Student Portal.`);
    } catch (err) {
      showToast(err?.message || "Failed to archive assignment.", true);
    }
  };

  const handleDeleteAssignment = async (asg) => {
    if (!window.confirm(`Delete assignment "${asg.title}" and its attachments?`)) return;
    try {
      await deleteAssignmentAndAttachments(asg);
      await loadAssignmentsData();
      showToast(`Deleted "${asg.title}".`);
    } catch (err) {
      showToast(err?.message || "Failed to delete assignment.", true);
    }
  };

  const handleDownloadAttachment = async (attachment) => {
    try {
      const signedUrl = await getAttachmentSignedDownloadUrl(attachment);
      window.open(signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      showToast(err?.message || "Unable to preview attachment.", true);
    }
  };

  // Student Submission Modal
  const handleOpenStudentSubmit = (asg) => {
    setActiveSubmitAsg(asg);
    const existingSub = getStudentSubmission(asg);
    if (existingSub) {
      setSubmissionFileName(existingSub.file_name || existingSub.fileName || "");
      setSubmissionUrl(existingSub.solution_url || existingSub.solutionUrl || "");
      setSubmissionNotes(existingSub.notes || existingSub.studentNotes || "");
    } else {
      setSubmissionFileName(`${user?.rollNo || "student"}_Solution.pdf`);
      setSubmissionUrl("");
      setSubmissionNotes("");
    }
    setSubmissionError("");
  };

  const handleConfirmStudentSubmission = async (e) => {
    e.preventDefault();
    if (!submissionFileName.trim() && !submissionUrl.trim() && !submissionNotes.trim()) {
      setSubmissionError("Please attach a solution reference, URL, or solution notes.");
      return;
    }

    setIsSubmittingWork(true);
    try {
      await submitStudentAssignmentWork({
        assignmentId: activeSubmitAsg.id,
        studentId: user?.studentId || user?.rollNo || "student",
        rollNo: user?.numericRollNo || user?.rollNo || "101",
        studentName: user?.name || "Student",
        fileName: submissionFileName.trim(),
        solutionUrl: submissionUrl.trim(),
        notes: submissionNotes.trim()
      });
      setActiveSubmitAsg(null);
      await loadAssignmentsData();
      showToast(`Assignment "${activeSubmitAsg.title}" submitted successfully!`);
    } catch (err) {
      setSubmissionError(err?.message || "Failed to submit assignment.");
    } finally {
      setIsSubmittingWork(false);
    }
  };

  // Grading
  const handleOpenGradingModal = (asg) => {
    setActiveGradingAsg(asg);
    const initialGrades = {};
    (asg.submissions || []).forEach((sub) => {
      initialGrades[sub.id] = {
        marks: sub.marks !== null && sub.marks !== undefined ? sub.marks : "",
        feedback: sub.feedback || ""
      };
    });
    setGradingInputs(initialGrades);
  };

  const handleSaveGrade = async (submissionId) => {
    if (!activeGradingAsg) return;
    const gradeData = gradingInputs[submissionId] || {};
    if (gradeData.marks === "" || gradeData.marks === undefined) {
      showToast("Please enter a numeric score.", true);
      return;
    }

    const maxAllowed = activeGradingAsg.maxMarks || activeGradingAsg.totalMarks || 100;
    const numericScore = Math.min(Math.max(0, Number(gradeData.marks)), maxAllowed);

    try {
      await gradeStudentAssignmentSubmission({
        assignmentId: activeGradingAsg.id,
        submissionId,
        marks: numericScore,
        feedback: gradeData.feedback
      });
      await loadAssignmentsData();
      setActiveGradingAsg((prev) =>
        prev
          ? {
              ...prev,
              submissions: prev.submissions.map((s) =>
                s.id === submissionId
                  ? { ...s, marks: numericScore, feedback: gradeData.feedback, status: "Graded" }
                  : s
              )
            }
          : null
      );
      showToast("Grade and feedback saved in localStorage!");
    } catch (err) {
      showToast(err?.message || "Failed to save grade.", true);
    }
  };

  // Study Materials (preserved)
  const handleUploadMaterial = (e) => {
    e.preventDefault();
    if (!matTitle.trim()) {
      showToast("Please enter material title.", true);
      return;
    }
    const targetClass = assignedClassesData.find((c) => c.id === matClassId) || assignedClassesData[0];
    const newMat = {
      id: "mat-" + Date.now().toString(36),
      classId: targetClass.id,
      classCode: targetClass.code,
      title: matTitle.trim(),
      unit: matUnit,
      type: matType,
      size: "2.8 MB",
      uploadDate: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      description: matDescription.trim() || `Approved study material for ${targetClass.code} ${matUnit}.`
    };
    setStudyMaterials((prev) => [newMat, ...prev]);
    setMatTitle("");
    setMatDescription("");
    setIsUploadModalOpen(false);
    showToast(`Study resource "${newMat.title}" uploaded!`);
  };

  const handleDeleteMaterial = (matId) => {
    setStudyMaterials((prev) => prev.filter((m) => m.id !== matId));
    showToast("Study material removed.");
  };

  return (
    <div className="asg-root">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className="asg-toast"
          style={
            toastIsError
              ? { backgroundColor: "#6E1D2B", borderColor: "#E06C75", color: "#FFF5F6" }
              : undefined
          }
        >
          {toastIsError ? <AlertCircle size={16} /> : <Sparkles size={16} />}
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="asg-header-card">
        <div className="asg-header-left">
          <div className="asg-badge">
            <FileText size={13} />
            <span>
              {portalMode === "student"
                ? td("Student Coursework Portal")
                : td("Faculty Coursework Management")}
            </span>
          </div>
          <h1 className="asg-title">
            {portalMode === "student"
              ? td("Assignments & Submissions")
              : t("assignments.title", "Coursework & Assignments")}
          </h1>
          <p className="asg-subtitle">
            {portalMode === "student"
              ? `${user?.name || "Student"} (${user?.rollNo || "—"}) • ${
                  studentActiveClasses.length > 0
                    ? `Enrolled in: ${studentActiveClasses.map((c) => c.id).join(", ")}`
                    : td("No active Attendance Register class assigned yet")
                }`
              : t(
                  "assignments.subtitle",
                  "Create drafts or publish coursework linked directly to the Attendance Register for automatic Resend email notifications."
                )}
          </p>
        </div>

        <div className="asg-header-actions" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={loadAssignmentsData}
            className="asg-btn asg-btn-outline"
            title="Refresh from localStorage"
          >
            <RefreshCw size={15} />
            <span>{td("Refresh")}</span>
          </button>

          {portalMode === "faculty" &&
            (activeTab === "assignments" ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="asg-btn asg-btn-primary"
              >
                <Plus size={16} />
                <span>{t("assignments.createAsgBtn", "Create Assignment")}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="asg-btn asg-btn-primary"
              >
                <Upload size={16} />
                <span>{t("assignments.uploadMatBtn", "Upload Study Material")}</span>
              </button>
            ))}
        </div>
      </div>

      {/* Config / Load Error Banner */}
      {loadError && (
        <div className="asg-error-banner">
          <AlertCircle size={16} />
          <span>{loadError}</span>
          <button type="button" onClick={loadAssignmentsData} className="asg-btn asg-btn-outline">
            Retry
          </button>
        </div>
      )}

      {/* Primary Tabs */}
      <div className="asg-tabs-bar">
        <button
          type="button"
          onClick={() => {
            setActiveTab("assignments");
            setSearchQuery("");
          }}
          className={`asg-tab-btn ${activeTab === "assignments" ? "active" : ""}`}
        >
          <FileText size={15} />
          <span>
            {t("assignments.assignmentsTab", "Assignments")} ({assignments.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("materials");
            setSearchQuery("");
          }}
          className={`asg-tab-btn ${activeTab === "materials" ? "active" : ""}`}
        >
          <BookOpen size={15} />
          <span>
            {t("assignments.materialsTab", "Study Material")} ({studyMaterials.length})
          </span>
        </button>
      </div>

      {/* Search Bar & Filters */}
      <div className="asg-search-filters-row">
        <div className="asg-search-box">
          <Search size={16} className="asg-search-icon" />
          <input
            type="text"
            placeholder={
              activeTab === "assignments"
                ? td("Search assignments by title, subject, or class...")
                : td("Search study materials by title or topic...")
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="asg-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="asg-clear-btn"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {portalMode === "student" && activeTab === "assignments" && (
          <div className="asg-student-filter-chips">
            <button
              type="button"
              className={`filter-chip ${studentStatusFilter === "all" ? "active" : ""}`}
              onClick={() => setStudentStatusFilter("all")}
            >
              {t("common.all", "All")} ({assignments.length})
            </button>
            <button
              type="button"
              className={`filter-chip ${studentStatusFilter === "pending" ? "active" : ""}`}
              onClick={() => setStudentStatusFilter("pending")}
            >
              {td("Pending Submission")}
            </button>
            <button
              type="button"
              className={`filter-chip ${studentStatusFilter === "submitted" ? "active" : ""}`}
              onClick={() => setStudentStatusFilter("submitted")}
            >
              {td("Submitted / Under Review")}
            </button>
            <button
              type="button"
              className={`filter-chip ${studentStatusFilter === "graded" ? "active" : ""}`}
              onClick={() => setStudentStatusFilter("graded")}
            >
              {t("assignments.graded", "Graded")}
            </button>
          </div>
        )}

        {portalMode === "faculty" && activeTab === "assignments" && (
          <div className="asg-student-filter-chips">
            {["all", "published", "draft", "archived"].map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-chip ${teacherStatusFilter === st ? "active" : ""}`}
                onClick={() => setTeacherStatusFilter(st)}
              >
                {st === "all"
                  ? `${td("All")} (${assignments.length})`
                  : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: ASSIGNMENTS */}
      {activeTab === "assignments" &&
        (isLoading ? (
          <div className="asg-empty-state">
            <RefreshCw size={28} className="asg-empty-icon" />
            <h3>{td("Loading assignments...")}</h3>
            <p>{td("Loading assignments from localStorage...")}</p>
          </div>
        ) : portalMode === "student" ? (
          <div className="asg-grid">
            {studentAssignments.length === 0 ? (
              <div className="asg-empty-state">
                <FileText size={36} className="asg-empty-icon" />
                <h3>{td("No published assignments yet")}</h3>
                <p>
                  {studentActiveClasses.length === 0
                    ? td("You are not currently active in any Attendance Register class.")
                    : td("Published coursework for your enrolled class will appear here automatically.")}
                </p>
              </div>
            ) : (
              studentAssignments.map((asg) => {
                const sub = getStudentSubmission(asg);
                const isSubmitted = sub && sub.status !== "Not Submitted";
                const isGraded = sub && sub.status === "Graded";

                return (
                  <div key={asg.id} className="asg-card student-asg-card">
                    <div className="asg-card-top">
                      <span className="asg-card-class">
                        {asg.classCode} • {asg.subjectCode}
                      </span>
                      <span
                        className={`student-status-badge ${
                          isGraded
                            ? "status-badge-graded"
                            : isSubmitted
                            ? "status-badge-submitted"
                            : "status-badge-pending"
                        }`}
                      >
                        {isGraded
                          ? `✓ ${td("Graded")}`
                          : isSubmitted
                          ? `⏳ ${td("Under Evaluation")}`
                          : `● ${td("Pending Submission")}`}
                      </span>
                    </div>

                    <h3 className="asg-card-title">{asg.title}</h3>
                    <div className="asg-card-meta-line">
                      {asg.subjectName} • {td("Faculty:")} {asg.teacherName}
                    </div>
                    <p className="asg-card-desc">{asg.description}</p>

                    <div className="asg-card-info-strip">
                      <div className="asg-info-item">
                        <Calendar size={13} />
                        <span>
                          {td("Published:")} <strong>{asg.publishDate}</strong>
                        </span>
                      </div>
                      <div className="asg-info-item">
                        <Clock size={13} />
                        <span>
                          {td("Deadline:")} <strong>{asg.deadline}</strong>
                        </span>
                      </div>
                      {asg.maxMarks && (
                        <div className="asg-info-item">
                          <span>
                            {td("Max Marks:")} <strong>{asg.maxMarks}</strong>
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Attachments */}
                    {asg.attachments && asg.attachments.length > 0 && (
                      <div className="asg-attachments-box">
                        {asg.attachments.map((att) => (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => handleDownloadAttachment(att)}
                            className="asg-sub-file-btn"
                            title="Download assignment file"
                          >
                            <Download size={13} />
                            <span>
                              {att.file_name} ({formatFileSize(att.file_size_bytes)})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {isGraded && (
                      <div className="student-graded-box">
                        <div className="graded-score-row">
                          <span className="graded-score-label">{td("Evaluated Score:")}</span>
                          <span className="graded-score-val font-bold">
                            {sub.marks}
                            {asg.maxMarks ? ` / ${asg.maxMarks} Marks` : " Marks"}
                          </span>
                        </div>
                        {sub.feedback && (
                          <div className="graded-feedback-comment">
                            <strong>{td("Faculty Feedback:")}</strong> &ldquo;{sub.feedback}&rdquo;
                          </div>
                        )}
                      </div>
                    )}

                    {isSubmitted && !isGraded && (
                      <div className="student-submitted-box">
                        <span>
                          {td("Submitted:")} <code>{sub.file_name || sub.solution_url || "Notes"}</code>
                        </span>
                      </div>
                    )}

                    <div className="asg-card-footer-actions">
                      <button
                        type="button"
                        onClick={() => handleOpenStudentSubmit(asg)}
                        className={`asg-btn ${
                          isSubmitted ? "asg-btn-secondary" : "asg-btn-primary"
                        } full-width`}
                      >
                        {isGraded
                          ? td("View Evaluation & Submission")
                          : isSubmitted
                          ? td("Update / Re-submit Solution")
                          : td("Submit Solution")}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* FACULTY ASSIGNMENTS LISTING */
          <div className="asg-grid">
            {filteredTeacherAssignments.length === 0 ? (
              <div className="asg-empty-state">
                <FileText size={36} className="asg-empty-icon" />
                <h3>{td("No assignments found")}</h3>
                <p>{td('Click "Create Assignment" to author coursework or save a draft.')}</p>
              </div>
            ) : (
              filteredTeacherAssignments.map((asg) => {
                const rawSummary = asg.notificationSummary || {};
                const sentCount = rawSummary.sentCount ?? rawSummary.sent ?? 0;
                const demoCount = rawSummary.simulatedDemoCount ?? rawSummary.simulatedDemo ?? 0;
                const failedCount = rawSummary.failedCount ?? rawSummary.failed ?? 0;
                const skippedCount = rawSummary.skippedNoEmailCount ?? rawSummary.skippedNoEmail ?? 0;
                const hasDispatched = Boolean(rawSummary.lastDispatchedAt);
                const submittedCount = (asg.submissions || []).filter(
                  (s) => s.status !== "Not Submitted"
                ).length;

                return (
                  <div key={asg.id} className="asg-card">
                    <div className="asg-card-top">
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                        <span className="asg-card-class">{asg.classCode}</span>
                        <span className={`asg-lifecycle-badge status-${asg.status}`}>
                          {asg.status?.toUpperCase()}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="button"
                          onClick={() => openEditModal(asg)}
                          className="asg-delete-icon-btn"
                          title="Edit assignment"
                        >
                          <Pencil size={14} />
                        </button>
                        {asg.status !== "archived" && (
                          <button
                            type="button"
                            onClick={() => handleArchiveAssignment(asg)}
                            className="asg-delete-icon-btn"
                            title="Archive assignment"
                          >
                            <Archive size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteAssignment(asg)}
                          className="asg-delete-icon-btn"
                          title="Delete assignment"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <h3 className="asg-card-title">{asg.title}</h3>
                    <div className="asg-card-meta-line">
                      {asg.subjectName} ({asg.subjectCode})
                    </div>
                    <p className="asg-card-desc">{asg.description}</p>

                    <div className="asg-card-info-strip">
                      <div className="asg-info-item">
                        <Calendar size={13} />
                        <span>
                          Publish: <strong>{asg.publishDate}</strong>
                        </span>
                      </div>
                      <div className="asg-info-item">
                        <Clock size={13} />
                        <span>
                          Due: <strong>{asg.deadline}</strong>
                        </span>
                      </div>
                      <div className="asg-info-item">
                        <span>
                          Marks: <strong>{asg.maxMarks || "Unscored"}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Uploaded Attachments */}
                    {asg.attachments && asg.attachments.length > 0 && (
                      <div className="asg-attachments-box">
                        {asg.attachments.map((att) => (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => handleDownloadAttachment(att)}
                            className="asg-sub-file-btn"
                          >
                            <Paperclip size={13} />
                            <span>
                              {att.file_name} ({formatFileSize(att.file_size_bytes)})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Automatic Email Notification Delivery Status */}
                    {asg.status === "published" && (
                      <div className="asg-submission-progress">
                        <div className="asg-progress-text">
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                            <Mail size={13} />
                            {rawSummary.lastError ? (
                              <>
                                <strong>Email delivery could not be initiated:</strong>{" "}
                                <span>{rawSummary.lastError}</span>
                              </>
                            ) : hasDispatched ? (
                              failedCount > 0 ? (
                                <>
                                  <strong>Some emails failed:</strong> {sentCount} sent,{" "}
                                  <strong>{failedCount} failed</strong>
                                  {skippedCount > 0 && ` • ${skippedCount} missing email`}
                                </>
                              ) : (
                                <>
                                  <strong>Email notifications sent successfully:</strong>{" "}
                                  {sentCount} real sent
                                  {demoCount > 0 &&
                                    (rawSummary.demoRoutedEmailSent
                                      ? ` • Demo (${demoCount} students) routed to ${rawSummary.demoRecipient}`
                                      : ` • ${demoCount} demo simulated (${rawSummary.demoRouteError || "pending"})`)}
                                  {skippedCount > 0 && ` • ${skippedCount} missing email`}
                                </>
                              )
                            ) : (
                              <>Notification status pending automatic trigger</>
                            )}
                          </span>
                          {(failedCount > 0 ||
                            Boolean(rawSummary.lastError) ||
                            (demoCount > 0 && hasDispatched && !rawSummary.demoRoutedEmailSent)) && (
                            <button
                              type="button"
                              disabled={notifyingAsgId === asg.id}
                              onClick={() => handleRetryNotifications(asg, failedCount > 0)}
                              className="asg-inline-retry-btn"
                            >
                              {notifyingAsgId === asg.id ? "Retrying..." : "Retry Failed Delivery"}
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="asg-submission-progress">
                      <div className="asg-progress-text">
                        <span>
                          {td("Submissions:")} <strong>{submittedCount}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="asg-card-footer-actions">
                      {asg.status === "draft" ? (
                        <button
                          type="button"
                          disabled={notifyingAsgId === asg.id}
                          onClick={() => handlePublishDraft(asg)}
                          className="asg-btn asg-btn-primary full-width"
                        >
                          <Send size={14} />
                          <span>
                            {notifyingAsgId === asg.id
                              ? td("Publishing & Sending...")
                              : td("Publish & Notify Students")}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenGradingModal(asg)}
                          className="asg-btn asg-btn-primary full-width"
                        >
                          {td("View Submissions & Grade")}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ))}

      {/* TAB 2: STUDY MATERIAL LIST */}
      {activeTab === "materials" && (
        <div className="asg-grid">
          {filteredMaterials.length === 0 ? (
            <div className="asg-empty-state">
              <BookOpen size={36} className="asg-empty-icon" />
              <h3>{td("No study materials found")}</h3>
              <p>{td('Click "Upload Study Material" to share lecture notes with your students.')}</p>
            </div>
          ) : (
            filteredMaterials.map((mat) => (
              <div key={mat.id} className="asg-card">
                <div className="asg-card-top">
                  <span className="asg-card-class">{mat.classCode}</span>
                  <span className="asg-type-badge">{td(mat.type)}</span>
                </div>

                <h3 className="asg-card-title">{mat.title}</h3>
                <span className="asg-unit-tag">{mat.unit}</span>
                <p className="asg-card-desc">{mat.description}</p>

                <div className="asg-card-info-strip">
                  <span>
                    {td("File Size:")} <strong>{mat.size}</strong>
                  </span>
                  <span>
                    {td("Uploaded:")} <strong>{mat.uploadDate}</strong>
                  </span>
                </div>

                <div className="asg-card-footer-actions">
                  <button
                    type="button"
                    onClick={() => showToast(`Downloaded "${mat.title}"`)}
                    className="asg-btn asg-btn-secondary flex-1"
                  >
                    <Download size={14} />
                    <span>{td("Download")}</span>
                  </button>
                  {portalMode === "faculty" && (
                    <button
                      type="button"
                      onClick={() => handleDeleteMaterial(mat.id)}
                      className="asg-btn asg-btn-danger-outline"
                      title="Delete resource"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODAL 1: STUDENT SUBMISSION */}
      {activeSubmitAsg && (
        <div className="asg-modal-overlay">
          <div className="asg-modal-card">
            <div className="asg-modal-header">
              <div>
                <span className="asg-card-class">{activeSubmitAsg.classCode}</span>
                <h3 className="asg-modal-title">Submit Assignment Solution</h3>
                <p className="asg-modal-subtitle">
                  {activeSubmitAsg.title} • Due: {activeSubmitAsg.deadline}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubmitAsg(null)}
                className="asg-modal-close-btn"
              >
                <X size={18} />
              </button>
            </div>

            <div className="asg-modal-body">
              <form onSubmit={handleConfirmStudentSubmission} className="asg-form">
                {submissionError && <div className="asg-error-box">{submissionError}</div>}

                <div className="asg-form-group">
                  <label className="asg-label">Solution File Reference / Filename</label>
                  <input
                    type="text"
                    placeholder="e.g., 101_Normalization_Solution.pdf"
                    value={submissionFileName}
                    onChange={(e) => setSubmissionFileName(e.target.value)}
                    className="asg-input"
                  />
                </div>

                <div className="asg-form-group">
                  <label className="asg-label">Repository / Drive Link (Optional)</label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={submissionUrl}
                    onChange={(e) => setSubmissionUrl(e.target.value)}
                    className="asg-input"
                  />
                </div>

                <div className="asg-form-group">
                  <label className="asg-label">Solution Remarks &amp; Notes for Faculty</label>
                  <textarea
                    rows={3}
                    placeholder="Describe your solution..."
                    value={submissionNotes}
                    onChange={(e) => setSubmissionNotes(e.target.value)}
                    className="asg-textarea"
                  />
                </div>

                <div className="asg-modal-actions">
                  <button
                    type="button"
                    onClick={() => setActiveSubmitAsg(null)}
                    className="asg-btn asg-btn-outline"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingWork}
                    className="asg-btn asg-btn-primary"
                  >
                    <Send size={15} />
                    <span>{isSubmittingWork ? "Submitting..." : "Confirm & Submit Solution"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: TEACHER GRADING SUBMISSIONS */}
      {activeGradingAsg && (
        <div className="asg-modal-overlay">
          <div className="asg-modal-card asg-modal-card-lg">
            <div className="asg-modal-header">
              <div>
                <span className="asg-card-class">{activeGradingAsg.classCode}</span>
                <h3 className="asg-modal-title">
                  {td("Submissions:")} {activeGradingAsg.title}
                </h3>
                <p className="asg-modal-subtitle">
                  {td("Max Marks:")} {activeGradingAsg.maxMarks || "Unscored"} • {td("Due:")}{" "}
                  {activeGradingAsg.deadline}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveGradingAsg(null)}
                className="asg-modal-close-btn"
              >
                <X size={18} />
              </button>
            </div>

            <div className="asg-modal-body">
              {!activeGradingAsg.submissions || activeGradingAsg.submissions.length === 0 ? (
                <p className="asg-empty-subs">No student submissions recorded for this assignment yet.</p>
              ) : (
                <div className="asg-submissions-list">
                  {activeGradingAsg.submissions.map((sub) => {
                    const gradeData = gradingInputs[sub.id] || { marks: "", feedback: "" };
                    return (
                      <div key={sub.id} className="asg-sub-row">
                        <div className="asg-sub-student-col">
                          <div className="asg-sub-name">{sub.studentName}</div>
                          <div className="asg-sub-roll">{sub.rollNo}</div>
                          <span
                            className={`asg-sub-status-pill ${
                              sub.status === "Graded" ? "status-graded" : "status-pending"
                            }`}
                          >
                            {sub.status}
                          </span>
                        </div>

                        <div className="asg-sub-file-col">
                          {sub.fileName && <div className="asg-sub-date">File: {sub.fileName}</div>}
                          {sub.solutionUrl && (
                            <a
                              href={sub.solutionUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="asg-sub-file-btn"
                            >
                              Open Solution Link
                            </a>
                          )}
                          {sub.notes && <div className="asg-sub-date">{sub.notes}</div>}
                        </div>

                        <div className="asg-sub-grade-col">
                          <input
                            type="number"
                            min="0"
                            max={activeGradingAsg.maxMarks || 100}
                            placeholder="Marks"
                            value={gradeData.marks}
                            onChange={(e) =>
                              setGradingInputs((prev) => ({
                                ...prev,
                                [sub.id]: { ...gradeData, marks: e.target.value }
                              }))
                            }
                            className="asg-input asg-input-sm"
                          />
                          <input
                            type="text"
                            placeholder="Faculty feedback..."
                            value={gradeData.feedback}
                            onChange={(e) =>
                              setGradingInputs((prev) => ({
                                ...prev,
                                [sub.id]: { ...gradeData, feedback: e.target.value }
                              }))
                            }
                            className="asg-input asg-input-sm flex-1"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveGrade(sub.id)}
                            className="asg-btn asg-btn-primary"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: CREATE / EDIT ASSIGNMENT (TEACHER) */}
      {isAssignmentModalOpen && (
        <div className="asg-modal-overlay">
          <div className="asg-modal-card">
            <div className="asg-modal-header">
              <h3 className="asg-modal-title">
                {editingAssignment ? "Edit Assignment" : "Create Coursework Assignment"}
              </h3>
              <button
                type="button"
                onClick={() => setIsAssignmentModalOpen(false)}
                className="asg-modal-close-btn"
              >
                <X size={18} />
              </button>
            </div>

            <div className="asg-modal-body">
              {formError && <div className="asg-error-box">{formError}</div>}

              <div className="asg-form-group">
                <label className="asg-label">Assignment Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., DBMS Normalization & Functional Dependencies"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="asg-input"
                />
              </div>

              <div className="asg-form-row">
                <div className="asg-form-group flex-1">
                  <label className="asg-label">Subject *</label>
                  <select
                    value={formSubjectId}
                    onChange={(e) => setFormSubjectId(e.target.value)}
                    className="asg-select"
                    required
                  >
                    {teacherSubjects.length === 0 ? (
                      <option value="">No assigned subjects loaded</option>
                    ) : (
                      teacherSubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code} • {s.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="asg-form-group flex-1">
                  <label className="asg-label">Class / Group (Attendance Register) *</label>
                  <select
                    value={formClassId}
                    onChange={(e) => setFormClassId(e.target.value)}
                    className="asg-select"
                    required
                  >
                    {teacherClasses.length === 0 ? (
                      <option value="CSE-A">CSE-A</option>
                    ) : (
                      teacherClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id} • {c.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Attendance Register Eligibility Preview */}
              <div className="asg-eligibility-box">
                <Users size={15} />
                <span>
                  {loadingEligibility ? (
                    "Checking Attendance Register eligibility..."
                  ) : (
                    <>
                      <strong>{formClassId} Roster:</strong>{" "}
                      {eligibilityStats.totalActiveStudents} active student(s) •{" "}
                      <strong>{eligibilityStats.eligibleWithEmail}</strong> real email(s)
                      {eligibilityStats.demoPlaceholderCount > 0 &&
                        ` • ${eligibilityStats.demoPlaceholderCount} demo placeholder(s)`}
                      {eligibilityStats.missingEmailCount > 0 &&
                        ` • ${eligibilityStats.missingEmailCount} missing email`}
                    </>
                  )}
                </span>
              </div>

              <div className="asg-form-row">
                <div className="asg-form-group flex-1">
                  <label className="asg-label">Publishing Date *</label>
                  <input
                    type="date"
                    required
                    value={formPublishDate}
                    onChange={(e) => setFormPublishDate(e.target.value)}
                    className="asg-input"
                  />
                </div>

                <div className="asg-form-group flex-1">
                  <label className="asg-label">Submission Deadline *</label>
                  <input
                    type="date"
                    required
                    min={formPublishDate}
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                    className="asg-input"
                  />
                </div>

                <div className="asg-form-group" style={{ width: "130px" }}>
                  <label className="asg-label">Max Marks (Optional)</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    placeholder="Optional"
                    value={formMaxMarks}
                    onChange={(e) => setFormMaxMarks(e.target.value)}
                    className="asg-input"
                  />
                </div>
              </div>

              <div className="asg-form-group">
                <label className="asg-label">Description &amp; Instructions *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Provide instructions, evaluation rubric, and submission guidelines..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="asg-textarea"
                />
              </div>

              <div className="asg-form-group">
                <label className="asg-label">
                  Attachment (Optional — PDF, DOC/DOCX, PPTX, XLSX, TXT, ZIP up to 10 MB)
                </label>
                <input
                  type="file"
                  accept={ALLOWED_ATTACHMENT_EXTENSIONS.join(",")}
                  onChange={handleAttachmentFileChange}
                  className="asg-input"
                />
                {formAttachmentFile && (
                  <div className="asg-file-feedback">
                    <CheckCircle2 size={14} />
                    <span>
                      Ready to upload: <strong>{formAttachmentFile.name}</strong> (
                      {formatFileSize(formAttachmentFile.size)})
                    </span>
                  </div>
                )}
                {!formAttachmentFile && existingAttachment && !removeExistingAttachment && (
                  <div className="asg-file-feedback">
                    <Paperclip size={14} />
                    <span>Current file: {existingAttachment.file_name}</span>
                    <button
                      type="button"
                      onClick={() => setRemoveExistingAttachment(existingAttachment)}
                      className="asg-inline-retry-btn"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              <div className="asg-modal-actions">
                <button
                  type="button"
                  onClick={() => setIsAssignmentModalOpen(false)}
                  className="asg-btn asg-btn-outline"
                  disabled={isSavingAssignment}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingAssignment}
                  onClick={() => handleSaveAssignment("draft")}
                  className="asg-btn asg-btn-secondary"
                >
                  {isSavingAssignment ? "Saving..." : "Save as Draft"}
                </button>
                <button
                  type="button"
                  disabled={isSavingAssignment}
                  onClick={() => handleSaveAssignment("published")}
                  className="asg-btn asg-btn-primary"
                >
                  <Send size={14} />
                  <span>
                    {isSavingAssignment
                      ? "Publishing..."
                      : editingAssignment?.status === "published"
                      ? "Save Changes"
                      : "Publish Assignment"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: UPLOAD STUDY MATERIAL */}
      {isUploadModalOpen && (
        <div className="asg-modal-overlay">
          <div className="asg-modal-card">
            <div className="asg-modal-header">
              <h3 className="asg-modal-title">Upload Study Resource</h3>
              <button
                type="button"
                onClick={() => setIsUploadModalOpen(false)}
                className="asg-modal-close-btn"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUploadMaterial} className="asg-modal-body">
              <div className="asg-form-group">
                <label className="asg-label">Material Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Graph Algorithms Lecture Notes"
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  className="asg-input"
                />
              </div>

              <div className="asg-form-row">
                <div className="asg-form-group flex-1">
                  <label className="asg-label">Target Class Section</label>
                  <select
                    value={matClassId}
                    onChange={(e) => setMatClassId(e.target.value)}
                    className="asg-select"
                  >
                    {assignedClassesData.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} • {c.name} ({c.section})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="asg-form-group flex-1">
                  <label className="asg-label">Syllabus Unit</label>
                  <select
                    value={matUnit}
                    onChange={(e) => setMatUnit(e.target.value)}
                    className="asg-select"
                  >
                    <option value="Unit 1">Unit 1: Foundations</option>
                    <option value="Unit 2">Unit 2: Trees &amp; BST</option>
                    <option value="Unit 3">Unit 3: Balanced Trees</option>
                    <option value="Unit 4">Unit 4: Graph Algorithms</option>
                    <option value="Unit 5">Unit 5: Hashing &amp; Heaps</option>
                  </select>
                </div>
              </div>

              <div className="asg-form-group">
                <label className="asg-label">Resource Type</label>
                <select
                  value={matType}
                  onChange={(e) => setMatType(e.target.value)}
                  className="asg-select"
                >
                  <option value="Lecture Slides">Lecture Slides (PDF)</option>
                  <option value="Handwritten Notes">Handwritten Faculty Notes</option>
                  <option value="Lab Guide">Lab Exercise Manual</option>
                  <option value="Sample Code">Source Code Archive (ZIP)</option>
                  <option value="Reference Sheet">Formula Reference Cheatsheet</option>
                </select>
              </div>

              <div className="asg-form-group">
                <label className="asg-label">Resource Overview (Optional)</label>
                <textarea
                  rows={3}
                  placeholder="Summary of topics covered..."
                  value={matDescription}
                  onChange={(e) => setMatDescription(e.target.value)}
                  className="asg-textarea"
                />
              </div>

              <div className="asg-modal-actions">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="asg-btn asg-btn-outline"
                >
                  Cancel
                </button>
                <button type="submit" className="asg-btn asg-btn-primary">
                  Publish Material
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
