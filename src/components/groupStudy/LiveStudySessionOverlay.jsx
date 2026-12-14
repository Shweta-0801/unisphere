import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crown,
  FlaskConical,
  GraduationCap,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  PhoneOff,
  PictureInPicture2,
  Play,
  RotateCcw,
  Sparkles,
  Users
} from "lucide-react";
import { useLiveStudy } from "../../context/LiveStudyContext";
import { isUserHostOfRoom, isUserMemberOfRoom } from "../../utils/groupStudyStore";
import JitsiMeetPanel from "./JitsiMeetPanel";
import LiveStudySidePanel from "./LiveStudySidePanel";
import StudyDocumentViewer from "./StudyDocumentViewer";
import "../../pages/GroupStudy/GroupStudy.css";

function formatTimer(secs) {
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function formatDuration(secs) {
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export default function LiveStudySessionOverlay() {
  const {
    user,
    identity,
    activeMeetingRoom,
    isFloating,
    isFloatingCompact,
    setIsFloatingCompact,
    isSidebarOpen,
    setIsSidebarOpen,
    activeSidebarTab,
    setActiveSidebarTab,
    toggleSidebarTab,
    currentPage,
    setCurrentPage,
    videoParticipants,
    setVideoParticipants,
    dominantSpeakerId,
    setDominantSpeakerId,
    setIsAudioMuted,
    setIsVideoMuted,
    setIsScreenSharing,
    isDemoMode,
    toggleDemoMode,
    isPipActive,
    pipNotice,
    jitsiApiRef,
    openPictureInPicture,
    meetingSeconds,
    showEndConfirmModal,
    setShowEndConfirmModal,
    chatInput,
    setChatInput,
    chatError,
    setChatError,
    copiedRoomId,
    toastMessage,
    timerMode,
    pomodoroSeconds,
    isPomodoroRunning,
    setIsPomodoroRunning,
    switchTimerMode,
    resetTimer,
    copyInviteLink,
    leaveMeeting,
    confirmEndMeetingForEveryone,
    approveParticipantEntry,
    rejectParticipantEntry,
    toggleCircleMembership,
    handleAddGoal,
    handleToggleGoal,
    handleDeleteGoal,
    handleAddSharedResource,
    handleDownloadSharedFile,
    handleSendMessage,
    minimizeMeeting,
    expandMeeting,
    personalMaterials,
    activeDocument,
    viewerPage,
    isDocExpanded,
    setIsDocExpanded,
    isFollowingHost,
    mobileLivePane,
    setMobileLivePane,
    uploadStudyMaterial,
    openStudyMaterial,
    closeStudyMaterial,
    setViewerPage,
    pinStudyMaterial,
    unpinStudyMaterial,
    toggleFollowAlongMode,
    downloadStudyMaterial
  } = useLiveStudy();

  if (!activeMeetingRoom) return null;

  const isHost = isUserHostOfRoom(activeMeetingRoom, user);
  const isJoined = isUserMemberOfRoom(activeMeetingRoom, identity.userId);
  const isFull =
    (activeMeetingRoom.activeStudents?.length || 0) >= (activeMeetingRoom.maxMembers || 6);

  // Real Jitsi attendee count is kept strictly separate from simulated Demo count
  const realDisplayCount =
    videoParticipants.length > 0
      ? videoParticipants.length
      : activeMeetingRoom.activeStudents?.length || 1;
  const pendingCount = activeMeetingRoom.pendingRequests?.length || 0;

  const handleMediaStateChange = (patch) => {
    if (typeof patch?.isAudioMuted === "boolean") setIsAudioMuted(patch.isAudioMuted);
    if (typeof patch?.isVideoMuted === "boolean") setIsVideoMuted(patch.isVideoMuted);
    if (typeof patch?.isScreenSharing === "boolean") setIsScreenSharing(patch.isScreenSharing);
  };

  return (
    <>
      <div
        className={
          isFloating
            ? `live-session-root floating-mini-meeting ${isFloatingCompact ? "is-compact" : ""}`
            : "live-session-root live-meeting-fullscreen-shell"
        }
        role={isFloating ? "region" : undefined}
        aria-label={isFloating ? "Floating Live Study Meeting" : undefined}
      >
        {!isFloating && toastMessage && (
          <div className="study-toast live-toast" role="status" aria-live="polite">
            <Sparkles size={14} className="toast-sparkle" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Slot 0: Clean Full-Screen Header OR Floating Mini Header */}
        {!isFloating ? (
          <header className="live-topbar">
            <div className="live-topbar-left">
              <div className="live-room-heading-group">
                <div className="live-room-name-row">
                  <h1 className="live-room-title">{activeMeetingRoom.title}</h1>
                  <span className="live-code-badge" title="Room Code">
                    {activeMeetingRoom.code}
                  </span>
                  {isHost && (
                    <span className="live-host-badge" title="You are the host of this room">
                      <Crown size={11} aria-hidden="true" />
                      <span>Host</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => copyInviteLink(activeMeetingRoom)}
                    className="live-copy-btn"
                    title="Copy Invitation Link"
                  >
                    {copiedRoomId === activeMeetingRoom.id ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                    <span>{copiedRoomId === activeMeetingRoom.id ? "Copied" : "Copy Invite"}</span>
                  </button>
                </div>
                <p className="live-room-sub">
                  {activeMeetingRoom.subject} · {activeMeetingRoom.topic}
                  {activeMeetingRoom.semester ? ` · ${activeMeetingRoom.semester}` : ""}
                </p>
              </div>
            </div>

            <div className="live-topbar-right">
              <div className="live-meta-pills">
                <span className="live-meta-pill" title="Meeting Duration">
                  <Clock size={13} aria-hidden="true" />
                  <span>{formatDuration(meetingSeconds)}</span>
                </span>
                <span className="live-meta-pill" title="Participants">
                  <Users size={13} aria-hidden="true" />
                  <span>
                    {realDisplayCount}/{activeMeetingRoom.maxMembers}
                  </span>
                </span>
              </div>

              <div className="live-pomo-pill" aria-label="Study focus timer">
                <button
                  type="button"
                  onClick={() => switchTimerMode(timerMode === "focus" ? "break" : "focus")}
                  className={`live-pomo-mode ${timerMode}`}
                  title="Switch between 25m Focus and 5m Break"
                >
                  {timerMode === "focus" ? "Focus" : "Break"}
                </button>
                <span className="live-pomo-digits">{formatTimer(pomodoroSeconds)}</span>
                <button
                  type="button"
                  onClick={() => setIsPomodoroRunning((r) => !r)}
                  className="live-pomo-icon-btn"
                  aria-label={isPomodoroRunning ? "Pause study timer" : "Start study timer"}
                  title={isPomodoroRunning ? "Pause timer" : "Start timer"}
                >
                  {isPomodoroRunning ? (
                    <Pause size={13} aria-hidden="true" />
                  ) : (
                    <Play size={13} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetTimer}
                  className="live-pomo-icon-btn"
                  aria-label="Reset study timer"
                  title="Reset timer"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={toggleDemoMode}
                className={`live-sidebar-toggle-btn ${isDemoMode ? "is-demo-on" : ""}`}
                aria-pressed={isDemoMode}
                title="Toggle Simulated 4-Peer Evaluation Demo Mode"
              >
                <FlaskConical size={14} aria-hidden="true" />
                <span className="live-btn-text-hide-sm">{isDemoMode ? "Exit Demo" : "Demo"}</span>
              </button>

              <button
                type="button"
                onClick={openPictureInPicture}
                className={`live-sidebar-toggle-btn ${isPipActive ? "active" : ""}`}
                aria-pressed={isPipActive}
                title="Open Picture-in-Picture Floating Window"
              >
                <PictureInPicture2 size={15} aria-hidden="true" />
                <span className="live-btn-text-hide-sm">PiP</span>
              </button>

              <button
                type="button"
                onClick={minimizeMeeting}
                className="live-sidebar-toggle-btn"
                aria-label="Minimize to floating mini meeting"
                title="Minimize into Floating Window"
              >
                <Minimize2 size={15} aria-hidden="true" />
                <span className="live-btn-text-hide-sm">Mini</span>
              </button>

              <button
                type="button"
                onClick={() => setIsSidebarOpen((open) => !open)}
                className={`live-sidebar-toggle-btn ${isSidebarOpen ? "active" : ""}`}
                aria-expanded={isSidebarOpen}
                aria-label={isSidebarOpen ? "Collapse study sidebar" : "Open study sidebar"}
                title={isSidebarOpen ? "Hide Sidebar" : "Show Sidebar"}
              >
                {isSidebarOpen ? (
                  <PanelRightClose size={16} aria-hidden="true" />
                ) : (
                  <PanelRightOpen size={16} aria-hidden="true" />
                )}
                <span className="live-btn-text-hide-sm">
                  Panel{isHost && pendingCount > 0 ? ` (${pendingCount})` : ""}
                </span>
              </button>

              {isHost && (
                <button
                  type="button"
                  onClick={() => setShowEndConfirmModal(true)}
                  className="live-end-top-btn"
                  aria-label="End Meeting for Everyone"
                >
                  <span>End Meeting</span>
                </button>
              )}

              <button
                type="button"
                onClick={leaveMeeting}
                className="live-leave-top-btn"
                aria-label="Leave Meeting"
              >
                <PhoneOff size={14} aria-hidden="true" />
                <span>Leave</span>
              </button>
            </div>
          </header>
        ) : (
          <div className="floating-mini-header">
            <div className="floating-title-group" onClick={expandMeeting} role="button" tabIndex={0}>
              <span className="floating-live-dot" aria-hidden="true" />
              <span className="floating-room-name">
                {isDemoMode ? "[DEMO] " : ""}
                {activeMeetingRoom.title}
              </span>
            </div>
            <div className="floating-head-actions">
              <span className="floating-count-pill" title="Participants">
                <Users size={11} aria-hidden="true" />
                <span>{isDemoMode ? "4 Demo" : realDisplayCount}</span>
              </span>
              <button
                type="button"
                onClick={openPictureInPicture}
                className="floating-head-icon-btn"
                aria-label="Open OS-level Picture-in-Picture window"
                title="Open Picture-in-Picture (Across Tabs/Apps)"
              >
                <PictureInPicture2 size={13} />
              </button>
              <button
                type="button"
                onClick={() => setIsFloatingCompact((c) => !c)}
                className="floating-head-icon-btn"
                aria-label={isFloatingCompact ? "Show video preview" : "Collapse video preview"}
                title={isFloatingCompact ? "Show Video Preview" : "Collapse Preview"}
              >
                {isFloatingCompact ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              <button
                type="button"
                onClick={expandMeeting}
                className="floating-head-icon-btn"
                aria-label="Restore full screen meeting"
                title="Restore Full Meeting"
              >
                <Maximize2 size={13} />
              </button>
            </div>
          </div>
        )}

        {pipNotice && !isFloating && (
          <div className="pip-compat-banner" role="status">
            <span>{pipNotice}</span>
          </div>
        )}

        {/* Mobile Meeting / Study Document Switcher (keeps Jitsi live when viewing PDFs on mobile) */}
        {!isFloating && activeDocument && (
          <div className="mobile-pane-switcher" role="tablist" aria-label="Switch meeting or document view">
            <button
              type="button"
              role="tab"
              aria-selected={mobileLivePane === "meeting"}
              className={`mobile-pane-btn ${mobileLivePane === "meeting" ? "active" : ""}`}
              onClick={() => setMobileLivePane("meeting")}
            >
              Video Meeting
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileLivePane === "document"}
              className={`mobile-pane-btn ${mobileLivePane === "document" ? "active" : ""}`}
              onClick={() => setMobileLivePane("document")}
            >
              Study Document
            </button>
          </div>
        )}

        {/* Slot 1: Main Workspace Body (JitsiMeetPanel ALWAYS stays at child index 0 so it never reloads) */}
        <main
          className={
            isFloating
              ? "floating-workspace-body"
              : `live-workspace-body ${activeDocument ? "has-document" : ""}`
          }
        >
          <div
            className={
              isFloating
                ? "floating-video-stage"
                : `live-video-stage ${activeDocument ? "has-doc-open" : ""} ${
                    activeDocument && mobileLivePane === "document" ? "mobile-pane-hidden" : ""
                  }`
            }
          >
            <JitsiMeetPanel
              room={activeMeetingRoom}
              displayName={identity.name}
              email={user?.email}
              autoJoin={true}
              isFloating={isFloating}
              isFloatingCompact={isFloating && isFloatingCompact}
              isSidebarOpen={isSidebarOpen}
              activeSidebarTab={activeSidebarTab}
              isDemoMode={isDemoMode}
              isPipActive={isPipActive}
              apiRefBridge={jitsiApiRef}
              dominantSpeakerId={dominantSpeakerId}
              onDominantSpeakerChange={setDominantSpeakerId}
              onMediaStateChange={handleMediaStateChange}
              onToggleDemoMode={toggleDemoMode}
              onToggleSidebarTab={toggleSidebarTab}
              onOpenPip={openPictureInPicture}
              onMinimize={minimizeMeeting}
              onExpand={expandMeeting}
              onLeaveMeeting={leaveMeeting}
              onConferenceParticipantsChange={setVideoParticipants}
            />
          </div>

          {!isFloating && activeDocument && (
            <div
              className={`live-doc-viewer-pane ${isDocExpanded ? "is-expanded" : ""} ${
                mobileLivePane === "meeting" ? "mobile-pane-hidden" : ""
              }`}
            >
              <StudyDocumentViewer
                material={activeDocument}
                currentPage={viewerPage}
                isExpanded={isDocExpanded}
                isHost={isHost}
                isPinned={activeMeetingRoom.pinnedMaterialId === activeDocument.id}
                roomFollowAlongActive={activeMeetingRoom.followAlongActive}
                isFollowingHost={isFollowingHost}
                onPageChange={setViewerPage}
                onToggleExpand={() => setIsDocExpanded((x) => !x)}
                onClose={closeStudyMaterial}
                onPin={(matId) => pinStudyMaterial(activeMeetingRoom.id, matId)}
                onUnpin={() => unpinStudyMaterial(activeMeetingRoom.id)}
                onToggleFollowAlong={() => toggleFollowAlongMode(activeMeetingRoom.id)}
                onDownload={downloadStudyMaterial}
              />
            </div>
          )}

          {!isFloating && (
            <div className={`live-right-drawer ${isSidebarOpen ? "is-open" : "is-collapsed"}`}>
              <LiveStudySidePanel
                room={activeMeetingRoom}
                identity={identity}
                videoParticipants={videoParticipants}
                isJoined={isJoined}
                isFull={isFull}
                isHost={isHost}
                isDemoMode={isDemoMode}
                personalMaterials={personalMaterials}
                activeDocument={activeDocument}
                isFollowingHost={isFollowingHost}
                activeTab={activeSidebarTab}
                onTabChange={setActiveSidebarTab}
                onClose={() => setIsSidebarOpen(false)}
                currentPage={currentPage}
                onPageChange={setCurrentPage}
                onToggleJoin={toggleCircleMembership}
                onApproveRequest={approveParticipantEntry}
                onRejectRequest={rejectParticipantEntry}
                onRequestEndMeeting={() => setShowEndConfirmModal(true)}
                onUploadMaterial={uploadStudyMaterial}
                onOpenMaterial={openStudyMaterial}
                onDownloadMaterial={downloadStudyMaterial}
                onPinMaterial={pinStudyMaterial}
                onUnpinMaterial={unpinStudyMaterial}
                onToggleFollowAlong={toggleFollowAlongMode}
                onAddGoal={handleAddGoal}
                onToggleGoal={handleToggleGoal}
                onDeleteGoal={handleDeleteGoal}
                onAddSharedResource={handleAddSharedResource}
                onDownloadSharedFile={handleDownloadSharedFile}
                chatInput={chatInput}
                chatError={chatError}
                onChatInputChange={(val) => {
                  setChatInput(val);
                  if (chatError) setChatError("");
                }}
                onSendMessage={handleSendMessage}
              />
            </div>
          )}
        </main>
      </div>

      {/* HOST END MEETING CONFIRMATION DIALOG */}
      {showEndConfirmModal && (
        <div
          className="group-modal-overlay"
          style={{ zIndex: 2000 }}
          onClick={() => setShowEndConfirmModal(false)}
          role="presentation"
        >
          <div
            className="group-modal-box end-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="end-meeting-confirm-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="end-confirm-head">
              <AlertTriangle size={22} className="end-warn-icon" aria-hidden="true" />
              <div>
                <h3 id="end-meeting-confirm-title">End Study Session</h3>
                <p>Are you sure you want to end this study session for everyone?</p>
              </div>
            </div>

            <p className="end-confirm-note">
              This will mark <strong>{activeMeetingRoom.title}</strong> as <strong>Ended</strong>{" "}
              and block new participants from entering. Note: On public <code>meet.jit.si</code>{" "}
              without a backend moderator JWT server, ending the session updates UniSphere room state
              locally and closes your meeting view rather than forcefully disconnecting external
              browser tabs already inside Jitsi.
            </p>

            <div className="group-modal-actions">
              <button
                type="button"
                onClick={() => setShowEndConfirmModal(false)}
                className="btn-modal-cancel"
              >
                Keep Meeting Open
              </button>
              <button
                type="button"
                onClick={confirmEndMeetingForEveryone}
                className="btn-end-meeting-confirm"
              >
                End Study Session
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
