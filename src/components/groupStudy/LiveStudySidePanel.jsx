import { useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Crown,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FlaskConical,
  FolderOpen,
  Info,
  Link2,
  MessageSquare,
  Pin,
  PinOff,
  Plus,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Target,
  Trash2,
  Upload,
  Users,
  X
} from "lucide-react";
import { DEMO_STUDY_MATERIALS } from "../../data/groupStudyData";
import {
  ALLOWED_NOTE_EXTENSIONS,
  MAX_NOTE_FILE_BYTES,
  formatFileSize,
  formatUploadDate,
  validateNoteFile
} from "../../utils/notesFileStore";
import {
  SUBJECT_OPTIONS,
  validateSharedResourceInput,
  validateStudyMaterialUpload
} from "../../utils/groupStudyStore";

export default function LiveStudySidePanel({
  room,
  identity,
  videoParticipants = [],
  isJoined,
  isFull,
  isHost = false,
  isDemoMode = false,
  personalMaterials = [],
  activeDocument = null,
  isFollowingHost = true,
  activeTab: controlledTab,
  onTabChange,
  onClose,
  currentPage = 1,
  onPageChange,
  onToggleJoin,
  onApproveRequest,
  onRejectRequest,
  onRequestEndMeeting,
  onUploadMaterial,
  onOpenMaterial,
  onDownloadMaterial,
  onPinMaterial,
  onUnpinMaterial,
  onToggleFollowAlong,
  onAddGoal,
  onToggleGoal,
  onDeleteGoal,
  onAddSharedResource,
  onDownloadSharedFile,
  chatInput,
  chatError,
  onChatInputChange,
  onSendMessage
}) {
  const [uncontrolledTab, setUncontrolledTab] = useState("participants");
  const activeTab = controlledTab || uncontrolledTab;
  const setActiveTab = (nextTab) => {
    if (onTabChange) {
      onTabChange(nextTab);
    } else {
      setUncontrolledTab(nextTab);
    }
  };

  // Goals input
  const [goalInput, setGoalInput] = useState("");
  const [goalError, setGoalError] = useState("");

  // Share resource state
  const [resType, setResType] = useState("link"); // "link" | "note" | "file"
  const [resTitle, setResTitle] = useState("");
  const [resUrl, setResUrl] = useState("");
  const [resContent, setResContent] = useState("");
  const [resFile, setResFile] = useState(null);
  const [resError, setResError] = useState("");
  const [isUploadingFile, setIsUploadingFile] = useState(false);

  // Study Materials Workspace sub-tabs ("syllabus" | "group-uploads" | "my-uploads")
  const [materialsSubTab, setMaterialsSubTab] = useState("syllabus");
  const [showMaterialUpload, setShowMaterialUpload] = useState(false);
  const [matSearch, setMatSearch] = useState("");
  const [matSubjectFilter, setMatSubjectFilter] = useState("All");
  const [matTypeFilter, setMatTypeFilter] = useState("All");
  const [matForm, setMatForm] = useState({
    title: "",
    subject: room?.subject || SUBJECT_OPTIONS[0],
    topic: room?.topic || "",
    unit: "",
    description: "",
    sourceType: "file",
    url: "",
    shareWithGroup: true
  });
  const [matFile, setMatFile] = useState(null);
  const [matErrors, setMatErrors] = useState({});
  const [matUploadProgress, setMatUploadProgress] = useState(0);
  const [matStatusMsg, setMatStatusMsg] = useState("");
  const [isUploadingMat, setIsUploadingMat] = useState(false);

  const goals = Array.isArray(room?.studyGoals) ? room.studyGoals : [];
  const completedCount = goals.filter((g) => g.completed).length;
  const progressPct = goals.length > 0 ? Math.round((completedCount / goals.length) * 100) : 0;

  const sharedResources = Array.isArray(room?.sharedResources) ? room.sharedResources : [];
  const groupMaterials = Array.isArray(room?.groupMaterials) ? room.groupMaterials : [];
  const participants = Array.isArray(room?.activeStudents) ? room.activeStudents : [];
  const documentSections = Array.isArray(room?.documentSections) ? room.documentSections : [];
  const totalPages = room?.totalPages || documentSections.length || 1;
  const pageSection = documentSections.find((s) => s.page === currentPage) || {
    title: `Topic Focus: ${room?.topic || "Study Session"}`,
    text: room?.description || "Collaborative syllabus notes and revision prompts for this room.",
    insight: "Share your questions in Group Chat or pin study goals for the session."
  };

  // Resolve pinned material across group materials, demo materials, or session outline
  const pinnedMaterial = useMemo(() => {
    if (!room?.pinnedMaterialId) return null;
    return (
      groupMaterials.find((m) => m.id === room.pinnedMaterialId) ||
      personalMaterials.find((m) => m.id === room.pinnedMaterialId) ||
      DEMO_STUDY_MATERIALS.find((m) => m.id === room.pinnedMaterialId) ||
      null
    );
  }, [room?.pinnedMaterialId, groupMaterials, personalMaterials]);

  const filterMaterialItem = (item) => {
    const q = matSearch.trim().toLowerCase();
    if (matSubjectFilter !== "All" && (item.subject || "") !== matSubjectFilter) return false;
    if (matTypeFilter !== "All" && (item.fileType || "") !== matTypeFilter) return false;
    if (q) {
      const text = [item.title, item.fileName, item.subject, item.topic, item.unit, item.uploadedBy]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  };

  const filteredGroupMaterials = groupMaterials.filter(filterMaterialItem);
  const filteredPersonalMaterials = personalMaterials.filter(filterMaterialItem);
  const filteredDemoMaterials = isDemoMode ? DEMO_STUDY_MATERIALS.filter(filterMaterialItem) : [];

  const handleMaterialUploadSubmit = async (e) => {
    e.preventDefault();
    if (isUploadingMat || !onUploadMaterial) return;
    setMatStatusMsg("");
    const check = validateStudyMaterialUpload({
      title: matForm.title,
      subject: matForm.subject,
      topic: matForm.topic,
      sourceType: matForm.sourceType,
      file: matFile,
      url: matForm.url
    });
    if (!check.isValid) {
      setMatErrors(check.errors);
      return;
    }

    setIsUploadingMat(true);
    setMatUploadProgress(10);
    try {
      await onUploadMaterial(room.id, { ...matForm, file: matFile }, (pct) =>
        setMatUploadProgress(pct)
      );
      setMatForm((prev) => ({
        ...prev,
        title: "",
        topic: room?.topic || "",
        unit: "",
        description: "",
        url: ""
      }));
      setMatFile(null);
      setMatErrors({});
      setMatStatusMsg(
        matForm.shareWithGroup
          ? "Uploaded and shared to Group Materials."
          : "Saved privately to My Uploads."
      );
      setShowMaterialUpload(false);
    } catch (err) {
      setMatErrors({
        submit: err?.message || "Failed to upload study material."
      });
    } finally {
      setIsUploadingMat(false);
    }
  };

  const handleGoalSubmit = (e) => {
    e.preventDefault();
    const res = onAddGoal(room.id, goalInput);
    if (res && !res.ok) {
      setGoalError(res.error);
      return;
    }
    setGoalInput("");
    setGoalError("");
  };

  const handleResourceSubmit = async (e) => {
    e.preventDefault();
    if (isUploadingFile) return;

    const validation = validateSharedResourceInput({
      type: resType,
      title: resTitle,
      url: resUrl,
      content: resContent,
      file: resFile
    });

    if (!validation.isValid) {
      setResError(validation.error);
      return;
    }

    if (resType === "file") {
      const fileCheck = validateNoteFile(resFile);
      if (!fileCheck.valid) {
        setResError(fileCheck.error);
        return;
      }
    }

    setIsUploadingFile(true);
    try {
      await onAddSharedResource(room.id, {
        type: resType,
        title: resTitle.trim(),
        url: resUrl.trim(),
        content: resContent.trim(),
        file: resFile
      });
      setResTitle("");
      setResUrl("");
      setResContent("");
      setResFile(null);
      setResError("");
    } catch (err) {
      setResError(err?.message || "Failed to share resource.");
    } finally {
      setIsUploadingFile(false);
    }
  };

  const tabTitles = {
    participants: `People (${participants.length}/${room.maxMembers})`,
    chat: `Chat (${room.chat?.length || 0})`,
    materials: "Materials",
    syllabus: "Materials",
    resources: "Materials",
    goals: `Goals (${completedCount}/${goals.length})`
  };

  return (
    <aside className="live-side-panel" aria-label="Study session collaboration tools">
      {/* Drawer Header */}
      <div className="drawer-header-bar">
        <span className="drawer-header-title">{tabTitles[activeTab] || "Study Tools"}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="drawer-close-btn"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* 4 Clean Navigation Tabs: People, Chat, Materials, Goals */}
      <div className="side-tabs-bar side-tabs-4" role="tablist" aria-label="Study room sidebar tabs">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "participants"}
          className={`side-tab-btn ${activeTab === "participants" ? "active" : ""}`}
          onClick={() => setActiveTab("participants")}
          title="People"
        >
          <Users size={14} aria-hidden="true" />
          <span>People</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "chat"}
          className={`side-tab-btn ${activeTab === "chat" ? "active" : ""}`}
          onClick={() => setActiveTab("chat")}
          title="Chat"
        >
          <MessageSquare size={14} aria-hidden="true" />
          <span>Chat</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={
            activeTab === "materials" || activeTab === "syllabus" || activeTab === "resources"
          }
          className={`side-tab-btn ${
            activeTab === "materials" || activeTab === "syllabus" || activeTab === "resources"
              ? "active"
              : ""
          }`}
          onClick={() => setActiveTab("materials")}
          title="Study Materials"
        >
          <BookOpen size={14} aria-hidden="true" />
          <span>Materials</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "goals"}
          className={`side-tab-btn ${activeTab === "goals" ? "active" : ""}`}
          onClick={() => setActiveTab("goals")}
          title="Study Goals"
        >
          <Target size={14} aria-hidden="true" />
          <span>Goals</span>
        </button>
      </div>

      {/* TAB 1: PARTICIPANTS + HOST CONTROLS */}
      {activeTab === "participants" && (
        <div className="side-tab-content" role="tabpanel" aria-label="Participants">
          {/* Host Presence & Session Availability Status */}
          <div className="host-presence-card">
            <div className="host-presence-top">
              <span className="host-role-chip">
                <Crown size={12} aria-hidden="true" />
                <span>Host: {room.host}</span>
              </span>
              <span className={`host-live-dot-pill ${room.hostPresent ? "present" : "absent"}`}>
                {room.hostPresent ? "Host Present" : "Host Absent"}
              </span>
            </div>
            <p className="host-access-status-msg">
              <ShieldCheck size={13} aria-hidden="true" />
              <span>
                {room.manuallyEnded
                  ? "Meeting ended"
                  : room.visibility === "private"
                  ? room.hostPresent
                    ? "Meeting available · Host-controlled entry active"
                    : "Waiting for host"
                  : "Meeting available"}
              </span>
            </p>
            {isHost && onRequestEndMeeting && (
              <button
                type="button"
                onClick={onRequestEndMeeting}
                className="btn-end-meeting-side"
              >
                End Meeting for Everyone
              </button>
            )}
          </div>

          {/* Pending Join Requests (Host Only) */}
          {isHost && (
            <div className="pending-requests-box">
              <div className="pending-req-head">
                <strong>Pending Join Requests ({(room.pendingRequests || []).length})</strong>
              </div>
              {(!room.pendingRequests || room.pendingRequests.length === 0) ? (
                <p className="side-empty-note">No students waiting for approval.</p>
              ) : (
                <div className="pending-req-list">
                  {room.pendingRequests.map((req) => (
                    <div key={req.userId} className="pending-req-row">
                      <div className="pending-req-user">
                        <span className="participant-avatar">{req.initials}</span>
                        <span>{req.name}</span>
                      </div>
                      <div className="pending-req-actions">
                        <button
                          type="button"
                          onClick={() => onApproveRequest?.(room.id, req.userId)}
                          className="btn-req-approve"
                          aria-label={`Approve ${req.name}`}
                          title="Approve entry"
                        >
                          <Check size={13} aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRejectRequest?.(room.id, req.userId)}
                          className="btn-req-reject"
                          aria-label={`Reject ${req.name}`}
                          title="Reject entry"
                        >
                          <X size={13} aria-hidden="true" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="participants-summary-bar">
            <span>
              In Room: <strong>{participants.length} / {room.maxMembers}</strong>
            </span>
            <button
              type="button"
              onClick={() => onToggleJoin(room.id)}
              disabled={!isJoined && isFull}
              className={`btn-group-join ${isJoined ? "joined" : ""}`}
              style={{ padding: "5px 10px", fontSize: "11.5px" }}
            >
              {isJoined ? "Leave Circle" : isFull ? "Full" : "+ Join Circle"}
            </button>
          </div>

          <div className="participants-list">
            {participants.map((student) => {
              const isSelf = student.userId === identity.userId;
              return (
                <div key={student.id} className="participant-row">
                  <div className="participant-avatar" aria-hidden="true">
                    {student.initials}
                  </div>
                  <div className="participant-info">
                    <div className="participant-name-row">
                      <span className="participant-name">{student.name}</span>
                      {isSelf && <span className="you-chip">You</span>}
                    </div>
                    <div className="participant-status-row">
                      <span className="status-online-dot" aria-hidden="true" />
                      <span className="status-online-text">{student.status}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {videoParticipants.length > 0 && (
            <div className="jitsi-roster-box">
              <h4 className="jitsi-roster-heading">
                Live Jitsi Video Attendees ({videoParticipants.length})
              </h4>
              <ul className="jitsi-roster-list">
                {videoParticipants.map((p, idx) => (
                  <li key={p.participantId || idx}>
                    {p.displayName || p.formattedDisplayName || "UniSphere Participant"}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GROUP CHAT */}
      {activeTab === "chat" && (
        <div className="side-tab-content side-tab-chat" role="tabpanel" aria-label="Group Chat">
          <div className="chat-messages-container drawer-chat-scroll" aria-live="polite">
            {(room.chat || []).map((msg) => (
              <div key={msg.id} className="chat-msg-row">
                <div className="msg-avatar" aria-hidden="true">
                  {msg.avatar}
                </div>
                <div className="msg-bubble">
                  <div className="msg-header">
                    <span className="msg-sender">
                      {msg.sender}
                      {msg.senderId === identity.userId ? " (You)" : ""}
                    </span>
                    <span className="msg-time">{msg.time}</span>
                  </div>
                  <p className="msg-text">{msg.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="drawer-chat-footer">
            {chatError && (
              <div className="chat-inline-error" role="alert">
                {chatError}
              </div>
            )}
            <form onSubmit={onSendMessage} noValidate className="chat-input-form">
              <input
                type="text"
                aria-label="Send a message to everyone"
                placeholder="Send a message to everyone..."
                value={chatInput}
                onChange={(e) => onChatInputChange(e.target.value)}
                className={`chat-input-field ${chatError ? "input-invalid" : ""}`}
                aria-invalid={!!chatError}
              />
              <button type="submit" className="chat-send-btn" aria-label="Send message">
                <Send size={14} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: STUDY GOALS */}
      {activeTab === "goals" && (
        <div className="side-tab-content" role="tabpanel" aria-label="Study Goals">
          <div className="goals-progress-box">
            <div className="goals-progress-head">
              <span className="goals-progress-label">Group Goal Progress</span>
              <strong className="goals-progress-pct">
                {completedCount}/{goals.length} ({progressPct}%)
              </strong>
            </div>
            <div
              className="goals-progress-track"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="goals-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <form onSubmit={handleGoalSubmit} className="goal-add-form" noValidate>
            <input
              type="text"
              aria-label="New study goal"
              placeholder="e.g. Complete 10 SQL queries"
              value={goalInput}
              onChange={(e) => {
                setGoalInput(e.target.value);
                if (goalError) setGoalError("");
              }}
              className="side-input-field"
            />
            <button type="submit" className="btn-side-primary" aria-label="Add study goal">
              <Plus size={14} aria-hidden="true" />
              <span>Add</span>
            </button>
          </form>
          {goalError && <p className="group-field-error">{goalError}</p>}

          <div className="goals-checklist">
            {goals.length === 0 ? (
              <p className="side-empty-note">
                No study goals yet. Add your group&apos;s session targets above!
              </p>
            ) : (
              goals.map((goal) => (
                <div
                  key={goal.id}
                  className={`goal-item-row ${goal.completed ? "is-completed" : ""}`}
                >
                  <button
                    type="button"
                    className="goal-toggle-btn"
                    onClick={() => onToggleGoal(room.id, goal.id)}
                    aria-pressed={goal.completed}
                    aria-label={
                      goal.completed
                        ? `Mark "${goal.text}" as incomplete`
                        : `Mark "${goal.text}" as completed`
                    }
                  >
                    {goal.completed ? (
                      <CheckCircle2 size={17} className="goal-icon-done" aria-hidden="true" />
                    ) : (
                      <Circle size={17} className="goal-icon-open" aria-hidden="true" />
                    )}
                    <span className="goal-text">{goal.text}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(room.id, goal.id)}
                    className="goal-delete-btn"
                    aria-label={`Remove goal "${goal.text}"`}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: STUDY MATERIALS WORKSPACE (Syllabus | Group Uploads | My Uploads) */}
      {(activeTab === "materials" || activeTab === "syllabus" || activeTab === "resources") && (
        <div className="side-tab-content" role="tabpanel" aria-label="Study Materials">
          {/* Host Pinned Material + Follow Along Status Card */}
          {pinnedMaterial && (
            <div className="pinned-material-banner">
              <div className="pinned-banner-head">
                <span className="pinned-host-chip">
                  <Pin size={10} aria-hidden="true" />
                  <span>Pinned by Host</span>
                </span>
                {isHost && onUnpinMaterial && (
                  <button
                    type="button"
                    onClick={() => onUnpinMaterial(room.id)}
                    className="btn-tiny-unpin"
                  >
                    <PinOff size={11} /> Unpin
                  </button>
                )}
              </div>
              <strong className="pinned-banner-title">{pinnedMaterial.title}</strong>
              <div className="pinned-banner-actions">
                <button
                  type="button"
                  onClick={() => onOpenMaterial?.(pinnedMaterial, 1)}
                  className="btn-side-primary"
                  style={{ padding: "5px 10px", fontSize: "0.73rem" }}
                >
                  <Eye size={12} /> Open Pinned
                </button>
                {onToggleFollowAlong && (
                  <button
                    type="button"
                    onClick={() => onToggleFollowAlong(room.id)}
                    className={`btn-follow-mini ${
                      isHost
                        ? room.followAlongActive
                          ? "active"
                          : ""
                        : isFollowingHost && room.followAlongActive
                        ? "active"
                        : ""
                    }`}
                  >
                    <Radio size={11} />
                    <span>
                      {isHost
                        ? room.followAlongActive
                          ? "Follow ON"
                          : "Follow Along"
                        : room.followAlongActive
                        ? isFollowingHost
                          ? "Following Host"
                          : "Sync OFF"
                        : "Host Follow OFF"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 3 Clean Sub-Tabs inside Materials */}
          <div className="mat-subtabs-bar mat-subtabs-3" role="tablist" aria-label="Materials sections">
            <button
              type="button"
              role="tab"
              aria-selected={materialsSubTab === "syllabus"}
              className={`mat-subtab-btn ${materialsSubTab === "syllabus" ? "active" : ""}`}
              onClick={() => setMaterialsSubTab("syllabus")}
            >
              Syllabus
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={materialsSubTab === "group-uploads"}
              className={`mat-subtab-btn ${materialsSubTab === "group-uploads" ? "active" : ""}`}
              onClick={() => setMaterialsSubTab("group-uploads")}
            >
              Group Uploads ({groupMaterials.length + sharedResources.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={materialsSubTab === "my-uploads"}
              className={`mat-subtab-btn ${materialsSubTab === "my-uploads" ? "active" : ""}`}
              onClick={() => setMaterialsSubTab("my-uploads")}
            >
              My Uploads ({personalMaterials.length})
            </button>
          </div>

          {/* SUB-TAB 1: SYLLABUS */}
          {materialsSubTab === "syllabus" && (
            <div className="mat-subpanel">
              <div className="syllabus-panel-head">
                <div className="syllabus-doc-meta">
                  <strong>{room.subject}</strong>
                  <span>
                    {room.semester || "All Semesters"} · {room.topic}
                  </span>
                </div>

                {documentSections.length > 0 && onPageChange && (
                  <div className="syllabus-pager">
                    <button
                      type="button"
                      onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                      disabled={currentPage <= 1}
                      className="syllabus-page-btn"
                      aria-label="Previous syllabus unit"
                    >
                      <ChevronLeft size={14} aria-hidden="true" />
                    </button>
                    <span className="syllabus-page-num">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage >= totalPages}
                      className="syllabus-page-btn"
                      aria-label="Next syllabus unit"
                    >
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <article className="syllabus-sheet-card">
                <span className="sample-outline-tag">Session Outline</span>
                <h4 className="syllabus-section-title">{pageSection.title}</h4>
                <p className="syllabus-section-body">{pageSection.text}</p>
                {pageSection.insight && (
                  <div className="syllabus-insight-box">
                    <strong>Key Insight</strong>
                    <p>{pageSection.insight}</p>
                  </div>
                )}
              </article>

              {isDemoMode && (
                <div className="materials-section-block">
                  <div className="mat-section-head">
                    <span className="demo-badge-tag">DEMO</span>
                    <strong>Sample Reference Notes ({filteredDemoMaterials.length})</strong>
                  </div>
                  <div className="mat-compact-list">
                    {filteredDemoMaterials.map((mat) => (
                      <div key={mat.id} className="mat-compact-row">
                        <div className="mat-compact-info">
                          <div className="mat-compact-top">
                            <span className="doc-type-chip">{mat.fileType}</span>
                            <span className="demo-badge-tag">DEMO</span>
                          </div>
                          <strong className="mat-compact-title">{mat.fileName}</strong>
                          <span className="mat-compact-meta">
                            {mat.uploadedBy} · {mat.totalPages} pages
                          </span>
                        </div>
                        <div className="mat-compact-actions">
                          <button
                            type="button"
                            onClick={() => onOpenMaterial?.(mat, 1)}
                            className={`btn-mat-icon ${activeDocument?.id === mat.id ? "is-open" : ""}`}
                            title="Preview side-by-side"
                            aria-label={`Preview ${mat.fileName}`}
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadMaterial?.(mat)}
                            className="btn-mat-icon"
                            title="Download"
                            aria-label={`Download ${mat.fileName}`}
                          >
                            <Download size={13} />
                          </button>
                          {isHost && onPinMaterial && (
                            <button
                              type="button"
                              onClick={() =>
                                room.pinnedMaterialId === mat.id
                                  ? onUnpinMaterial?.(room.id)
                                  : onPinMaterial(room.id, mat.id)
                              }
                              className="btn-mat-icon"
                              title={room.pinnedMaterialId === mat.id ? "Unpin" : "Pin for group"}
                              aria-label={room.pinnedMaterialId === mat.id ? "Unpin" : "Pin"}
                            >
                              {room.pinnedMaterialId === mat.id ? (
                                <PinOff size={13} />
                              ) : (
                                <Pin size={13} />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 2 & 3 SHARED UPLOAD & SEARCH HEADER */}
          {(materialsSubTab === "group-uploads" || materialsSubTab === "my-uploads") && (
            <div className="mat-subpanel">
              <div className="mat-upload-toggle-row">
                <button
                  type="button"
                  onClick={() => {
                    setShowMaterialUpload((s) => !s);
                    setMatErrors({});
                  }}
                  className="btn-side-primary btn-side-full"
                >
                  <Upload size={13} />
                  <span>{showMaterialUpload ? "Hide Upload Form" : "Upload Material"}</span>
                </button>
              </div>

              {matStatusMsg && (
                <div className="mat-upload-success" role="status">
                  <CheckCircle2 size={13} /> <span>{matStatusMsg}</span>
                </div>
              )}

              {showMaterialUpload && (
                <form onSubmit={handleMaterialUploadSubmit} className="mat-upload-form" noValidate>
                  <div className="res-type-pills" role="group" aria-label="Upload mode">
                    <button
                      type="button"
                      className={`res-type-pill ${matForm.sourceType === "file" ? "active" : ""}`}
                      onClick={() => setMatForm((prev) => ({ ...prev, sourceType: "file" }))}
                    >
                      <Upload size={12} /> File
                    </button>
                    <button
                      type="button"
                      className={`res-type-pill ${matForm.sourceType === "link" ? "active" : ""}`}
                      onClick={() => setMatForm((prev) => ({ ...prev, sourceType: "link" }))}
                    >
                      <Link2 size={12} /> Link
                    </button>
                  </div>

                  <input
                    type="text"
                    aria-label="Material title"
                    placeholder="Title *"
                    value={matForm.title}
                    onChange={(e) => {
                      setMatForm((p) => ({ ...p, title: e.target.value }));
                      setMatErrors((er) => ({ ...er, title: "" }));
                    }}
                    className="side-input-field"
                  />
                  {matErrors.title && <span className="group-field-error">{matErrors.title}</span>}

                  <div className="mat-form-row-2">
                    <input
                      type="text"
                      aria-label="Subject"
                      placeholder="Subject *"
                      value={matForm.subject}
                      onChange={(e) => {
                        setMatForm((p) => ({ ...p, subject: e.target.value }));
                        setMatErrors((er) => ({ ...er, subject: "" }));
                      }}
                      className="side-input-field"
                    />
                    <input
                      type="text"
                      aria-label="Topic"
                      placeholder="Topic *"
                      value={matForm.topic}
                      onChange={(e) => {
                        setMatForm((p) => ({ ...p, topic: e.target.value }));
                        setMatErrors((er) => ({ ...er, topic: "" }));
                      }}
                      className="side-input-field"
                    />
                  </div>
                  {(matErrors.subject || matErrors.topic) && (
                    <span className="group-field-error">{matErrors.subject || matErrors.topic}</span>
                  )}

                  {matForm.sourceType === "file" ? (
                    <div className="res-file-picker-box">
                      <input
                        type="file"
                        aria-label="Choose study file to upload"
                        accept={ALLOWED_NOTE_EXTENSIONS.join(",")}
                        onChange={(e) => {
                          setMatFile(e.target.files?.[0] || null);
                          setMatErrors((er) => ({ ...er, file: "" }));
                        }}
                      />
                      <span className="res-file-hint">
                        PDF, PPT, DOC, Images · Max {formatFileSize(MAX_NOTE_FILE_BYTES)}
                      </span>
                      {matErrors.file && <span className="group-field-error">{matErrors.file}</span>}
                    </div>
                  ) : (
                    <>
                      <input
                        type="url"
                        aria-label="External resource link"
                        placeholder="https://..."
                        value={matForm.url}
                        onChange={(e) => {
                          setMatForm((p) => ({ ...p, url: e.target.value }));
                          setMatErrors((er) => ({ ...er, url: "" }));
                        }}
                        className="side-input-field"
                      />
                      {matErrors.url && <span className="group-field-error">{matErrors.url}</span>}
                    </>
                  )}

                  <label className="mat-share-checkbox-row">
                    <input
                      type="checkbox"
                      checked={matForm.shareWithGroup}
                      onChange={(e) =>
                        setMatForm((p) => ({ ...p, shareWithGroup: e.target.checked }))
                      }
                    />
                    <span>Share in Group Uploads</span>
                  </label>

                  {isUploadingMat && (
                    <div className="mat-upload-progress-track" aria-label="Upload progress">
                      <div
                        className="mat-upload-progress-fill"
                        style={{ width: `${matUploadProgress}%` }}
                      />
                    </div>
                  )}

                  {matErrors.submit && <span className="group-field-error">{matErrors.submit}</span>}

                  <button
                    type="submit"
                    disabled={isUploadingMat}
                    className="btn-side-primary btn-side-full"
                  >
                    <Upload size={13} />
                    <span>{isUploadingMat ? `Saving (${matUploadProgress}%)...` : "Save Material"}</span>
                  </button>
                </form>
              )}

              {/* Compact Search & Format Filter */}
              <div className="mat-filter-bar">
                <div className="mat-search-wrap">
                  <Search size={13} className="mat-search-icon" />
                  <input
                    type="text"
                    aria-label="Search uploaded materials"
                    placeholder="Filter materials..."
                    value={matSearch}
                    onChange={(e) => setMatSearch(e.target.value)}
                    className="side-input-field mat-search-input"
                  />
                </div>
                <select
                  aria-label="Filter materials by format"
                  value={matTypeFilter}
                  onChange={(e) => setMatTypeFilter(e.target.value)}
                  className="side-input-field"
                >
                  <option value="All">All Formats</option>
                  <option value="PDF">PDF</option>
                  <option value="PPT">PPT / PPTX</option>
                  <option value="DOC">DOC / DOCX</option>
                  <option value="IMAGE">Image</option>
                  <option value="LINK">Link</option>
                </select>
              </div>

              {/* SUB-TAB 2: GROUP UPLOADS */}
              {materialsSubTab === "group-uploads" && (
                <div className="materials-section-block">
                  {filteredGroupMaterials.length === 0 && sharedResources.length === 0 ? (
                    <p className="side-empty-note">No group materials uploaded yet.</p>
                  ) : (
                    <div className="mat-compact-list">
                      {filteredGroupMaterials.map((mat) => (
                        <div key={mat.id} className="mat-compact-row">
                          <div className="mat-compact-info">
                            <div className="mat-compact-top">
                              <span className="doc-type-chip">{mat.fileType}</span>
                              {room.pinnedMaterialId === mat.id && (
                                <span className="pinned-host-chip">
                                  <Pin size={9} /> Pinned
                                </span>
                              )}
                            </div>
                            <strong className="mat-compact-title">{mat.title}</strong>
                            <span className="mat-compact-meta">
                              {mat.uploadedBy} · {formatUploadDate(mat.uploadDate)}
                            </span>
                          </div>
                          <div className="mat-compact-actions">
                            <button
                              type="button"
                              onClick={() => onOpenMaterial?.(mat, 1)}
                              className={`btn-mat-icon ${activeDocument?.id === mat.id ? "is-open" : ""}`}
                              title="Preview"
                              aria-label={`Preview ${mat.title}`}
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadMaterial?.(mat)}
                              className="btn-mat-icon"
                              title="Download"
                              aria-label={`Download ${mat.title}`}
                            >
                              <Download size={13} />
                            </button>
                            {isHost && onPinMaterial && (
                              <button
                                type="button"
                                onClick={() =>
                                  room.pinnedMaterialId === mat.id
                                    ? onUnpinMaterial?.(room.id)
                                    : onPinMaterial(room.id, mat.id)
                                }
                                className="btn-mat-icon"
                                title={room.pinnedMaterialId === mat.id ? "Unpin" : "Pin material"}
                                aria-label={room.pinnedMaterialId === mat.id ? "Unpin" : "Pin"}
                              >
                                {room.pinnedMaterialId === mat.id ? (
                                  <PinOff size={13} />
                                ) : (
                                  <Pin size={13} />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}

                      {sharedResources.map((item) => (
                        <div key={item.id} className="mat-compact-row">
                          <div className="mat-compact-info">
                            <div className="mat-compact-top">
                              <span className="doc-type-chip">
                                {item.type === "link"
                                  ? "LINK"
                                  : item.type === "file"
                                  ? "FILE"
                                  : "NOTE"}
                              </span>
                            </div>
                            <strong className="mat-compact-title">{item.title}</strong>
                            <span className="mat-compact-meta">By {item.sharedBy}</span>
                          </div>
                          <div className="mat-compact-actions">
                            {item.type === "link" && item.url && (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-mat-icon"
                                title="Open link"
                                aria-label={`Open ${item.title}`}
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                            {item.type === "file" && (
                              <button
                                type="button"
                                onClick={() => onDownloadSharedFile?.(item)}
                                className="btn-mat-icon"
                                title="Download file"
                                aria-label={`Download ${item.title}`}
                              >
                                <Download size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SUB-TAB 3: MY UPLOADS */}
              {materialsSubTab === "my-uploads" && (
                <div className="materials-section-block">
                  {filteredPersonalMaterials.length === 0 ? (
                    <p className="side-empty-note">You haven&apos;t uploaded any personal study files yet.</p>
                  ) : (
                    <div className="mat-compact-list">
                      {filteredPersonalMaterials.map((mat) => (
                        <div key={mat.id} className="mat-compact-row">
                          <div className="mat-compact-info">
                            <div className="mat-compact-top">
                              <span className="doc-type-chip">{mat.fileType}</span>
                              <span className="personal-scope-chip">
                                {mat.sharedWithGroup ? "Shared" : "Private"}
                              </span>
                            </div>
                            <strong className="mat-compact-title">{mat.title}</strong>
                            <span className="mat-compact-meta">
                              {mat.subject} · {formatUploadDate(mat.uploadDate)}
                            </span>
                          </div>
                          <div className="mat-compact-actions">
                            <button
                              type="button"
                              onClick={() => onOpenMaterial?.(mat, 1)}
                              className={`btn-mat-icon ${activeDocument?.id === mat.id ? "is-open" : ""}`}
                              title="Preview"
                              aria-label={`Preview ${mat.title}`}
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadMaterial?.(mat)}
                              className="btn-mat-icon"
                              title="Download"
                              aria-label={`Download ${mat.title}`}
                            >
                              <Download size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
