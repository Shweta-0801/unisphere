import { useState, useMemo, useEffect, useRef } from "react";
import {
  Users,
  Send,
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowLeft,
  Sparkles,
  BookOpen,
  Search,
  RotateCcw,
  Clock,
  FileText,
  Play,
  Pause
} from "lucide-react";
import AppLayout from "../../components/layout/AppLayout";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { studyRoomsData } from "../../data/groupStudyData";
import {
  CATEGORY_CHIPS,
  MAX_ROOM_CAPACITY,
  MIN_ROOM_CAPACITY,
  SUBJECT_OPTIONS,
  addMessageToRoom,
  createStudyRoomObject,
  getStudyUserIdentity,
  isRoomFull,
  isUserMemberOfRoom,
  joinStudyRoom,
  leaveStudyRoom,
  loadStoredStudyRooms,
  matchesCategoryFilter,
  saveStoredStudyRooms,
  validateNewGroupInput
} from "../../utils/groupStudyStore";
import "./GroupStudy.css";

export default function GroupStudyPage() {
  const { user } = useAuth();
  const { t, td } = useLanguage();
  const identity = getStudyUserIdentity(user);

  const createBtnRef = useRef(null);
  const modalTitleInputRef = useRef(null);

  // Persistent Study Groups State
  const [rooms, setRooms] = useState(() => loadStoredStudyRooms(studyRoomsData));
  const [activeRoomId, setActiveRoomId] = useState(() => {
    const initial = loadStoredStudyRooms(studyRoomsData);
    return initial[0]?.id || studyRoomsData[0].id;
  });
  const [viewMode, setViewMode] = useState("browse"); // "browse" | "details"
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Circles");

  // Create Group Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [newGroupData, setNewGroupData] = useState({
    title: "",
    subject: SUBJECT_OPTIONS[0],
    topic: "",
    description: "",
    documentTitle: "",
    schedule: "Daily 5:00 PM",
    maxMembers: "6"
  });

  // Active Room Details & Chat State
  const activeRoom = rooms.find((r) => r.id === activeRoomId) || rooms[0];
  const [currentPage, setCurrentPage] = useState(activeRoom?.defaultPage || 1);
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState("");
  const [toastMessage, setToastMessage] = useState(null);

  // Collaborative Pomodoro Focus Timer
  const [pomodoroSeconds, setPomodoroSeconds] = useState(25 * 60);
  const [isPomodoroRunning, setIsPomodoroRunning] = useState(false);

  useEffect(() => {
    saveStoredStudyRooms(rooms);
  }, [rooms]);

  useEffect(() => {
    if (!showCreateModal) return undefined;
    modalTitleInputRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowCreateModal(false);
        createBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showCreateModal]);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 3500);
  };

  useEffect(() => {
    if (!isPomodoroRunning) return undefined;
    const interval = setInterval(() => {
      setPomodoroSeconds((prev) => {
        if (prev <= 1) {
          setIsPomodoroRunning(false);
          triggerToast("⏰ Focus session complete! Take a 5-minute break.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPomodoroRunning]);

  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  // Filtered rooms for browse view with fixed category mapping & search
  const filteredRooms = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return rooms.filter((room) => {
      const matchesCategory = matchesCategoryFilter(room, selectedCategory);
      const matchesSearch =
        !q ||
        room.title.toLowerCase().includes(q) ||
        room.subject.toLowerCase().includes(q) ||
        room.category.toLowerCase().includes(q) ||
        room.description.toLowerCase().includes(q) ||
        room.code.toLowerCase().includes(q) ||
        (room.host && room.host.toLowerCase().includes(q));

      return matchesCategory && matchesSearch;
    });
  }, [rooms, searchQuery, selectedCategory]);

  // Handle Join / Leave Group with strict capacity & identity checks
  const handleToggleJoin = (roomId) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    if (!targetRoom) return;

    const alreadyJoined = isUserMemberOfRoom(targetRoom, identity.userId);
    const result = alreadyJoined
      ? leaveStudyRoom(targetRoom, user)
      : joinStudyRoom(targetRoom, user);

    if (!result.ok) {
      triggerToast(`⚠️ ${result.reason}`);
      return;
    }

    setRooms((prevRooms) =>
      prevRooms.map((room) => (room.id === roomId ? result.room : room))
    );

    if (alreadyJoined) {
      triggerToast(`Left "${targetRoom.title}".`);
    } else {
      triggerToast(`👥 Joined "${targetRoom.title}"!`);
    }
  };

  // Open Details view for a selected group
  const handleViewDetails = (roomId) => {
    setActiveRoomId(roomId);
    const room = rooms.find((r) => r.id === roomId);
    if (room) {
      setCurrentPage(room.defaultPage || 1);
    }
    setChatError("");
    setViewMode("details");
  };

  // Post a validated message in the active room discussion
  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!activeRoom) return;

    const result = addMessageToRoom(activeRoom, chatInput, user);
    if (!result.ok) {
      setChatError(result.error);
      return;
    }

    setRooms((prevRooms) =>
      prevRooms.map((room) => (room.id === activeRoom.id ? result.room : room))
    );
    setChatInput("");
    setChatError("");
  };

  // Handle Create Group Form Submit
  const handleCreateGroupSubmit = (e) => {
    e.preventDefault();
    const validation = validateNewGroupInput(newGroupData);
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    const newRoom = createStudyRoomObject(newGroupData, user);

    setRooms((prev) => [newRoom, ...prev]);
    setActiveRoomId(newRoom.id);
    setCurrentPage(1);
    setShowCreateModal(false);
    setViewMode("details");
    setNewGroupData({
      title: "",
      subject: SUBJECT_OPTIONS[0],
      topic: "",
      description: "",
      documentTitle: "",
      schedule: "Daily 5:00 PM",
      maxMembers: "6"
    });
    setFormErrors({});
    triggerToast(`🎉 Study group "${newRoom.title}" created!`);
  };

  const openCreateModal = () => {
    setFormErrors({});
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    createBtnRef.current?.focus();
  };

  // Find document content for current page
  const pageSection =
    activeRoom?.documentSections?.find((s) => s.page === currentPage) || {
      title: `Page ${currentPage}: Study Material`,
      text: "Collaborative notes for this study topic.",
      insight: "Key concept review for semester exam."
    };

  const activeRoomMemberCount = activeRoom?.activeStudents?.length || 0;
  const activeRoomCapacity = activeRoom?.maxMembers || 6;
  const activeRoomIsJoined = isUserMemberOfRoom(activeRoom, identity.userId);
  const activeRoomIsFull = isRoomFull(activeRoom);

  return (
    <AppLayout activePath="/group-study">
      <div className="group-study-page-root">
        {/* Toast Feedback */}
        {toastMessage && (
          <div className="study-toast" role="status" aria-live="polite">
            <Sparkles size={14} className="toast-sparkle" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Page Header Banner */}
        <header className="group-study-header">
          <div>
            <div className="study-tag-row">
              <span className="study-badge">Academic Study Circles</span>
              <span className="study-status">👥 {rooms.length} Active Circles</span>
            </div>
            <h1 className="study-main-title">{t("groupStudy.title", "Group Study Circles")}</h1>
            <p className="study-sub-text">
              {t("groupStudy.subtitle", "Join peer-led study groups to revise difficult semester concepts, discuss verified lecture notes, and prepare for exams collaboratively.")}
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {/* Pomodoro Focus Timer Widget */}
            <div className="pomodoro-timer-card" aria-label="Pomodoro focus timer">
              <div className="pomodoro-header">
                <span className="pomodoro-label">Focus Timer</span>
                <span className="pomodoro-digits">{formatTimer(pomodoroSeconds)}</span>
              </div>
              <div className="pomodoro-controls">
                <button
                  type="button"
                  onClick={() => setIsPomodoroRunning((r) => !r)}
                  className="pomodoro-btn-run"
                  aria-label={isPomodoroRunning ? "Pause focus timer" : "Start focus timer"}
                >
                  {isPomodoroRunning ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                  <span>{isPomodoroRunning ? "Pause" : "Focus"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPomodoroRunning(false);
                    setPomodoroSeconds(25 * 60);
                  }}
                  className="pomodoro-btn-reset"
                  aria-label="Reset focus timer"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                </button>
              </div>
            </div>

            {viewMode === "details" && (
              <button
                type="button"
                onClick={() => setViewMode("browse")}
                className="btn-back-to-groups"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>{td("All Study Circles")}</span>
              </button>
            )}
            <button
              ref={createBtnRef}
              type="button"
              onClick={openCreateModal}
              className="pomodoro-btn-run"
              style={{ padding: "9px 18px", fontSize: "13px" }}
            >
              <Plus size={14} aria-hidden="true" />
              <span>{t("groupStudy.createCircleBtn", "Create Study Group")}</span>
            </button>
          </div>
        </header>

        {/* VIEW 1: BROWSE GROUPS */}
        {viewMode === "browse" && (
          <div className="group-study-browse-section">
            {/* Search and Discovery Head Bar */}
            <div className="browse-head-bar">
              <div className="browse-search-box">
                <Search size={15} style={{ color: "var(--text-muted, #8D857D)" }} aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Search study circles"
                  placeholder={t("groupStudy.searchPlaceholder", "Search groups by topic, subject, code, or host...")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search query"
                    style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted, #8D857D)" }}
                  >
                    ✕
                  </button>
                )}
              </div>

              <span style={{ fontSize: "13px", color: "var(--text-muted, #8D857D)", fontWeight: "600" }}>
                {td("Showing")} {filteredRooms.length} {td("of")} {rooms.length} {td("Study Circles")}
              </span>
            </div>

            {/* Subject Filter Category Pills */}
            <div className="group-study-subject-filters" role="group" aria-label="Filter study circles by subject">
              {CATEGORY_CHIPS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`group-filter-chip ${selectedCategory === cat ? "active" : ""}`}
                  aria-pressed={selectedCategory === cat}
                >
                  {cat === "All Circles" && "📚 "}
                  {cat === "Data Structures" && "🌳 "}
                  {cat === "DBMS" && "🗄️ "}
                  {cat === "Operating Systems" && "⚡ "}
                  {cat === "Computer Networks" && "🌐 "}
                  {td(cat)}
                </button>
              ))}
            </div>

            {/* Empty State */}
            {filteredRooms.length === 0 ? (
              <div className="group-empty-state">
                <div className="group-empty-icon">
                  <Users size={36} aria-hidden="true" />
                </div>
                <h3>{td("No Study Circles Found")}</h3>
                <p>
                  {td("No active study groups match your search or selected subject. You can reset filters or start a new group.")}
                </p>
                <div style={{ display: "inline-flex", gap: "10px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategory("All Circles");
                    }}
                    className="btn-modal-cancel"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>{td("Reset Filters")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="btn-modal-submit"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                  >
                    <Plus size={13} aria-hidden="true" />
                    <span>{t("groupStudy.createCircleBtn", "Create Study Group")}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Groups Cards Grid */
              <div className="groups-grid">
                {filteredRooms.map((room) => {
                  const memberCount = room.activeStudents.length;
                  const maxCap = room.maxMembers;
                  const isJoined = isUserMemberOfRoom(room, identity.userId);
                  const isFull = isRoomFull(room);

                  return (
                    <article key={room.id} className="group-study-card">
                      {/* Top Row: Subject Tag, Code Pill & Status/Capacity */}
                      <div className="group-card-top">
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span className="group-subject-tag">{td(room.category)}</span>
                          <span className="group-code-pill">{room.code}</span>
                        </div>
                        <span className={`group-status-pill ${isFull ? "status-full" : ""}`}>
                          {isFull ? td("Room Full") : td(room.status || "Active Circle")}
                        </span>
                      </div>

                      <h3 className="group-card-title">{td(room.title)}</h3>
                      <p className="group-card-desc">{td(room.description)}</p>

                      {/* Schedule Badge */}
                      {room.schedule && (
                        <div style={{ marginBottom: "10px" }}>
                          <span className="group-schedule-tag">
                            <Clock size={11} aria-hidden="true" />
                            <span>{td(room.schedule)}</span>
                          </span>
                        </div>
                      )}

                      {/* Resource Material Pill */}
                      {room.documentTitle && (
                        <div className="group-resource-pill">
                          <FileText size={12} aria-hidden="true" />
                          <span>{td(room.documentTitle)}</span>
                        </div>
                      )}

                      {/* Host & Members Strip */}
                      <div className="group-card-meta">
                        <div className="group-host-info">
                          <span style={{ color: "var(--text-muted, #8D857D)" }}>{t("groupStudy.host", "Host:")}</span>
                          <span>{room.host}</span>
                        </div>
                        <span className={`group-members-badge ${isFull ? "badge-full" : ""}`}>
                          👥 {memberCount} / {maxCap} {t("groupStudy.members", "Members")}
                        </span>
                      </div>

                      {/* Card Actions */}
                      <div className="group-card-actions">
                        <button
                          type="button"
                          onClick={() => handleViewDetails(room.id)}
                          className="btn-group-view"
                          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}
                        >
                          <BookOpen size={13} aria-hidden="true" />
                          <span>{t("groupStudy.viewNotes", "View Notes")}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleJoin(room.id)}
                          disabled={!isJoined && isFull}
                          className={`btn-group-join ${isJoined ? "joined" : ""} ${!isJoined && isFull ? "room-full-disabled" : ""}`}
                          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "5px" }}
                          title={!isJoined && isFull ? `Circle at capacity (${memberCount}/${maxCap})` : undefined}
                        >
                          {isJoined
                            ? t("groupStudy.joinedLeave", "✓ Joined (Leave)")
                            : isFull
                            ? td("Room Full")
                            : t("groupStudy.joinGroup", "+ Join Group")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: GROUP DETAILS & STUDY WORKSPACE */}
        {viewMode === "details" && activeRoom && (
          <div>
            {/* Room Selector Pills */}
            <div className="rooms-selector-bar">
              <span className="rooms-label">Available Circles:</span>
              <div className="rooms-pills-list" role="group" aria-label="Switch active study circle">
                {rooms.map((room) => {
                  const isSelected = room.id === activeRoom.id;
                  const count = room.activeStudents.length;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        setActiveRoomId(room.id);
                        setCurrentPage(room.defaultPage || 1);
                        setChatError("");
                      }}
                      className={`room-pill-btn ${isSelected ? "active" : ""}`}
                      aria-pressed={isSelected}
                    >
                      <span className="pill-code">{room.code}</span>
                      <span className="pill-title">{room.category}</span>
                      <span className="pill-members">👥 {count}/{room.maxMembers}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Main Collaboration Workspace Grid */}
            <div className="study-workspace-grid">
              {/* Study Document Canvas (Left Column) */}
              <div className="study-document-canvas">
                <div className="canvas-header-bar">
                  <div className="doc-meta-info">
                    <span className="doc-title">{activeRoom.title}</span>
                    <span className="doc-subject">
                      {activeRoom.subject} · {activeRoom.documentTitle}
                    </span>
                  </div>

                  {/* Page Controls */}
                  <div className="doc-page-controls">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage <= 1}
                      className="page-nav-btn"
                      aria-label="Previous page"
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </button>
                    <span className="page-indicator">
                      Page {currentPage} of {activeRoom.totalPages || 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((p) =>
                          Math.min(activeRoom.totalPages || 1, p + 1)
                        )
                      }
                      disabled={currentPage >= (activeRoom.totalPages || 1)}
                      className="page-nav-btn"
                      aria-label="Next page"
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Clean Document Content Sheet */}
                <div className="document-sheet">
                  <div className="document-inner-text">
                    <h3 className="sheet-heading">{pageSection.title}</h3>
                    <div className="sheet-divider" />
                    <p className="sheet-body-text">{pageSection.text}</p>

                    {pageSection.insight && (
                      <div className="sheet-callout-box">
                        <span className="callout-title">Exam Revision Key Insight:</span>
                        <p className="callout-text">{pageSection.insight}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Bar in Canvas */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    flexWrap: "wrap",
                    paddingTop: "14px",
                    borderTop: "1px solid var(--border-color, #D6D0C8)",
                    fontSize: "12.5px",
                    color: "var(--text-muted, #8D857D)"
                  }}
                >
                  <span>
                    Study Resource: <strong>{activeRoom.documentTitle}</strong> · Host: <strong>{activeRoom.host}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleJoin(activeRoom.id)}
                    disabled={!activeRoomIsJoined && activeRoomIsFull}
                    className={`btn-group-join ${activeRoomIsJoined ? "joined" : ""} ${!activeRoomIsJoined && activeRoomIsFull ? "room-full-disabled" : ""}`}
                    style={{ padding: "6px 14px", fontSize: "12px" }}
                  >
                    {activeRoomIsJoined
                      ? "✓ Joined (Leave)"
                      : activeRoomIsFull
                      ? `Room Full (${activeRoomMemberCount}/${activeRoomCapacity})`
                      : "+ Join This Group"}
                  </button>
                </div>
              </div>

              {/* Participants & Discussion (Right Column) */}
              <div className="study-sidebar-column">
                {/* Participants Card */}
                <div className="participants-card">
                  <div className="card-section-title" style={{ justifyContent: "space-between" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                      <Users size={16} aria-hidden="true" />
                      <span>
                        Participants ({activeRoomMemberCount} / {activeRoomCapacity})
                      </span>
                    </span>
                    {activeRoomIsFull && (
                      <span className="group-status-pill status-full">Full</span>
                    )}
                  </div>

                  <div className="participants-list">
                    {activeRoom.activeStudents.map((student) => {
                      const isSelf = student.userId === identity.userId;
                      return (
                        <div key={student.id} className="participant-row">
                          <div className="participant-avatar" aria-hidden="true">
                            {student.initials}
                          </div>
                          <div className="participant-info">
                            <div className="participant-name-row">
                              <span className="participant-name">
                                {student.name}
                              </span>
                              {isSelf && (
                                <span className="you-chip">You</span>
                              )}
                            </div>
                            <div className="participant-status-row">
                              <span className="status-online-dot" aria-hidden="true" />
                              <span className="status-online-text">
                                {student.status}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Room Discussion / Doubts */}
                <div className="study-chat-card">
                  <div className="card-section-title" style={{ justifyContent: "space-between" }}>
                    <span>Room Discussion &amp; Doubts</span>
                    <span style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-muted, #8D857D)" }}>
                      {activeRoom.chat.length} {activeRoom.chat.length === 1 ? "msg" : "msgs"}
                    </span>
                  </div>

                  <div className="chat-messages-container" aria-live="polite">
                    {activeRoom.chat.map((msg) => (
                      <div key={msg.id} className="chat-msg-row">
                        <div className="msg-avatar" aria-hidden="true">{msg.avatar}</div>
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

                  {chatError && (
                    <div className="chat-inline-error" role="alert">
                      {chatError}
                    </div>
                  )}

                  <form onSubmit={handleSendMessage} noValidate className="chat-input-form">
                    <input
                      type="text"
                      aria-label="Post a doubt or note for this circle"
                      placeholder="Post a doubt or note for this circle..."
                      value={chatInput}
                      onChange={(e) => {
                        setChatInput(e.target.value);
                        if (chatError) setChatError("");
                      }}
                      className={`chat-input-field ${chatError ? "input-invalid" : ""}`}
                      aria-invalid={!!chatError}
                    />
                    <button
                      type="submit"
                      className="chat-send-btn"
                      aria-label="Send message"
                    >
                      <Send size={14} aria-hidden="true" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CREATE STUDY GROUP MODAL */}
        {showCreateModal && (
          <div
            className="group-modal-overlay"
            onClick={closeCreateModal}
            role="presentation"
          >
            <div
              className="group-modal-box"
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-group-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="group-modal-header">
                <div>
                  <h3 id="create-group-modal-title">Create New Study Group</h3>
                  <p>Start a peer study circle for your semester subject.</p>
                </div>
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="group-modal-close"
                  aria-label="Close create study group modal"
                >
                  ✕
                </button>
              </div>

              {(formErrors.title || formErrors.topic || formErrors.subject || formErrors.maxMembers) && (
                <div className="group-form-error" role="alert">
                  Please fix the highlighted fields before creating the study group.
                </div>
              )}

              <form onSubmit={handleCreateGroupSubmit} noValidate>
                <div className="group-form-group">
                  <label htmlFor="group-title-input">Group Title *</label>
                  <input
                    ref={modalTitleInputRef}
                    id="group-title-input"
                    type="text"
                    required
                    placeholder="e.g. Graph Algorithms & Dijkstra Walkthrough"
                    value={newGroupData.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewGroupData((prev) => ({ ...prev, title: val }));
                      if (formErrors.title) setFormErrors((prev) => ({ ...prev, title: "" }));
                    }}
                    className={`group-form-input ${formErrors.title ? "input-invalid" : ""}`}
                    aria-invalid={!!formErrors.title}
                  />
                  {formErrors.title && (
                    <span className="group-field-error">{formErrors.title}</span>
                  )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "12px" }}>
                  <div className="group-form-group">
                    <label htmlFor="group-subject-select">Subject Course *</label>
                    <select
                      id="group-subject-select"
                      value={newGroupData.subject}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewGroupData((prev) => ({ ...prev, subject: val }));
                        if (formErrors.subject) setFormErrors((prev) => ({ ...prev, subject: "" }));
                      }}
                      className="group-form-select"
                    >
                      {SUBJECT_OPTIONS.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="group-form-group">
                    <label htmlFor="group-capacity-input">
                      Max Capacity ({MIN_ROOM_CAPACITY}–{MAX_ROOM_CAPACITY}) *
                    </label>
                    <input
                      id="group-capacity-input"
                      type="number"
                      min={MIN_ROOM_CAPACITY}
                      max={MAX_ROOM_CAPACITY}
                      step="1"
                      value={newGroupData.maxMembers}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewGroupData((prev) => ({ ...prev, maxMembers: val }));
                        if (formErrors.maxMembers) setFormErrors((prev) => ({ ...prev, maxMembers: "" }));
                      }}
                      className={`group-form-input ${formErrors.maxMembers ? "input-invalid" : ""}`}
                      aria-invalid={!!formErrors.maxMembers}
                    />
                    {formErrors.maxMembers && (
                      <span className="group-field-error">{formErrors.maxMembers}</span>
                    )}
                  </div>
                </div>

                <div className="group-form-group">
                  <label htmlFor="group-topic-input">Syllabus Topic / Focus Area *</label>
                  <input
                    id="group-topic-input"
                    type="text"
                    required
                    placeholder="e.g. Shortest Path Trees, Adjacency Lists, Priority Queues"
                    value={newGroupData.topic}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewGroupData((prev) => ({ ...prev, topic: val }));
                      if (formErrors.topic) setFormErrors((prev) => ({ ...prev, topic: "" }));
                    }}
                    className={`group-form-input ${formErrors.topic ? "input-invalid" : ""}`}
                    aria-invalid={!!formErrors.topic}
                  />
                  {formErrors.topic && (
                    <span className="group-field-error">{formErrors.topic}</span>
                  )}
                </div>

                <div className="group-form-group">
                  <label htmlFor="group-schedule-input">Schedule / Meeting Timing (Optional)</label>
                  <input
                    id="group-schedule-input"
                    type="text"
                    placeholder="e.g. Daily 5:00 PM – 6:30 PM or Weekends 11 AM"
                    value={newGroupData.schedule}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewGroupData((prev) => ({ ...prev, schedule: val }));
                    }}
                    className="group-form-input"
                  />
                </div>

                <div className="group-form-group">
                  <label htmlFor="group-description-input">Brief Description (Optional)</label>
                  <textarea
                    id="group-description-input"
                    rows={2}
                    placeholder="Briefly describe what this group will revise together..."
                    value={newGroupData.description}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewGroupData((prev) => ({ ...prev, description: val }));
                    }}
                    className="group-form-textarea"
                  />
                </div>

                <div className="group-form-group">
                  <label htmlFor="group-doc-input">Referenced Notes / Document Title (Optional)</label>
                  <input
                    id="group-doc-input"
                    type="text"
                    placeholder="e.g. Unit 4: Graphs & Greedy Algorithms.pdf"
                    value={newGroupData.documentTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewGroupData((prev) => ({ ...prev, documentTitle: val }));
                    }}
                    className="group-form-input"
                  />
                </div>

                <div className="group-modal-actions">
                  <button
                    type="button"
                    onClick={closeCreateModal}
                    className="btn-modal-cancel"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-modal-submit">
                    Create &amp; Start Circle
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
