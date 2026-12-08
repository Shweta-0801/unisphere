import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Calendar,
  Clock,
  Compass,
  Globe,
  Info,
  KeyRound,
  Lock,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  Video,
  X
} from "lucide-react";
import AppLayout from "../../components/layout/AppLayout";
import RoomDetailsModal from "../../components/groupStudy/RoomDetailsModal";
import { useLiveStudy } from "../../context/LiveStudyContext";
import {
  MAX_ROOM_CAPACITY,
  MIN_ROOM_CAPACITY,
  SEMESTER_OPTIONS,
  SUBJECT_OPTIONS,
  buildInviteLinkForRoom,
  computeRoomScheduleStatus,
  evaluateRoomAccess,
  findRoomByCodeOrInvite,
  generateUniqueRoomCode,
  isRoomFull,
  isUserHostOfRoom,
  isUserMemberOfRoom,
  partitionDashboardRooms,
  validateNewGroupInput
} from "../../utils/groupStudyStore";
import "./GroupStudy.css";

function getLocalDateInputDefault() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getLocalTimeInputDefault() {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${min}`;
}

function formatTimer(secs) {
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function getCreatedTimestampMs(room) {
  const idMatch = String(room?.id || "").match(/room-(\d+)/);
  if (idMatch) return Number(idMatch[1]);
  const startMs = room?.scheduledStart ? new Date(room.scheduledStart).getTime() : 0;
  return Number.isFinite(startMs) ? startMs : 0;
}

export default function GroupStudyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    user,
    identity,
    rooms,
    nowMs,
    activeMeetingRoom,
    waitingRoomId,
    setWaitingRoomId,
    copiedRoomId,
    toastMessage,
    timerMode,
    pomodoroSeconds,
    isPomodoroRunning,
    setIsPomodoroRunning,
    switchTimerMode,
    resetTimer,
    copyInviteLink,
    attemptEnterRoom,
    createNewRoom,
    cancelStudyRoom,
    submitJoinRequest,
    expandMeeting
  } = useLiveStudy();

  const createBtnRef = useRef(null);
  const modalTitleInputRef = useRef(null);
  const exploreSectionRef = useRef(null);

  // My Study Rooms filter tab: "all" | "live" | "upcoming" | "past"
  const [myRoomsFilter, setMyRoomsFilter] = useState("all");

  // Explore Public Rooms Filters & Sort
  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [semesterFilter, setSemesterFilter] = useState("All");
  const [sortBy, setSortBy] = useState("relevant"); // "relevant" | "newest"

  // Quick Join by Code / Invite URL
  const [privateCodeInput, setPrivateCodeInput] = useState("");
  const [privateJoinError, setPrivateJoinError] = useState("");

  // Selected Room for Room Details Modal
  const [detailsRoomId, setDetailsRoomId] = useState(null);

  // Create Study Room Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [newRoomData, setNewRoomData] = useState(() => ({
    title: "",
    subject: SUBJECT_OPTIONS[0],
    semester: "",
    topic: "",
    description: "",
    scheduledDate: getLocalDateInputDefault(),
    scheduledStartTime: getLocalTimeInputDefault(),
    scheduledEndTime: "",
    maxMembers: "8",
    visibility: "public",
    code: generateUniqueRoomCode("public")
  }));

  // Handle ?join=CODE invite link cleanly once when URL param appears
  const handledInviteRef = useRef(null);
  useEffect(() => {
    const joinParam = searchParams.get("join");
    if (!joinParam || handledInviteRef.current === joinParam) return;
    handledInviteRef.current = joinParam;

    const match = findRoomByCodeOrInvite(rooms, joinParam);
    setSearchParams({}, { replace: true });
    if (!match.found || !match.room) {
      setPrivateCodeInput(joinParam);
      setPrivateJoinError(match.error);
      return;
    }
    attemptEnterRoom(match.room);
  }, [searchParams, setSearchParams, rooms, attemptEnterRoom]);

  useEffect(() => {
    if (!showCreateModal) return undefined;

    const { body, documentElement } = document;
    const scrollY = window.scrollY;
    const previousBodyStyles = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight
    };
    const previousDocumentOverflow = documentElement.style.overflow;
    const scrollbarWidth = window.innerWidth - documentElement.clientWidth;

    // Keep the document at its current position while the modal owns vertical scrolling.
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    documentElement.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      const bodyPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${bodyPaddingRight + scrollbarWidth}px`;
    }

    modalTitleInputRef.current?.focus();
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowCreateModal(false);
        createBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      Object.assign(body.style, previousBodyStyles);
      documentElement.style.overflow = previousDocumentOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [showCreateModal]);

  const availableSubjects = useMemo(() => {
    const set = new Set(SUBJECT_OPTIONS);
    rooms.forEach((r) => {
      if (r.subject) set.add(r.subject);
    });
    return Array.from(set);
  }, [rooms]);

  const availableSemesters = useMemo(() => {
    const set = new Set();
    rooms.forEach((r) => {
      if (r.semester) set.add(r.semester);
    });
    return SEMESTER_OPTIONS.filter((s) => set.has(s));
  }, [rooms]);

  // Partition all rooms cleanly into Active/Upcoming vs History
  const { activeAndUpcoming, history: historyRooms } = useMemo(
    () => partitionDashboardRooms(rooms, nowMs),
    [rooms, nowMs]
  );

  // C. MY STUDY ROOMS: created or joined by the current user
  const myActiveAndUpcoming = useMemo(() => {
    return activeAndUpcoming.filter(
      (room) => isUserHostOfRoom(room, user) || isUserMemberOfRoom(room, identity.userId)
    );
  }, [activeAndUpcoming, user, identity.userId]);

  const myPastRooms = useMemo(() => {
    return historyRooms.filter(
      (room) => isUserHostOfRoom(room, user) || isUserMemberOfRoom(room, identity.userId)
    );
  }, [historyRooms, user, identity.userId]);

  const filteredMyRooms = useMemo(() => {
    if (myRoomsFilter === "past") return myPastRooms;
    if (myRoomsFilter === "live") {
      return myActiveAndUpcoming.filter((r) => computeRoomScheduleStatus(r, nowMs).isLive);
    }
    if (myRoomsFilter === "upcoming") {
      return myActiveAndUpcoming.filter((r) => computeRoomScheduleStatus(r, nowMs).isUpcoming);
    }
    // "all" shows active & upcoming rooms cleanly; ended/cancelled meetings live in "Past"
    return myActiveAndUpcoming;
  }, [myRoomsFilter, myActiveAndUpcoming, myPastRooms, nowMs]);

  const myCounts = useMemo(() => {
    const liveCount = myActiveAndUpcoming.filter(
      (r) => computeRoomScheduleStatus(r, nowMs).isLive
    ).length;
    const upcomingCount = myActiveAndUpcoming.filter(
      (r) => computeRoomScheduleStatus(r, nowMs).isUpcoming
    ).length;
    return {
      all: myActiveAndUpcoming.length,
      live: liveCount,
      upcoming: upcomingCount,
      past: myPastRooms.length
    };
  }, [myActiveAndUpcoming, myPastRooms.length, nowMs]);

  // D. EXPLORE PUBLIC ROOMS: strictly public & not ended/cancelled
  const explorePublicRooms = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = activeAndUpcoming.filter((room) => {
      if (room.visibility === "private") return false;
      if (subjectFilter !== "All" && room.subject !== subjectFilter) return false;
      if (semesterFilter !== "All" && room.semester !== semesterFilter) return false;

      if (q) {
        const haystack = [room.title, room.subject, room.topic]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "newest") {
      sorted.sort((a, b) => getCreatedTimestampMs(b) - getCreatedTimestampMs(a));
    } else {
      // Most relevant: Live first, then upcoming soonest, then higher participant count
      sorted.sort((a, b) => {
        const sa = computeRoomScheduleStatus(a, nowMs);
        const sb = computeRoomScheduleStatus(b, nowMs);
        if (sa.isLive !== sb.isLive) return sa.isLive ? -1 : 1;
        if (sa.isUpcoming && sb.isUpcoming) return sa.countdownMs - sb.countdownMs;
        return (b.activeStudents?.length || 0) - (a.activeStudents?.length || 0);
      });
    }
    return sorted;
  }, [activeAndUpcoming, subjectFilter, semesterFilter, searchQuery, sortBy, nowMs]);

  const waitingRoom = useMemo(
    () => rooms.find((r) => r.id === waitingRoomId) || null,
    [rooms, waitingRoomId]
  );

  const waitingAccess = useMemo(
    () => (waitingRoom ? evaluateRoomAccess(waitingRoom, user, nowMs) : null),
    [waitingRoom, user, nowMs]
  );

  const detailsRoom = useMemo(
    () => rooms.find((r) => r.id === detailsRoomId) || null,
    [rooms, detailsRoomId]
  );

  const handlePrivateCodeSubmit = (e) => {
    e.preventDefault();
    setPrivateJoinError("");
    const result = findRoomByCodeOrInvite(rooms, privateCodeInput);
    if (!result.found || !result.room) {
      setPrivateJoinError(result.error);
      return;
    }

    setPrivateCodeInput("");
    attemptEnterRoom(result.room);
  };

  const handleOpenCreateModal = () => {
    setFormErrors({});
    setNewRoomData({
      title: "",
      subject: SUBJECT_OPTIONS[0],
      semester: "",
      topic: "",
      description: "",
      scheduledDate: getLocalDateInputDefault(),
      scheduledStartTime: getLocalTimeInputDefault(),
      scheduledEndTime: "",
      maxMembers: "8",
      visibility: "public",
      code: generateUniqueRoomCode("public")
    });
    setShowCreateModal(true);
  };

  const handleVisibilitySelect = (nextVisibility) => {
    setNewRoomData((prev) => {
      if (prev.visibility === nextVisibility) return prev;
      return {
        ...prev,
        visibility: nextVisibility,
        code: generateUniqueRoomCode(nextVisibility)
      };
    });
  };

  const handleCreateRoomSubmit = (e) => {
    e.preventDefault();
    const validation = validateNewGroupInput(newRoomData, Date.now());
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    createNewRoom(newRoomData);
    setShowCreateModal(false);
    setFormErrors({});
  };

  const handleScrollToExplore = () => {
    exploreSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const renderRoomCard = (room) => {
    const scheduleInfo = computeRoomScheduleStatus(room, nowMs);
    const memberCount = room.activeStudents?.length || 0;
    const isHost = isUserHostOfRoom(room, user);
    const isJoined = isUserMemberOfRoom(room, identity.userId);
    const isFull = isRoomFull(room);
    const isCurrentlyOpen = activeMeetingRoom?.id === room.id;

    const primaryDisabled =
      !isCurrentlyOpen &&
      (scheduleInfo.isUpcoming || scheduleInfo.isEnded || (!isJoined && !isHost && isFull));

    let primaryLabel = "Join";
    if (isCurrentlyOpen) primaryLabel = "Continue";
    else if (scheduleInfo.isEnded) primaryLabel = room.cancelled ? "Cancelled" : "Ended";
    else if (scheduleInfo.isUpcoming) primaryLabel = "Upcoming";
    else if (!isJoined && !isHost && isFull) primaryLabel = "Room Full";
    else if (isHost && !room.hostPresent) primaryLabel = "Start";
    else if (isJoined) primaryLabel = "Continue";

    return (
      <article key={room.id} className="gs-room-card">
        <div className="gs-card-top">
          <div className="gs-card-badges">
            <span className={`visibility-pill ${room.visibility}`}>
              {room.visibility === "private" ? (
                <>
                  <Lock size={10} aria-hidden="true" /> Private
                </>
              ) : (
                <>
                  <Globe size={10} aria-hidden="true" /> Public
                </>
              )}
            </span>
            <span
              className={`group-status-pill ${
                scheduleInfo.isEnded
                  ? "status-ended"
                  : scheduleInfo.isUpcoming
                  ? "status-upcoming"
                  : isFull && !isJoined
                  ? "status-full"
                  : "status-live"
              }`}
            >
              {room.cancelled
                ? "Cancelled"
                : scheduleInfo.isEnded
                ? "Ended"
                : scheduleInfo.isUpcoming
                ? "Upcoming"
                : "Live"}
            </span>
          </div>
          <span className="gs-card-participants" title="Participants">
            <Users size={13} aria-hidden="true" />
            <span>
              {memberCount}/{room.maxMembers}
            </span>
          </span>
        </div>

        <h3 className="gs-card-title">{room.title}</h3>
        <p className="gs-card-meta-line">
          <span className="gs-card-subject">{room.subject}</span>
          <span aria-hidden="true">·</span>
          <span>{room.topic}</span>
        </p>

        <div className="gs-card-details-list">
          <span>Host: {room.host}</span>
          {scheduleInfo.scheduledSummary && (
            <span className="gs-card-sched">
              <Calendar size={12} aria-hidden="true" />
              <span>{scheduleInfo.scheduledSummary}</span>
            </span>
          )}
        </div>

        <div className="gs-card-actions">
          <button
            type="button"
            onClick={() => setDetailsRoomId(room.id)}
            className="btn-gs-secondary"
          >
            View Details
          </button>

          {!scheduleInfo.isEnded && (
            <button
              type="button"
              onClick={() => (isCurrentlyOpen ? expandMeeting() : attemptEnterRoom(room))}
              disabled={primaryDisabled}
              className={`btn-gs-primary ${isJoined || isCurrentlyOpen ? "is-continue" : ""}`}
            >
              <Video size={13} aria-hidden="true" />
              <span>{primaryLabel}</span>
            </button>
          )}
        </div>
      </article>
    );
  };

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

        {/* Active Minimized Session Banner */}
        {activeMeetingRoom && (
          <div className="minimized-session-banner" role="region" aria-label="Active study session">
            <div className="min-banner-left">
              <span className="floating-live-dot" aria-hidden="true" />
              <div>
                <strong>Currently live in: {activeMeetingRoom.title}</strong>
                <p>
                  {activeMeetingRoom.subject} · Room Code {activeMeetingRoom.code}
                </p>
              </div>
            </div>
            <button type="button" onClick={expandMeeting} className="btn-expand-banner">
              <Maximize2 size={14} aria-hidden="true" />
              <span>Return to Meeting</span>
            </button>
          </div>
        )}

        {/* A. COMPACT PAGE HEADER */}
        <header className="gs-clean-header">
          <div className="gs-header-copy">
            <h1 className="gs-page-title">Group Study</h1>
            <p className="gs-page-subtitle">Study together, collaborate, and share knowledge.</p>
          </div>

          {/* Compact Pomodoro Study Timer */}
          <div className="gs-compact-pomo" aria-label="Focus timer">
            <button
              type="button"
              onClick={() => switchTimerMode(timerMode === "focus" ? "break" : "focus")}
              className={`gs-pomo-mode ${timerMode}`}
              title="Switch Focus (25m) / Break (5m)"
            >
              {timerMode === "focus" ? "25m Focus" : "5m Break"}
            </button>
            <span className="gs-pomo-digits">{formatTimer(pomodoroSeconds)}</span>
            <button
              type="button"
              onClick={() => setIsPomodoroRunning((r) => !r)}
              className="gs-pomo-icon"
              aria-label={isPomodoroRunning ? "Pause timer" : "Start timer"}
              title={isPomodoroRunning ? "Pause timer" : "Start timer"}
            >
              {isPomodoroRunning ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button
              type="button"
              onClick={resetTimer}
              className="gs-pomo-icon"
              aria-label="Reset study timer"
              title="Reset timer"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </header>

        {/* B. QUICK ACTIONS + JOIN BY CODE */}
        <section className="gs-quick-actions-row" aria-label="Quick actions">
          <button
            ref={createBtnRef}
            type="button"
            onClick={handleOpenCreateModal}
            className="gs-quick-card is-primary"
          >
            <span className="gs-quick-icon">
              <Plus size={18} aria-hidden="true" />
            </span>
            <span className="gs-quick-text">
              <strong>Create a Room</strong>
              <span>Host a public or private study session</span>
            </span>
          </button>

          <button
            type="button"
            onClick={handleScrollToExplore}
            className="gs-quick-card"
          >
            <span className="gs-quick-icon">
              <Compass size={18} aria-hidden="true" />
            </span>
            <span className="gs-quick-text">
              <strong>Explore Rooms</strong>
              <span>Browse open public study sessions</span>
            </span>
          </button>

          <form onSubmit={handlePrivateCodeSubmit} className="gs-code-join-card" noValidate>
            <label htmlFor="quick-private-code" className="gs-code-label">
              <KeyRound size={13} aria-hidden="true" />
              <span>Join with Code or Invite Link</span>
            </label>
            <div className="gs-code-input-row">
              <input
                id="quick-private-code"
                type="text"
                placeholder="e.g. PVT-704"
                value={privateCodeInput}
                onChange={(e) => {
                  setPrivateCodeInput(e.target.value);
                  if (privateJoinError) setPrivateJoinError("");
                }}
                className="gs-code-input"
              />
              <button type="submit" className="btn-gs-code-submit">
                Join
              </button>
            </div>
            {privateJoinError && (
              <p className="gs-inline-error" role="alert">
                {privateJoinError}
              </p>
            )}
          </form>
        </section>

        {/* C. MY STUDY ROOMS */}
        <section className="gs-section-block" aria-label="My Study Rooms">
          <div className="gs-section-head">
            <div>
              <h2 className="gs-section-title">My Study Rooms</h2>
              <p className="gs-section-sub">Rooms you created or joined.</p>
            </div>

            <div className="gs-filter-tabs" role="tablist" aria-label="Filter my study rooms">
              {[
                { key: "all", label: `All (${myCounts.all})` },
                { key: "live", label: `Live (${myCounts.live})` },
                { key: "upcoming", label: `Upcoming (${myCounts.upcoming})` },
                { key: "past", label: `Past (${myCounts.past})` }
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={myRoomsFilter === tab.key}
                  onClick={() => setMyRoomsFilter(tab.key)}
                  className={`gs-filter-tab ${myRoomsFilter === tab.key ? "active" : ""}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredMyRooms.length === 0 ? (
            <div className="gs-empty-box">
              <p>
                {myRoomsFilter === "past"
                  ? "No completed or cancelled study sessions yet."
                  : myRoomsFilter === "live"
                  ? "None of your rooms are live right now."
                  : myRoomsFilter === "upcoming"
                  ? "You have no upcoming scheduled rooms."
                  : "You haven't created or joined any study rooms yet."}
              </p>
              {myRoomsFilter === "all" && (
                <button type="button" onClick={handleOpenCreateModal} className="btn-gs-primary">
                  <Plus size={14} aria-hidden="true" />
                  <span>Create a Room</span>
                </button>
              )}
            </div>
          ) : (
            <div className="gs-cards-grid">{filteredMyRooms.map(renderRoomCard)}</div>
          )}
        </section>

        {/* D. EXPLORE PUBLIC ROOMS */}
        <section
          ref={exploreSectionRef}
          id="explore-rooms-section"
          className="gs-section-block"
          aria-label="Explore Public Rooms"
        >
          <div className="gs-section-head">
            <div>
              <h2 className="gs-section-title">Explore Public Rooms</h2>
              <p className="gs-section-sub">Open study sessions available to join.</p>
            </div>
            <span className="gs-count-caption">
              {explorePublicRooms.length} {explorePublicRooms.length === 1 ? "room" : "rooms"}
            </span>
          </div>

          <div className="gs-explore-toolbar">
            <div className="gs-search-field">
              <Search size={15} aria-hidden="true" />
              <input
                type="text"
                aria-label="Search public rooms by name, subject, or topic"
                placeholder="Search by room name, subject, or topic..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="gs-clear-btn"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="gs-toolbar-selects">
              <select
                aria-label="Filter by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="gs-select"
              >
                <option value="All">All Subjects</option>
                {availableSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {availableSemesters.length > 0 && (
                <select
                  aria-label="Filter by semester"
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  className="gs-select"
                >
                  <option value="All">All Semesters</option>
                  {availableSemesters.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Sort public rooms"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="gs-select"
              >
                <option value="relevant">Sort: Most Relevant</option>
                <option value="newest">Sort: Newest</option>
              </select>
            </div>
          </div>

          {explorePublicRooms.length === 0 ? (
            <div className="gs-empty-box">
              <p>No public study rooms match your current search or filters.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSubjectFilter("All");
                  setSemesterFilter("All");
                }}
                className="btn-gs-secondary"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="gs-cards-grid">{explorePublicRooms.map(renderRoomCard)}</div>
          )}
        </section>

        {/* 2. ROOM DETAILS MODAL */}
        <RoomDetailsModal
          room={detailsRoom}
          user={user}
          identity={identity}
          nowMs={nowMs}
          activeMeetingRoomId={activeMeetingRoom?.id}
          copiedRoomId={copiedRoomId}
          onClose={() => setDetailsRoomId(null)}
          onCopyInvite={copyInviteLink}
          onEnterRoom={attemptEnterRoom}
          onExpandMeeting={expandMeeting}
          onSubmitJoinRequest={submitJoinRequest}
          onCancelRoom={cancelStudyRoom}
        />

        {/* WAITING / PRIVATE ENTRY ACCESS MODAL */}
        {waitingRoom && waitingAccess && (
          <div
            className="group-modal-overlay"
            onClick={() => setWaitingRoomId(null)}
            role="presentation"
          >
            <div
              className="group-modal-box waiting-room-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="waiting-room-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="group-modal-header">
                <div>
                  <h3 id="waiting-room-modal-title">{waitingRoom.title}</h3>
                  <p>
                    {waitingRoom.subject} · Host: {waitingRoom.host} · Code {waitingRoom.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWaitingRoomId(null)}
                  className="group-modal-close"
                  aria-label="Close room access dialog"
                >
                  <X size={18} />
                </button>
              </div>

              <div className={`waiting-status-box state-${waitingAccess.reasonCode.toLowerCase()}`}>
                <p className="waiting-primary-msg">{waitingAccess.message}</p>
                {waitingAccess.scheduleInfo?.isUpcoming && (
                  <p className="waiting-countdown-line">
                    <Clock size={14} aria-hidden="true" />{" "}
                    <span>{waitingAccess.scheduleInfo.countdownText}</span>
                  </p>
                )}
              </div>

              {waitingRoom.visibility === "private" && (
                <div className="waiting-prototype-note" role="note">
                  <ShieldAlert size={14} aria-hidden="true" />
                  <span>
                    Frontend Prototype Note: Room state is persisted in localStorage across this
                    browser. Real cross-device host presence &amp; private meeting verification
                    require a backend server.
                  </span>
                </div>
              )}

              <div className="group-modal-actions">
                <button
                  type="button"
                  onClick={() => setWaitingRoomId(null)}
                  className="btn-modal-cancel"
                >
                  Close
                </button>

                {waitingAccess.reasonCode === "NEEDS_APPROVAL" && waitingAccess.canRequest && (
                  <button
                    type="button"
                    onClick={() => submitJoinRequest(waitingRoom.id)}
                    className="btn-modal-submit"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                  >
                    <Send size={14} aria-hidden="true" />
                    <span>Request Host Approval</span>
                  </button>
                )}

                {waitingAccess.allowed && (
                  <button
                    type="button"
                    onClick={() => attemptEnterRoom(waitingRoom)}
                    className="btn-modal-submit"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                  >
                    <Video size={14} aria-hidden="true" />
                    <span>Enter Live Meeting</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* E. CREATE ROOM MODAL (Basic Information -> Room Settings -> Access) */}
        {showCreateModal && (
          <div
            className="group-modal-overlay"
            onClick={() => setShowCreateModal(false)}
            role="presentation"
          >
            <div
              className="group-modal-box create-room-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-group-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="group-modal-header">
                <div>
                  <h3 id="create-group-modal-title">Create Study Room</h3>
                  <p>Set up a live video room and invite peers to collaborate.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="group-modal-close"
                  aria-label="Close create study room modal"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleCreateRoomSubmit} noValidate className="create-room-form">
                <div className="create-room-scroll">
                  {Object.values(formErrors).some(Boolean) && (
                    <div className="group-form-error" role="alert">
                      Please fix the highlighted fields below before creating your room.
                    </div>
                  )}

                  {/* GROUP 1: BASIC INFORMATION */}
                  <fieldset className="form-group-box">
                  <legend className="form-group-legend">Basic Information</legend>

                  <div className="group-form-group">
                    <label htmlFor="group-title-input">Room Name *</label>
                    <input
                      ref={modalTitleInputRef}
                      id="group-title-input"
                      type="text"
                      required
                      placeholder="e.g. DBMS Normalization & SQL Prep"
                      value={newRoomData.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewRoomData((prev) => ({ ...prev, title: val }));
                        if (formErrors.title) setFormErrors((prev) => ({ ...prev, title: "" }));
                      }}
                      className={`group-form-input ${formErrors.title ? "input-invalid" : ""}`}
                      aria-invalid={!!formErrors.title}
                    />
                    {formErrors.title && (
                      <span className="group-field-error">{formErrors.title}</span>
                    )}
                  </div>

                  <div className="form-grid-two-cols">
                    <div className="group-form-group">
                      <label htmlFor="group-subject-select">Subject *</label>
                      <select
                        id="group-subject-select"
                        value={newRoomData.subject}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewRoomData((prev) => ({ ...prev, subject: val }));
                          if (formErrors.subject) {
                            setFormErrors((prev) => ({ ...prev, subject: "" }));
                          }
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
                      <label htmlFor="group-semester-select">Semester (Optional)</label>
                      <select
                        id="group-semester-select"
                        value={newRoomData.semester}
                        onChange={(e) =>
                          setNewRoomData((prev) => ({ ...prev, semester: e.target.value }))
                        }
                        className="group-form-select"
                      >
                        <option value="">Not Specified</option>
                        {SEMESTER_OPTIONS.map((sem) => (
                          <option key={sem} value={sem}>
                            {sem}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="group-form-group">
                    <label htmlFor="group-topic-input">Topic *</label>
                    <input
                      id="group-topic-input"
                      type="text"
                      required
                      placeholder="e.g. BCNF & Transaction Isolation"
                      value={newRoomData.topic}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewRoomData((prev) => ({ ...prev, topic: val }));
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
                    <label htmlFor="group-description-input">Description (Optional)</label>
                    <textarea
                      id="group-description-input"
                      rows={2}
                      placeholder="Briefly describe what your group will revise together..."
                      value={newRoomData.description}
                      onChange={(e) =>
                        setNewRoomData((prev) => ({ ...prev, description: e.target.value }))
                      }
                      className="group-form-textarea"
                    />
                  </div>
                </fieldset>

                {/* GROUP 2: ROOM SETTINGS */}
                <fieldset className="form-group-box">
                  <legend className="form-group-legend">Room Settings</legend>

                  <div className="group-form-group">
                    <label>Room Privacy *</label>
                    <div
                      className="visibility-radio-row"
                      role="radiogroup"
                      aria-label="Room visibility"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={newRoomData.visibility === "public"}
                        className={`visibility-option-btn ${
                          newRoomData.visibility === "public" ? "active" : ""
                        }`}
                        onClick={() => handleVisibilitySelect("public")}
                      >
                        <Globe size={14} aria-hidden="true" />
                        <span>Public (Discoverable)</span>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={newRoomData.visibility === "private"}
                        className={`visibility-option-btn ${
                          newRoomData.visibility === "private" ? "active" : ""
                        }`}
                        onClick={() => handleVisibilitySelect("private")}
                      >
                        <Lock size={14} aria-hidden="true" />
                        <span>Private (Host Approval)</span>
                      </button>
                    </div>
                  </div>

                  <div className="form-grid-two-cols">
                    <div className="group-form-group">
                      <label htmlFor="group-capacity-input">
                        Max Participants ({MIN_ROOM_CAPACITY}–{MAX_ROOM_CAPACITY}) *
                      </label>
                      <input
                        id="group-capacity-input"
                        type="number"
                        min={MIN_ROOM_CAPACITY}
                        max={MAX_ROOM_CAPACITY}
                        step="1"
                        value={newRoomData.maxMembers}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewRoomData((prev) => ({ ...prev, maxMembers: val }));
                          if (formErrors.maxMembers) {
                            setFormErrors((prev) => ({ ...prev, maxMembers: "" }));
                          }
                        }}
                        className={`group-form-input ${
                          formErrors.maxMembers ? "input-invalid" : ""
                        }`}
                        aria-invalid={!!formErrors.maxMembers}
                      />
                      {formErrors.maxMembers && (
                        <span className="group-field-error">{formErrors.maxMembers}</span>
                      )}
                    </div>

                    <div className="group-form-group">
                      <label htmlFor="group-sched-date">Scheduled Date *</label>
                      <input
                        id="group-sched-date"
                        type="date"
                        value={newRoomData.scheduledDate}
                        min={getLocalDateInputDefault()}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewRoomData((prev) => ({ ...prev, scheduledDate: val }));
                          setFormErrors((prev) => ({
                            ...prev,
                            scheduledDate: "",
                            scheduledStartTime: ""
                          }));
                        }}
                        className={`group-form-input ${
                          formErrors.scheduledDate ? "input-invalid" : ""
                        }`}
                      />
                      {formErrors.scheduledDate && (
                        <span className="group-field-error">{formErrors.scheduledDate}</span>
                      )}
                    </div>
                  </div>

                  <div className="form-grid-two-cols">
                    <div className="group-form-group">
                      <label htmlFor="group-sched-start">Start Time *</label>
                      <input
                        id="group-sched-start"
                        type="time"
                        value={newRoomData.scheduledStartTime}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewRoomData((prev) => ({ ...prev, scheduledStartTime: val }));
                          setFormErrors((prev) => ({
                            ...prev,
                            scheduledStartTime: "",
                            scheduledEndTime: ""
                          }));
                        }}
                        className={`group-form-input ${
                          formErrors.scheduledStartTime ? "input-invalid" : ""
                        }`}
                      />
                      {formErrors.scheduledStartTime && (
                        <span className="group-field-error">{formErrors.scheduledStartTime}</span>
                      )}
                    </div>

                    <div className="group-form-group">
                      <label htmlFor="group-sched-end">End Time (Optional)</label>
                      <input
                        id="group-sched-end"
                        type="time"
                        value={newRoomData.scheduledEndTime}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewRoomData((prev) => ({ ...prev, scheduledEndTime: val }));
                          setFormErrors((prev) => ({ ...prev, scheduledEndTime: "" }));
                        }}
                        className={`group-form-input ${
                          formErrors.scheduledEndTime ? "input-invalid" : ""
                        }`}
                      />
                      {formErrors.scheduledEndTime && (
                        <span className="group-field-error">{formErrors.scheduledEndTime}</span>
                      )}
                    </div>
                  </div>
                </fieldset>

                {/* GROUP 3: ACCESS */}
                <fieldset className="form-group-box">
                  <legend className="form-group-legend">Access</legend>
                  <div className="create-access-preview">
                    <div className="access-code-line">
                      <span className="rdm-kv-label">Generated Room Code</span>
                      <strong className="rdm-code-text">{newRoomData.code}</strong>
                    </div>
                    <p className="rdm-invite-url">
                      Invite Link: {buildInviteLinkForRoom(newRoomData.code)}
                    </p>
                    {newRoomData.visibility === "private" && (
                      <p className="visibility-info-caption">
                        <Info size={12} aria-hidden="true" />
                        <span>Host must enter first and approve join requests.</span>
                      </p>
                    )}
                  </div>
                  </fieldset>
                </div>

                <div className="group-modal-actions">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="btn-modal-cancel"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-modal-submit">
                    Create Study Room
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
