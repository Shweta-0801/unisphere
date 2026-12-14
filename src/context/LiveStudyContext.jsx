import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { studyRoomsData, DEMO_STUDY_MATERIALS } from "../data/groupStudyData";
import { DEMO_PARTICIPANTS } from "../components/groupStudy/DemoMeetingGrid";
import {
  GROUP_STUDY_STORAGE_KEY,
  addGoalToRoom,
  addMessageToRoom,
  approveJoinRequest,
  buildInviteLinkForRoom,
  cancelRoomSession,
  classifyMaterialType,
  computeRoomScheduleStatus,
  createStudyRoomObject,
  deleteGoalInRoom,
  endRoomSession,
  evaluateRoomAccess,
  extractMaterialPagesForViewer,
  getStudyUserIdentity,
  isUserHostOfRoom,
  joinCircleMembership,
  joinStudyRoom,
  leaveStudyRoom,
  loadPersonalMaterials,
  loadStoredStudyRooms,
  normalizeStudyRoom,
  pinMaterialInRoom,
  rejectJoinRequest,
  requestPrivateJoin,
  savePersonalMaterials,
  saveStoredStudyRooms,
  setFollowAlongInRoom,
  syncHostPresentationInRoom,
  toggleGoalInRoom,
  unpinMaterialInRoom
} from "../utils/groupStudyStore";
import {
  buildFacultyResourceBlob,
  formatFileSize,
  getNoteFileBlob,
  saveNoteFileBlob,
  triggerBlobDownload
} from "../utils/notesFileStore";

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

const LiveStudyContext = createContext(null);

export function LiveStudyProvider({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const identity = getStudyUserIdentity(user);

  const [rooms, setRooms] = useState(() => loadStoredStudyRooms(studyRoomsData));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeMeetingRoomId, setActiveMeetingRoomId] = useState(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isFloatingCompact, setIsFloatingCompact] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window === "undefined" ? true : window.innerWidth >= 1024
  );
  const [activeSidebarTab, setActiveSidebarTab] = useState("participants");
  const [currentPage, setCurrentPage] = useState(1);
  const [videoParticipants, setVideoParticipants] = useState([]);
  const [dominantSpeakerId, setDominantSpeakerId] = useState(null);
  const [isAudioMuted, setIsAudioMuted] = useState(true);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [meetingSeconds, setMeetingSeconds] = useState(0);

  // Separate Demo Mode & Document Picture-in-Picture states
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isPipActive, setIsPipActive] = useState(false);
  const [pipNotice, setPipNotice] = useState("");
  const jitsiApiRef = useRef(null);
  const pipWindowRef = useRef(null);
  const pipCanvasRafRef = useRef(null);
  const pipDemoVideoRef = useRef(null);

  // Collaborative Study Materials + Side-by-Side Document Viewer States
  const [personalMaterials, setPersonalMaterials] = useState(() => loadPersonalMaterials(user));
  const [activeDocumentId, setActiveDocumentId] = useState(null);
  const [viewerPage, setViewerPage] = useState(1);
  const [isDocExpanded, setIsDocExpanded] = useState(false);
  const [isFollowingHost, setIsFollowingHost] = useState(true);
  const [mobileLivePane, setMobileLivePane] = useState("meeting"); // "meeting" | "document"

  // Access waiting dialog / End meeting dialog state
  const [waitingRoomId, setWaitingRoomId] = useState(null);
  const [showEndConfirmModal, setShowEndConfirmModal] = useState(false);

  // Room Chat & Notifications
  const [chatInput, setChatInput] = useState("");
  const [chatError, setChatError] = useState("");
  const [copiedRoomId, setCopiedRoomId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Persistent Pomodoro Timer (survives navigation between UniSphere routes)
  const [timerMode, setTimerMode] = useState("focus");
  const [pomodoroSeconds, setPomodoroSeconds] = useState(FOCUS_SECONDS);
  const [isPomodoroRunning, setIsPomodoroRunning] = useState(false);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 3800);
  };

  // Persist rooms & per-user personal materials cleanly
  useEffect(() => {
    saveStoredStudyRooms(rooms);
  }, [rooms]);

  useEffect(() => {
    savePersonalMaterials(user, personalMaterials);
  }, [user, personalMaterials]);

  // Same-browser tab sync via localStorage storage events
  useEffect(() => {
    const handleStorageSync = (evt) => {
      if (evt.key === GROUP_STUDY_STORAGE_KEY && evt.newValue) {
        try {
          const parsed = JSON.parse(evt.newValue);
          if (Array.isArray(parsed)) {
            setRooms(parsed.map(normalizeStudyRoom));
          }
        } catch {
          // Ignore malformed storage updates
        }
      }
    };
    window.addEventListener("storage", handleStorageSync);
    return () => window.removeEventListener("storage", handleStorageSync);
  }, []);

  // Live 1-second clock for schedule transitions, countdowns, and active meeting duration
  useEffect(() => {
    const interval = setInterval(() => {
      const nextNow = Date.now();
      setNowMs(nextNow);
      if (activeMeetingRoomId) {
        setMeetingSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [activeMeetingRoomId]);

  // Pomodoro tick
  useEffect(() => {
    if (!isPomodoroRunning) return undefined;
    const interval = setInterval(() => {
      setPomodoroSeconds((prev) => {
        if (prev <= 1) {
          setIsPomodoroRunning(false);
          if (timerMode === "focus") {
            triggerToast("⏰ 25-minute study session complete! Switch to 5-minute break.");
          } else {
            triggerToast("🔔 5-minute break finished! Ready for next focus sprint.");
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPomodoroRunning, timerMode]);

  const activeMeetingRoom = useMemo(
    () => rooms.find((r) => r.id === activeMeetingRoomId) || null,
    [rooms, activeMeetingRoomId]
  );

  // If user logs out OR host ends active session externally/via end-meeting, close conference cleanly
  useEffect(() => {
    if (!user && activeMeetingRoomId) {
      setActiveMeetingRoomId(null);
      setIsMinimized(false);
      setShowEndConfirmModal(false);
    }
  }, [user, activeMeetingRoomId]);

  useEffect(() => {
    if (!activeMeetingRoom) return;
    const schedule = computeRoomScheduleStatus(activeMeetingRoom, nowMs);
    if (schedule.isEnded) {
      closePictureInPicture();
      if (jitsiApiRef.current) {
        try {
          jitsiApiRef.current.executeCommand("hangup");
          jitsiApiRef.current.dispose();
        } catch {
          // Ignore
        }
        jitsiApiRef.current = null;
      }
      setActiveMeetingRoomId(null);
      setIsMinimized(false);
      setShowEndConfirmModal(false);
      setWaitingRoomId(null);
      triggerToast(`Session "${activeMeetingRoom.title}" has ended and moved to Meeting History.`);
    }
  }, [activeMeetingRoom, nowMs]);

  const isOnGroupStudyRoute = location.pathname === "/group-study";
  const isFloating =
    Boolean(activeMeetingRoom && user) && (isMinimized || !isOnGroupStudyRoute);

  const switchTimerMode = (nextMode) => {
    setIsPomodoroRunning(false);
    setTimerMode(nextMode);
    setPomodoroSeconds(nextMode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS);
  };

  const resetTimer = () => {
    setIsPomodoroRunning(false);
    setPomodoroSeconds(timerMode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS);
  };

  const copyInviteLink = async (room) => {
    const inviteUrl = buildInviteLinkForRoom(room.code);
    try {
      await navigator.clipboard?.writeText?.(inviteUrl);
    } catch {
      // Clipboard may be restricted in headless mode
    }
    setCopiedRoomId(room.id);
    setTimeout(() => {
      setCopiedRoomId((prev) => (prev === room.id ? null : prev));
    }, 2200);
    triggerToast(`🔗 Copied invite link for "${room.title}" (Code: ${room.code})`);
  };

  // Attempt to enter a live conference — strictly enforces schedule + host presence + approvals
  const attemptEnterRoom = (roomOrId) => {
    const targetRoom =
      typeof roomOrId === "string"
        ? rooms.find((r) => r.id === roomOrId)
        : rooms.find((r) => r.id === roomOrId?.id) || roomOrId;
    if (!targetRoom) return { entered: false };

    const access = evaluateRoomAccess(targetRoom, user, nowMs);
    if (!access.allowed) {
      setWaitingRoomId(targetRoom.id);
      triggerToast(`⏳ ${access.message}`);
      return { entered: false, access };
    }

    const joinRes = joinStudyRoom(targetRoom, user, nowMs);
    if (!joinRes.ok) {
      setWaitingRoomId(targetRoom.id);
      triggerToast(`⚠️ ${joinRes.reason}`);
      return { entered: false };
    }

    setRooms((prev) => prev.map((r) => (r.id === targetRoom.id ? joinRes.room : r)));
    setActiveMeetingRoomId(targetRoom.id);
    setWaitingRoomId(null);
    setCurrentPage(targetRoom.defaultPage || 1);
    setChatError("");
    setVideoParticipants([]);
    setMeetingSeconds(0);
    setIsMinimized(false);
    setIsFloatingCompact(false);

    if (location.pathname !== "/group-study") {
      navigate("/group-study");
    }
    return { entered: true };
  };

  const createNewRoom = (inputData) => {
    const created = createStudyRoomObject(inputData, user);
    const schedule = computeRoomScheduleStatus(created, Date.now());
    const prepared = schedule.isLive
      ? { ...created, hostPresent: true }
      : created;

    setRooms((prev) => [prepared, ...prev]);

    if (schedule.isLive) {
      setActiveMeetingRoomId(prepared.id);
      setCurrentPage(1);
      setMeetingSeconds(0);
      setIsMinimized(false);
      setIsFloatingCompact(false);
      triggerToast(
        `🎉 Live room "${prepared.title}" started! Code: ${prepared.code}`
      );
    } else {
      triggerToast(
        `📅 Scheduled "${prepared.title}" (${schedule.scheduledSummary}) · Code: ${prepared.code}`
      );
    }
    return prepared;
  };

  const closePictureInPicture = () => {
    if (pipCanvasRafRef.current) {
      cancelAnimationFrame(pipCanvasRafRef.current);
      pipCanvasRafRef.current = null;
    }
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      try {
        pipWindowRef.current.close();
      } catch {
        // Ignore
      }
    }
    pipWindowRef.current = null;
    if (typeof document !== "undefined" && document.pictureInPictureElement) {
      document.exitPictureInPicture?.().catch(() => {});
    }
    setIsPipActive(false);
  };

  const leaveMeeting = () => {
    closePictureInPicture();
    if (!activeMeetingRoom) return;
    const roomTitle = activeMeetingRoom.title;
    const roomId = activeMeetingRoom.id;
    const leaveRes = leaveStudyRoom(activeMeetingRoom, user);

    if (jitsiApiRef.current) {
      try {
        jitsiApiRef.current.executeCommand("hangup");
        jitsiApiRef.current.dispose();
      } catch {
        // Ignore
      }
      jitsiApiRef.current = null;
    }

    setActiveMeetingRoomId(null);
    setIsMinimized(false);
    setIsFloatingCompact(false);
    setIsDemoMode(false);
    setActiveDocumentId(null);
    setViewerPage(1);
    setIsDocExpanded(false);
    setMobileLivePane("meeting");
    setShowEndConfirmModal(false);
    setMeetingSeconds(0);
    setVideoParticipants([]);
    setDominantSpeakerId(null);

    if (leaveRes.ok) {
      setRooms((prev) => prev.map((r) => (r.id === roomId ? leaveRes.room : r)));
    }
    triggerToast(`Left meeting "${roomTitle}".`);
  };

  const confirmEndMeetingForEveryone = () => {
    closePictureInPicture();
    if (!activeMeetingRoom) return;
    const endRes = endRoomSession(activeMeetingRoom, user);
    if (!endRes.ok) {
      setShowEndConfirmModal(false);
      triggerToast(`⚠️ ${endRes.reason}`);
      return;
    }

    if (jitsiApiRef.current) {
      try {
        jitsiApiRef.current.executeCommand("hangup");
        jitsiApiRef.current.dispose();
      } catch {
        // Ignore
      }
      jitsiApiRef.current = null;
    }

    const endedTitle = activeMeetingRoom.title;
    const roomId = activeMeetingRoom.id;
    setRooms((prev) => prev.map((r) => (r.id === roomId ? endRes.room : r)));
    setActiveMeetingRoomId(null);
    setIsMinimized(false);
    setIsFloatingCompact(false);
    setIsDemoMode(false);
    setActiveDocumentId(null);
    setViewerPage(1);
    setIsDocExpanded(false);
    setMobileLivePane("meeting");
    setShowEndConfirmModal(false);
    setMeetingSeconds(0);
    setVideoParticipants([]);
    setDominantSpeakerId(null);
    triggerToast(`🛑 Host ended "${endedTitle}" for UniSphere participants.`);
  };

  const cancelStudyRoom = (roomId) => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return;
    const res = cancelRoomSession(target, user);
    if (!res.ok) {
      triggerToast(`⚠️ ${res.reason}`);
      return;
    }

    if (activeMeetingRoomId === roomId) {
      closePictureInPicture();
      if (jitsiApiRef.current) {
        try {
          jitsiApiRef.current.executeCommand("hangup");
          jitsiApiRef.current.dispose();
        } catch {
          // Ignore
        }
        jitsiApiRef.current = null;
      }
      setActiveMeetingRoomId(null);
      setIsMinimized(false);
    }
    if (waitingRoomId === roomId) {
      setWaitingRoomId(null);
    }

    setRooms((prev) => prev.map((r) => (r.id === roomId ? res.room : r)));
    triggerToast(`Cancelled "${target.title}" and moved it to Meeting History.`);
  };

  const submitJoinRequest = (roomId) => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return;
    const res = requestPrivateJoin(target, user, nowMs);
    if (!res.ok) {
      triggerToast(`⚠️ ${res.reason}`);
      return;
    }
    setRooms((prev) => prev.map((r) => (r.id === roomId ? res.room : r)));
    triggerToast(`📩 Entry request sent to host ${target.host}. Waiting for approval.`);
  };

  const approveParticipantEntry = (roomId, targetUserId) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? approveJoinRequest(r, targetUserId) : r))
    );
    triggerToast("✅ Participant approved to enter the meeting.");
  };

  const rejectParticipantEntry = (roomId, targetUserId) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? rejectJoinRequest(r, targetUserId) : r))
    );
    triggerToast("Participant entry request declined.");
  };

  const toggleCircleMembership = (roomId) => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return;
    const joined = target.activeStudents?.some((s) => s.userId === identity.userId);
    const isHost = isUserHostOfRoom(target, user);

    if (joined) {
      if (isHost) {
        triggerToast(`You are hosting "${target.title}".`);
        return;
      }
      const res = leaveStudyRoom(target, user);
      if (!res.ok) {
        triggerToast(`⚠️ ${res.reason}`);
        return;
      }
      setRooms((prev) => prev.map((r) => (r.id === roomId ? res.room : r)));
      triggerToast(`Left "${target.title}".`);
      return;
    }

    const res = joinCircleMembership(target, user, nowMs);
    if (!res.ok) {
      if (
        target.visibility === "private" &&
        (res.reasonCode === "NEEDS_APPROVAL" ||
          res.reasonCode === "PENDING" ||
          res.reasonCode === "WAITING_FOR_HOST" ||
          res.reasonCode === "REJECTED")
      ) {
        setWaitingRoomId(target.id);
      }
      triggerToast(`⚠️ ${res.reason}`);
      return;
    }
    setRooms((prev) => prev.map((r) => (r.id === roomId ? res.room : r)));
    triggerToast(`👥 Joined "${target.title}"!`);
  };

  const sendCircleMessage = (roomId, rawText) => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return { ok: false, error: "Study circle not found." };
    const result = addMessageToRoom(target, rawText, user);
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    setRooms((prev) => prev.map((r) => (r.id === roomId ? result.room : r)));
    return { ok: true };
  };

  const handleAddGoal = (roomId, goalText) => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return { ok: false, error: "Room not found." };
    const result = addGoalToRoom(target, goalText, user);
    if (!result.ok) return result;
    setRooms((prev) => prev.map((r) => (r.id === roomId ? result.room : r)));
    return { ok: true };
  };

  const handleToggleGoal = (roomId, goalId) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? toggleGoalInRoom(r, goalId) : r))
    );
  };

  const handleDeleteGoal = (roomId, goalId) => {
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? deleteGoalInRoom(r, goalId) : r))
    );
  };

  const handleAddSharedResource = async (roomId, payload) => {
    const resourceId = `res-${Date.now()}`;
    let newResource = {
      id: resourceId,
      type: payload.type,
      title: payload.title,
      sharedBy: identity.name,
      sharedAt: new Date().toISOString()
    };
    if (payload.type === "link") {
      newResource.url = payload.url;
    } else if (payload.type === "note") {
      newResource.content = payload.content;
    } else if (payload.type === "file" && payload.file) {
      const fileKey = `gs-${resourceId}`;
      await saveNoteFileBlob(fileKey, payload.file);
      newResource = {
        ...newResource,
        fileKey,
        fileName: payload.file.name,
        fileSizeLabel: `${Math.max(1, Math.round(payload.file.size / 1024))} KB`,
        isLocalOnly: true
      };
    }

    setRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? { ...r, sharedResources: [newResource, ...(r.sharedResources || [])] }
          : r
      )
    );
    triggerToast(`📚 Resource "${payload.title}" shared in study room!`);
  };

  const handleDownloadSharedFile = async (resourceItem) => {
    try {
      const stored = await getNoteFileBlob(resourceItem.fileKey);
      if (!stored || !stored.blob) {
        triggerToast("⚠️ Local file binary not found in this browser's IndexedDB.");
        return;
      }
      triggerBlobDownload(
        stored.blob,
        stored.fileName || resourceItem.fileName || "study-resource.pdf"
      );
      triggerToast(`📥 Downloaded "${resourceItem.fileName || resourceItem.title}".`);
    } catch (err) {
      triggerToast(`⚠️ Could not download file: ${err?.message || "Unknown error"}`);
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!activeMeetingRoom) return;
    const result = addMessageToRoom(activeMeetingRoom, chatInput, user);
    if (!result.ok) {
      setChatError(result.error);
      return;
    }
    setRooms((prev) =>
      prev.map((r) => (r.id === activeMeetingRoom.id ? result.room : r))
    );
    setChatInput("");
    setChatError("");
  };

  const toggleSidebarTab = (tabName) => {
    if (isSidebarOpen && activeSidebarTab === tabName) {
      setIsSidebarOpen(false);
    } else {
      setActiveSidebarTab(tabName);
      setIsSidebarOpen(true);
    }
  };

  const minimizeMeeting = () => {
    setIsMinimized(true);
    setIsFloatingCompact(false);
  };

  const expandMeeting = () => {
    closePictureInPicture();
    setIsMinimized(false);
    setIsFloatingCompact(false);
    if (location.pathname !== "/group-study") {
      navigate("/group-study");
    }
    if (typeof window !== "undefined") {
      try {
        window.focus();
      } catch {
        // Ignore
      }
    }
  };

  const executeJitsiControl = (command, ...args) => {
    if (isDemoMode) {
      if (command === "toggleAudio") setIsAudioMuted((m) => !m);
      else if (command === "toggleVideo") setIsVideoMuted((v) => !v);
      else if (command === "toggleShareScreen") setIsScreenSharing((s) => !s);
      return;
    }
    try {
      jitsiApiRef.current?.executeCommand?.(command, ...args);
    } catch {
      // Ignore disconnected state
    }
  };

  // Update Document PiP DOM whenever mute/participant state changes
  const renderDocumentPipContents = (pipWin) => {
    if (!pipWin || pipWin.closed || !activeMeetingRoom) return;
    const doc = pipWin.document;
    const micBtn = doc.getElementById("pip-mic-btn");
    const camBtn = doc.getElementById("pip-cam-btn");
    const subEl = doc.getElementById("pip-attendees-line");
    if (micBtn) {
      micBtn.textContent = isAudioMuted ? "Unmute Mic" : "Mute Mic";
      micBtn.className = `pip-btn ${isAudioMuted ? "muted" : "active"}`;
    }
    if (camBtn) {
      camBtn.textContent = isVideoMuted ? "Cam On" : "Cam Off";
      camBtn.className = `pip-btn ${isVideoMuted ? "muted" : "active"}`;
    }
    if (subEl) {
      if (isDemoMode) {
        subEl.textContent = `DEMO · ${DEMO_PARTICIPANTS.length} Simulated Participants (Aditi Host, Shweta, Gungun, Aanvi)`;
      } else {
        const realCount = videoParticipants.length;
        const speaker = videoParticipants.find((p) => p.participantId === dominantSpeakerId);
        subEl.textContent =
          realCount > 0
            ? `Real Jitsi Connected: ${realCount} attendee(s)${
                speaker ? ` · Speaking: ${speaker.displayName || "Student"}` : ""
              }`
            : `Live Jitsi Audio/Video active in main UniSphere tab`;
      }
    }
  };

  useEffect(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      renderDocumentPipContents(pipWindowRef.current);
    }
  });

  // Explicit user-gesture Picture-in-Picture launcher
  const openPictureInPicture = async () => {
    if (!activeMeetingRoom) return;

    // 1. Try Document Picture-in-Picture API (Chrome/Edge 116+)
    if (typeof window !== "undefined" && "documentPictureInPicture" in window) {
      try {
        if (pipWindowRef.current && !pipWindowRef.current.closed) {
          pipWindowRef.current.focus();
          return;
        }

        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: 390,
          height: isDemoMode ? 330 : 270
        });
        pipWindowRef.current = pipWin;
        setIsPipActive(true);
        setPipNotice("");

        const doc = pipWin.document;
        doc.head.innerHTML = `
          <title>${activeMeetingRoom.title} — UniSphere Live</title>
          <style>
            * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
            body { margin: 0; background: #161312; color: #FAF9F6; display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
            .pip-head { padding: 9px 12px; background: #211D1A; border-bottom: 1px solid #38302B; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
            .pip-title { font-size: 13px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .pip-tag { font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: #6B1E2D; color: #fff; flex-shrink: 0; }
            .pip-body { flex: 1; min-height: 0; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; justify-content: center; }
            .pip-video { width: 100%; height: 165px; border-radius: 10px; background: #0E0D0C; object-fit: cover; display: block; border: 1px solid #352E2A; }
            .pip-status { font-size: 12px; font-weight: 700; color: #EAE3DC; }
            .pip-note { font-size: 11px; color: #B7ACA2; line-height: 1.4; background: #241F1C; padding: 8px 10px; border-radius: 8px; border: 1px solid #38302B; }
            .pip-dock { padding: 9px 10px; background: #211D1A; border-top: 1px solid #38302B; display: flex; gap: 6px; justify-content: space-between; }
            .pip-btn { flex: 1; padding: 7px 8px; border-radius: 999px; border: 1px solid #443B35; background: #2E2824; color: #FAF9F6; font-size: 11px; font-weight: 700; cursor: pointer; }
            .pip-btn.muted { background: #451A1A; border-color: #991B1B; }
            .pip-btn.restore { background: #6B1E2D; border-color: #6B1E2D; }
            .pip-btn.leave { background: #B91C1C; border-color: #DC2626; }
          </style>
        `;

        doc.body.innerHTML = `
          <div class="pip-head">
            <span class="pip-title" id="pip-room-title"></span>
            <span class="pip-tag" id="pip-mode-tag"></span>
          </div>
          <div class="pip-body" id="pip-body-stage">
            <div class="pip-status" id="pip-attendees-line"></div>
          </div>
          <div class="pip-dock">
            <button type="button" class="pip-btn" id="pip-mic-btn">Mic</button>
            <button type="button" class="pip-btn" id="pip-cam-btn">Cam</button>
            <button type="button" class="pip-btn restore" id="pip-restore-btn">Restore</button>
            <button type="button" class="pip-btn leave" id="pip-leave-btn">Leave</button>
          </div>
        `;

        doc.getElementById("pip-room-title").textContent = activeMeetingRoom.title;
        doc.getElementById("pip-mode-tag").textContent = isDemoMode ? "DEMO" : "LIVE JITSI";

        const stageEl = doc.getElementById("pip-body-stage");
        if (isDemoMode) {
          // Animated live HTML5 <video> stream via offscreen canvas for Demo evaluation
          const canvas = doc.createElement("canvas");
          canvas.width = 360;
          canvas.height = 170;
          const ctx = canvas.getContext("2d");
          const videoEl = doc.createElement("video");
          videoEl.className = "pip-video";
          videoEl.muted = true;
          videoEl.autoplay = true;
          videoEl.playsInline = true;
          stageEl.prepend(videoEl);

          if (typeof canvas.captureStream === "function") {
            videoEl.srcObject = canvas.captureStream(8);
          }

          let frameCount = 0;
          const drawDemoFrame = () => {
            if (!pipWindowRef.current || pipWindowRef.current.closed) return;
            frameCount += 1;
            ctx.fillStyle = "#161312";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            DEMO_PARTICIPANTS.forEach((p, idx) => {
              const col = idx % 2;
              const row = Math.floor(idx / 2);
              const x = 6 + col * 176;
              const y = 6 + row * 80;
              const w = 170;
              const h = 74;
              ctx.fillStyle = p.camOn ? "#26211F" : "#1D1918";
              ctx.fillRect(x, y, w, h);
              ctx.strokeStyle =
                idx === 0 && (Math.floor(frameCount / 25) % 2 === 0) ? "#10B981" : "#3A322D";
              ctx.lineWidth = 2;
              ctx.strokeRect(x, y, w, h);

              ctx.fillStyle = p.accent;
              ctx.beginPath();
              ctx.arc(x + 28, y + 34, 16, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#FFFFFF";
              ctx.font = "bold 11px sans-serif";
              ctx.textAlign = "center";
              ctx.fillText(p.initials, x + 28, y + 38);

              ctx.textAlign = "left";
              ctx.font = "bold 11px sans-serif";
              ctx.fillText(p.name.split(" ")[0], x + 52, y + 31);
              ctx.fillStyle = "#B7ACA2";
              ctx.font = "10px sans-serif";
              ctx.fillText(`DEMO · ${p.camOn ? "Cam On" : "Cam Off"}`, x + 52, y + 46);
            });

            pipCanvasRafRef.current = pipWin.requestAnimationFrame(drawDemoFrame);
          };
          drawDemoFrame();
        } else {
          const noteEl = doc.createElement("div");
          noteEl.className = "pip-note";
          noteEl.textContent =
            "Cross-origin Jitsi iframes cannot be reparented across browser windows without reloading the WebRTC call. Audio & remote video stay live in your UniSphere tab while these controls work across tabs & apps.";
          stageEl.appendChild(noteEl);
        }

        renderDocumentPipContents(pipWin);

        doc.getElementById("pip-mic-btn").onclick = () => executeJitsiControl("toggleAudio");
        doc.getElementById("pip-cam-btn").onclick = () => executeJitsiControl("toggleVideo");
        doc.getElementById("pip-restore-btn").onclick = () => expandMeeting();
        doc.getElementById("pip-leave-btn").onclick = () => leaveMeeting();

        pipWin.addEventListener("pagehide", () => {
          if (pipCanvasRafRef.current) {
            cancelAnimationFrame(pipCanvasRafRef.current);
            pipCanvasRafRef.current = null;
          }
          pipWindowRef.current = null;
          setIsPipActive(false);
        });

        triggerToast("🪟 Floating Picture-in-Picture window opened (original meeting stays live).");
        return;
      } catch (err) {
        setPipNotice(err?.message || "Document Picture-in-Picture was blocked or dismissed.");
      }
    }

    // 2. Fallback: Try standard HTMLVideoElement Picture-in-Picture in Demo Mode or minimize inside UniSphere
    if (isDemoMode && pipDemoVideoRef.current?.requestPictureInPicture) {
      try {
        await pipDemoVideoRef.current.requestPictureInPicture();
        setIsPipActive(true);
        return;
      } catch {
        // Fallback below
      }
    }

    setPipNotice(
      "Your browser blocked or does not support Document Picture-in-Picture. Using in-app Floating Mini Meeting across UniSphere pages (and use Jitsi's built-in PiP button inside the frame for cross-tab video)."
    );
    minimizeMeeting();
    triggerToast("ℹ️ Opened in-app Floating Mini Window (Document PiP unavailable in this browser).");
  };

  // ============================================================================
  // COLLABORATIVE STUDY MATERIALS, SIDE-BY-SIDE VIEWER, PINNING & FOLLOW ALONG
  // ============================================================================

  const allCatalogMaterials = useMemo(() => {
    const groupList = activeMeetingRoom?.groupMaterials || [];
    const syllabusAsDoc = activeMeetingRoom
      ? [
          {
            id: `syllabus-${activeMeetingRoom.id}`,
            title: activeMeetingRoom.documentTitle || `${activeMeetingRoom.subject} Outline`,
            fileName: activeMeetingRoom.documentTitle || "Session Outline.pdf",
            fileType: "PDF",
            subject: activeMeetingRoom.subject,
            topic: activeMeetingRoom.topic,
            unit: activeMeetingRoom.semester || "Session Outline",
            uploadedBy: activeMeetingRoom.host,
            uploadDate: activeMeetingRoom.scheduledStart || new Date().toISOString(),
            isSampleSyllabus: true,
            totalPages: activeMeetingRoom.documentSections?.length || 1,
            pages: activeMeetingRoom.documentSections || [
              {
                page: 1,
                title: activeMeetingRoom.topic,
                text: activeMeetingRoom.description || "Collaborative study outline.",
                insight: "Sample study outline for session guidance."
              }
            ]
          }
        ]
      : [];

    return [
      ...groupList,
      ...personalMaterials,
      ...syllabusAsDoc,
      ...(isDemoMode ? DEMO_STUDY_MATERIALS : [])
    ];
  }, [activeMeetingRoom, personalMaterials, isDemoMode]);

  const isCallerHost = activeMeetingRoom ? isUserHostOfRoom(activeMeetingRoom, user) : false;
  const hostSyncedDocId =
    activeMeetingRoom?.followAlongActive &&
    !isCallerHost &&
    isFollowingHost &&
    activeMeetingRoom?.hostPresentationState?.materialId
      ? activeMeetingRoom.hostPresentationState.materialId
      : null;

  const effectiveDocId = hostSyncedDocId || activeDocumentId;
  const effectiveViewerPage =
    hostSyncedDocId && activeMeetingRoom?.hostPresentationState?.page
      ? activeMeetingRoom.hostPresentationState.page
      : viewerPage;

  const activeDocument = useMemo(() => {
    if (!effectiveDocId) return null;
    return allCatalogMaterials.find((m) => m.id === effectiveDocId) || null;
  }, [effectiveDocId, allCatalogMaterials]);

  const uploadStudyMaterial = async (roomId, payload, onProgress) => {
    const matId = `mat-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const isLink = payload.sourceType === "link";
    const file = payload.file || null;
    const identityName = identity.name;

    onProgress?.(20);
    let fileKey = null;
    if (!isLink && file) {
      fileKey = `gs-mat-${matId}`;
      await saveNoteFileBlob(fileKey, file);
    }
    onProgress?.(65);

    const extractedPages = await extractMaterialPagesForViewer(file, {
      title: payload.title.trim(),
      subject: payload.subject.trim(),
      topic: payload.topic.trim(),
      unit: (payload.unit || "").trim(),
      description: (payload.description || "").trim(),
      url: (payload.url || "").trim(),
      uploadedBy: identityName
    });

    const newMaterial = {
      id: matId,
      title: payload.title.trim(),
      subject: payload.subject.trim(),
      topic: payload.topic.trim(),
      unit: (payload.unit || "").trim(),
      description: (payload.description || "").trim(),
      sourceType: payload.sourceType,
      url: isLink ? payload.url.trim() : null,
      fileKey,
      fileName: isLink ? payload.title.trim() : file?.name || "study-material.pdf",
      fileType: classifyMaterialType(file?.name, file?.type, isLink),
      mimeType: isLink ? "text/url" : file?.type || "application/octet-stream",
      fileSize: file?.size || null,
      fileSizeLabel: file ? formatFileSize(file.size) : "External URL",
      uploadedBy: identityName,
      uploaderId: identity.userId,
      uploadDate: new Date().toISOString(),
      sharedWithGroup: Boolean(payload.shareWithGroup),
      totalPages: extractedPages.length || 1,
      pages: extractedPages
    };

    // Always record in caller's personal My Uploads list
    setPersonalMaterials((prev) => [newMaterial, ...prev]);

    // Explicitly add to shared Group Materials ONLY when user checked Share with Group
    if (payload.shareWithGroup && roomId) {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === roomId
            ? { ...r, groupMaterials: [newMaterial, ...(r.groupMaterials || [])] }
            : r
        )
      );
    }

    onProgress?.(100);
    triggerToast(
      payload.shareWithGroup
        ? `📚 "${newMaterial.title}" uploaded and shared with Group Materials!`
        : `📁 "${newMaterial.title}" saved privately to My Uploads.`
    );
    return newMaterial;
  };

  const openStudyMaterial = (material, startPage = 1) => {
    if (!material) return;
    if (!isCallerHost && activeMeetingRoom?.followAlongActive && isFollowingHost) {
      setIsFollowingHost(false);
    }
    setActiveDocumentId(material.id);
    setViewerPage(startPage);
    setIsDocExpanded(false);
    setIsSidebarOpen(false);
    setMobileLivePane("document");

    if (isCallerHost && activeMeetingRoom?.followAlongActive) {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === activeMeetingRoom.id
            ? syncHostPresentationInRoom(r, user, { materialId: material.id, page: startPage })
            : r
        )
      );
    }
  };

  const closeStudyMaterial = () => {
    setActiveDocumentId(null);
    setIsDocExpanded(false);
    setMobileLivePane("meeting");
  };

  const setViewerPageAndSync = (nextPage) => {
    const maxPages = activeDocument?.totalPages || activeDocument?.pages?.length || 1;
    const clamped = Math.max(1, Math.min(maxPages, Number(nextPage) || 1));
    if (!isCallerHost && activeMeetingRoom?.followAlongActive && isFollowingHost) {
      setIsFollowingHost(false);
    }
    setViewerPage(clamped);

    if (isCallerHost && activeMeetingRoom?.followAlongActive && activeDocument) {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === activeMeetingRoom.id
            ? syncHostPresentationInRoom(r, user, {
                materialId: activeDocument.id,
                page: clamped
              })
            : r
        )
      );
    }
  };

  const pinStudyMaterial = (roomId, materialId) => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return;
    const res = pinMaterialInRoom(target, materialId, user);
    if (!res.ok) {
      triggerToast(`⚠️ ${res.reason}`);
      return;
    }
    setRooms((prev) => prev.map((r) => (r.id === roomId ? res.room : r)));
    triggerToast("📌 Pinned material for this study session.");
  };

  const unpinStudyMaterial = (roomId) => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return;
    const res = unpinMaterialInRoom(target, user);
    if (!res.ok) {
      triggerToast(`⚠️ ${res.reason}`);
      return;
    }
    setRooms((prev) => prev.map((r) => (r.id === roomId ? res.room : r)));
    triggerToast("Unpinned session study material.");
  };

  const toggleFollowAlongMode = (roomId) => {
    const target = rooms.find((r) => r.id === roomId);
    if (!target) return;

    if (isUserHostOfRoom(target, user)) {
      const nextActive = !target.followAlongActive;
      const patch =
        nextActive && activeDocument
          ? { materialId: activeDocument.id, page: effectiveViewerPage }
          : target.hostPresentationState;
      const res = setFollowAlongInRoom(target, nextActive, user, patch);
      if (res.ok) {
        setRooms((prev) => prev.map((r) => (r.id === roomId ? res.room : r)));
        triggerToast(
          nextActive
            ? "👥 Follow Along ON: Participants can sync to your active document and page."
            : "Follow Along turned OFF."
        );
      }
      return;
    }

    setIsFollowingHost((prev) => {
      const next = !prev;
      triggerToast(
        next ? "👥 Following Host presentation." : "📖 Reading independently (Follow Along OFF)."
      );
      return next;
    });
  };

  const downloadStudyMaterial = async (material) => {
    if (!material) return;
    if (material.sourceType === "link" && material.url) {
      window.open(material.url, "_blank", "noopener,noreferrer");
      return;
    }
    try {
      if (material.fileKey) {
        const stored = await getNoteFileBlob(material.fileKey);
        if (!stored || !stored.blob) {
          triggerToast("⚠️ Uploaded file binary was not found in browser IndexedDB.");
          return;
        }
        triggerBlobDownload(stored.blob, stored.fileName || material.fileName);
        triggerToast(`📥 Downloaded "${material.fileName || material.title}".`);
        return;
      }

      const blob = buildFacultyResourceBlob(
        {
          title: material.title,
          semester: activeMeetingRoom?.semester || "All Semesters",
          subject: material.subject || activeMeetingRoom?.subject || "Study Notes",
          facultyName: material.uploadedBy || "UniSphere",
          description: material.description || "",
          previewPages: (material.pages || []).map((p) => ({
            title: p.title,
            content: p.text,
            highlight: p.insight
          }))
        },
        material.isDemo ? "Demo Study Material" : "Study Material"
      );
      const baseName = `${String(material.title || "study-notes")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")}.txt`;
      triggerBlobDownload(blob, baseName);
      triggerToast(`📥 Downloaded "${baseName}".`);
    } catch (err) {
      triggerToast(`⚠️ Download failed: ${err?.message || "Unable to export file."}`);
    }
  };

  const value = {
    user,
    identity,
    rooms,
    setRooms,
    nowMs,
    activeMeetingRoom,
    activeMeetingRoomId,
    isFloating,
    isMinimized,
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
    isAudioMuted,
    setIsAudioMuted,
    isVideoMuted,
    setIsVideoMuted,
    isScreenSharing,
    setIsScreenSharing,
    isDemoMode,
    setIsDemoMode,
    toggleDemoMode: () => setIsDemoMode((d) => !d),
    isPipActive,
    pipNotice,
    jitsiApiRef,
    openPictureInPicture,
    closePictureInPicture,
    executeJitsiControl,
    meetingSeconds,
    waitingRoomId,
    setWaitingRoomId,
    showEndConfirmModal,
    setShowEndConfirmModal,
    chatInput,
    setChatInput,
    chatError,
    setChatError,
    copiedRoomId,
    toastMessage,
    triggerToast,
    timerMode,
    pomodoroSeconds,
    isPomodoroRunning,
    setIsPomodoroRunning,
    switchTimerMode,
    resetTimer,
    copyInviteLink,
    attemptEnterRoom,
    createNewRoom,
    leaveMeeting,
    confirmEndMeetingForEveryone,
    cancelStudyRoom,
    submitJoinRequest,
    approveParticipantEntry,
    rejectParticipantEntry,
    toggleCircleMembership,
    sendCircleMessage,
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
    viewerPage: effectiveViewerPage,
    isDocExpanded,
    setIsDocExpanded,
    isFollowingHost,
    mobileLivePane,
    setMobileLivePane,
    uploadStudyMaterial,
    openStudyMaterial,
    closeStudyMaterial,
    setViewerPage: setViewerPageAndSync,
    pinStudyMaterial,
    unpinStudyMaterial,
    toggleFollowAlongMode,
    downloadStudyMaterial
  };

  return <LiveStudyContext.Provider value={value}>{children}</LiveStudyContext.Provider>;
}

export function useLiveStudy() {
  return useContext(LiveStudyContext);
}
