import { loadFromStorage, saveToStorage } from "./storage";
import {
  formatFileSize,
  getFileExtension,
  isImageFile,
  readFileAsDataUrl,
  validateNoteFile
} from "./notesFileStore";

export const GROUP_STUDY_STORAGE_KEY = "unisphere_group_study_rooms_v1";
export const PERSONAL_MATERIALS_KEY = "unisphere_study_personal_materials_v1";

export const CATEGORY_CHIPS = [
  "All Circles",
  "Data Structures",
  "DBMS",
  "Operating Systems",
  "Computer Networks"
];

export const SUBJECT_OPTIONS = [
  "Data Structures & Algorithms",
  "Database Management Systems",
  "Operating Systems Principles",
  "Computer Networks & Security",
  "AI & Machine Learning",
  "Compiler Design",
  "Full-Stack Web Development"
];

export const SEMESTER_OPTIONS = [
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8"
];

export const SUBJECT_TO_CATEGORY = {
  "Data Structures & Algorithms": "Data Structures",
  "Database Management Systems": "DBMS",
  "Operating Systems Principles": "Operating Systems",
  "Computer Networks & Security": "Computer Networks",
  "AI & Machine Learning": "AI & ML",
  "Compiler Design": "Compiler Design",
  "Full-Stack Web Development": "Web Development"
};

export const MIN_ROOM_CAPACITY = 2;
export const MAX_ROOM_CAPACITY = 50;
export const MAX_CHAT_MESSAGE_LENGTH = 500;

export function getStudyUserIdentity(user) {
  const name = (user?.name || "Student").trim();
  const rawId = user?.rollNo || user?.email || name;
  const userId = String(rawId).trim().toLowerCase().replace(/\s+/g, "-");
  const initials =
    user?.initials ||
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ||
    "ST";

  return { userId, name, initials };
}

export function resolveRoomCategory(subject, existingCategory) {
  if (subject && SUBJECT_TO_CATEGORY[subject]) {
    return SUBJECT_TO_CATEGORY[subject];
  }
  const normalizedExisting = (existingCategory || "").trim();
  if (normalizedExisting === "Database") return "DBMS";
  if (normalizedExisting === "Operating") return "Operating Systems";
  if (normalizedExisting === "Computer") return "Computer Networks";
  if (normalizedExisting) return normalizedExisting;

  const lower = (subject || "").toLowerCase();
  if (lower.includes("database") || lower.includes("dbms")) return "DBMS";
  if (lower.includes("data structure")) return "Data Structures";
  if (lower.includes("operating")) return "Operating Systems";
  if (lower.includes("network")) return "Computer Networks";
  return subject || "General";
}

export function buildJitsiRoomName(code, title, fallbackId = "") {
  const cleanCode = String(code || "").replace(/[^a-zA-Z0-9]/g, "");
  const cleanTitle = String(title || "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 20);
  const cleanSuffix = String(fallbackId || "").replace(/[^a-zA-Z0-9]/g, "").slice(-8);
  return `UniSphereStudy${cleanCode}${cleanTitle}${cleanSuffix}`.slice(0, 48);
}

export function generateUniqueRoomCode(visibility = "public") {
  const prefix = visibility === "private" ? "PVT" : "UNI";
  const num = Math.floor(1000 + Math.random() * 8999);
  return `${prefix}-${num}`;
}

export function buildInviteLinkForRoom(roomCode) {
  const clean = encodeURIComponent(String(roomCode || "").trim().toUpperCase());
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/group-study?join=${clean}`;
  }
  return `/group-study?join=${clean}`;
}

export function extractRoomCodeFromInput(rawInput = "") {
  const text = String(rawInput || "").trim();
  if (!text) return "";
  try {
    if (text.includes("join=")) {
      const urlObj = text.startsWith("http")
        ? new URL(text)
        : new URL(text, "https://unisphere.local");
      const joined = urlObj.searchParams.get("join");
      if (joined) return joined.trim().toUpperCase();
    }
  } catch {
    // Fallback to regex parsing below
  }
  const match = text.match(/join=([A-Za-z0-9_-]+)/i);
  if (match && match[1]) return match[1].trim().toUpperCase();
  return text.toUpperCase();
}

export function findRoomByCodeOrInvite(rooms, rawInput) {
  const normalizedCode = extractRoomCodeFromInput(rawInput);
  if (!normalizedCode) {
    return { found: false, room: null, error: "Please enter a room code or invitation link." };
  }

  const matched = (rooms || []).find(
    (r) =>
      String(r.code || "").trim().toUpperCase() === normalizedCode ||
      String(r.id || "").trim().toUpperCase() === normalizedCode
  );

  if (!matched) {
    return {
      found: false,
      room: null,
      error: `Invalid room code "${normalizedCode}". Check the code or ask the host for a valid invite link.`
    };
  }

  return { found: true, room: matched, error: "" };
}

// ============================================================================
// REAL DATE-TIME SCHEDULING & COUNTDOWN LOGIC (LOCAL TIMEZONE)
// ============================================================================

export function formatLocalDateLabel(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

export function formatLocalTimeLabel(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function formatCountdownMs(diffMs) {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return `Starts in ${days}d ${hrs}h ${mins}m`;
  if (hrs > 0) return `Starts in ${hrs}h ${String(mins).padStart(2, "0")}m`;
  return `Starts in ${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function computeRoomScheduleStatus(room, nowMs = Date.now()) {
  if (!room) {
    return {
      state: "Ended",
      isUpcoming: false,
      isLive: false,
      isEnded: true,
      countdownMs: 0,
      countdownText: "",
      dateLabel: "",
      timeLabel: "",
      endTimeLabel: "",
      scheduledSummary: "Session Ended"
    };
  }

  const startMs = room.scheduledStart ? new Date(room.scheduledStart).getTime() : NaN;
  const endMs = room.scheduledEnd ? new Date(room.scheduledEnd).getTime() : NaN;
  const hasValidStart = Number.isFinite(startMs);
  const hasValidEnd = Number.isFinite(endMs);

  const dateLabel = hasValidStart ? formatLocalDateLabel(room.scheduledStart) : "";
  const timeLabel = hasValidStart ? formatLocalTimeLabel(room.scheduledStart) : "";
  const endTimeLabel = hasValidEnd ? formatLocalTimeLabel(room.scheduledEnd) : "";
  const scheduledSummary = hasValidStart
    ? `${dateLabel} · ${timeLabel}${endTimeLabel ? ` – ${endTimeLabel}` : ""}`
    : room.schedule || "Instant Session";

  if (room.cancelled) {
    return {
      state: "Ended",
      isUpcoming: false,
      isLive: false,
      isEnded: true,
      isCancelled: true,
      countdownMs: 0,
      countdownText: "Cancelled by host",
      dateLabel,
      timeLabel,
      endTimeLabel,
      scheduledSummary
    };
  }

  if (room.manuallyEnded) {
    return {
      state: "Ended",
      isUpcoming: false,
      isLive: false,
      isEnded: true,
      isCancelled: false,
      countdownMs: 0,
      countdownText: "Session ended by host",
      dateLabel,
      timeLabel,
      endTimeLabel,
      scheduledSummary
    };
  }

  if (hasValidEnd && nowMs >= endMs) {
    return {
      state: "Ended",
      isUpcoming: false,
      isLive: false,
      isEnded: true,
      isCancelled: false,
      countdownMs: 0,
      countdownText: "Scheduled end time passed",
      dateLabel,
      timeLabel,
      endTimeLabel,
      scheduledSummary
    };
  }

  if (hasValidStart && nowMs < startMs) {
    const diffMs = startMs - nowMs;
    return {
      state: "Upcoming",
      isUpcoming: true,
      isLive: false,
      isEnded: false,
      countdownMs: diffMs,
      countdownText: formatCountdownMs(diffMs),
      dateLabel,
      timeLabel,
      endTimeLabel,
      scheduledSummary
    };
  }

  return {
    state: "Live Now",
    isUpcoming: false,
    isLive: true,
    isEnded: false,
    countdownMs: 0,
    countdownText: "",
    dateLabel,
    timeLabel,
    endTimeLabel,
    scheduledSummary
  };
}

export function normalizeStudyRoom(room) {
  const studentsList = Array.isArray(room.activeStudents)
    ? room.activeStudents.map((stu, idx) => ({
        ...stu,
        userId:
          stu.userId ||
          `seed-${String(stu.name || idx).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
      }))
    : [];

  const hostMember = studentsList.find((s) => s.status === "Host");
  const hostId =
    room.hostId ||
    hostMember?.userId ||
    `seed-${String(room.host || "host").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  const parsedMax = Number(room.maxMembers);
  const maxMembers =
    Number.isInteger(parsedMax) && parsedMax >= MIN_ROOM_CAPACITY
      ? Math.max(parsedMax, studentsList.length)
      : Math.max(6, studentsList.length);

  const code = String(room.code || generateUniqueRoomCode(room.visibility)).toUpperCase();
  const visibility = room.visibility === "private" ? "private" : "public";

  // Backward-compatible default start time if legacy stored room lacked scheduledStart
  const scheduledStart =
    room.scheduledStart || new Date(Date.now() - 10 * 60 * 1000).toISOString();

  return {
    ...room,
    code,
    visibility,
    hostId,
    hostPresent: Boolean(room.hostPresent),
    manuallyEnded: Boolean(room.manuallyEnded),
    cancelled: Boolean(room.cancelled),
    scheduledStart,
    scheduledEnd: room.scheduledEnd || null,
    semester: room.semester || "",
    topic: room.topic || room.title || "Collaborative Study",
    jitsiRoomName:
      room.jitsiRoomName || buildJitsiRoomName(code, room.title, room.id),
    category: resolveRoomCategory(room.subject, room.category),
    maxMembers,
    activeStudents: studentsList,
    membersCount: studentsList.length,
    pendingRequests: Array.isArray(room.pendingRequests) ? room.pendingRequests : [],
    approvedUserIds: Array.isArray(room.approvedUserIds) ? room.approvedUserIds : [hostId],
    rejectedUserIds: Array.isArray(room.rejectedUserIds) ? room.rejectedUserIds : [],
    studyGoals: Array.isArray(room.studyGoals) ? room.studyGoals : [],
    sharedResources: Array.isArray(room.sharedResources) ? room.sharedResources : [],
    groupMaterials: Array.isArray(room.groupMaterials) ? room.groupMaterials : [],
    pinnedMaterialId: room.pinnedMaterialId || null,
    followAlongActive: Boolean(room.followAlongActive),
    hostPresentationState: room.hostPresentationState || null,
    chat: Array.isArray(room.chat) ? room.chat : [],
    documentSections: Array.isArray(room.documentSections) ? room.documentSections : []
  };
}

export function loadStoredStudyRooms(fallbackRooms) {
  const stored = loadFromStorage(GROUP_STUDY_STORAGE_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    return fallbackRooms.map(normalizeStudyRoom);
  }
  return stored.map(normalizeStudyRoom);
}

export function saveStoredStudyRooms(rooms) {
  const normalized = (rooms || []).map(normalizeStudyRoom);
  saveToStorage(GROUP_STUDY_STORAGE_KEY, normalized);
}

export function isUserHostOfRoom(room, user) {
  if (!room || !user) return false;
  const identity = getStudyUserIdentity(user);
  return room.hostId === identity.userId;
}

export function isUserMemberOfRoom(room, userId) {
  if (!room || !userId) return false;
  return (room.activeStudents || []).some((s) => s.userId === userId);
}

export function isRoomFull(room) {
  if (!room) return false;
  return (room.activeStudents?.length || 0) >= (room.maxMembers || 6);
}

export function isRoomActive(room, nowMs = Date.now()) {
  if (!room) return false;
  return computeRoomScheduleStatus(room, nowMs).isLive;
}

export function matchesCategoryFilter(room, selectedCategory) {
  if (selectedCategory === "All Circles") return true;
  return resolveRoomCategory(room.subject, room.category) === selectedCategory;
}

// ============================================================================
// SCHEDULE + HOST-CONTROLLED PRIVATE ENTRY ACCESS EVALUATION
// ============================================================================

export function evaluateRoomAccess(room, user, nowMs = Date.now()) {
  if (!room) {
    return {
      allowed: false,
      reasonCode: "NOT_FOUND",
      message: "Study room was not found."
    };
  }

  const scheduleInfo = computeRoomScheduleStatus(room, nowMs);
  const identity = getStudyUserIdentity(user);
  const isHost = isUserHostOfRoom(room, user);
  const isMember = isUserMemberOfRoom(room, identity.userId);

  if (scheduleInfo.isEnded) {
    return {
      allowed: false,
      isHost,
      reasonCode: "ENDED",
      scheduleInfo,
      message: room.cancelled
        ? "This study session was cancelled by the host."
        : room.manuallyEnded
        ? "The host ended this study session. New participants cannot enter."
        : "This study session has ended and is no longer accepting participants."
    };
  }

  if (scheduleInfo.isUpcoming) {
    return {
      allowed: false,
      isHost,
      reasonCode: "UPCOMING",
      scheduleInfo,
      message: `This study room is scheduled for ${scheduleInfo.dateLabel} at ${scheduleInfo.timeLabel}. Please come back later.`
    };
  }

  if (room.visibility === "private") {
    if (isHost) {
      return {
        allowed: true,
        isHost: true,
        reasonCode: "HOST_ALLOWED",
        scheduleInfo,
        message: "Meeting available — entering as Host."
      };
    }

    if (!room.hostPresent) {
      return {
        allowed: false,
        isHost: false,
        reasonCode: "HOST_ABSENT",
        scheduleInfo,
        message: "The host has not started this meeting yet. Please wait for the host."
      };
    }

    const approvedList = room.approvedUserIds || [];
    const rejectedList = room.rejectedUserIds || [];
    const pendingList = room.pendingRequests || [];

    if (approvedList.includes(identity.userId)) {
      if (!isMember && isRoomFull(room)) {
        return {
          allowed: false,
          isHost: false,
          reasonCode: "FULL",
          scheduleInfo,
          message: `"${room.title}" is at capacity (${room.activeStudents.length}/${room.maxMembers} participants).`
        };
      }
      return {
        allowed: true,
        isHost: false,
        reasonCode: "APPROVED",
        scheduleInfo,
        message: "Meeting available — approved by host."
      };
    }

    if (rejectedList.includes(identity.userId)) {
      return {
        allowed: false,
        isHost: false,
        reasonCode: "REJECTED",
        scheduleInfo,
        message: "Your request to join this private room was rejected by the host."
      };
    }

    if (pendingList.some((req) => req.userId === identity.userId)) {
      return {
        allowed: false,
        isHost: false,
        canRequest: false,
        reasonCode: "PENDING_APPROVAL",
        scheduleInfo,
        message: "Waiting for host approval to enter this private study room."
      };
    }

    if (isRoomFull(room)) {
      return {
        allowed: false,
        isHost: false,
        reasonCode: "FULL",
        scheduleInfo,
        message: `"${room.title}" is full (${room.activeStudents.length}/${room.maxMembers} participants).`
      };
    }

    return {
      allowed: false,
      isHost: false,
      canRequest: true,
      reasonCode: "NEEDS_APPROVAL",
      scheduleInfo,
      message: "Host has started the meeting. Request approval to enter."
    };
  }

  // Public Room (Live Now)
  if (!isMember && isRoomFull(room)) {
    return {
      allowed: false,
      isHost,
      reasonCode: "FULL",
      scheduleInfo,
      message: `"${room.title}" is full (${room.activeStudents.length}/${room.maxMembers} participants).`
    };
  }

  return {
    allowed: true,
    isHost,
    reasonCode: "PUBLIC_LIVE",
    scheduleInfo,
    message: "Meeting available."
  };
}

export function joinStudyRoom(room, user, nowMs = Date.now()) {
  const access = evaluateRoomAccess(room, user, nowMs);
  if (!access.allowed) {
    return {
      ok: false,
      room,
      reasonCode: access.reasonCode,
      reason: access.message
    };
  }

  const identity = getStudyUserIdentity(user);
  if (isUserMemberOfRoom(room, identity.userId)) {
    return {
      ok: true,
      room: access.isHost ? { ...room, hostPresent: true } : room
    };
  }

  const nextStudents = [
    ...(room.activeStudents || []),
    {
      id: `user-${Date.now()}`,
      userId: identity.userId,
      name: identity.name,
      status: access.isHost ? "Host" : "Member",
      initials: identity.initials,
      color: "#3B302A"
    }
  ];

  return {
    ok: true,
    room: {
      ...room,
      hostPresent: access.isHost ? true : room.hostPresent,
      activeStudents: nextStudents,
      membersCount: nextStudents.length
    }
  };
}

export function joinCircleMembership(room, user, nowMs = Date.now()) {
  if (!room) {
    return { ok: false, room, reason: "Study circle not found." };
  }

  const scheduleInfo = computeRoomScheduleStatus(room, nowMs);
  if (scheduleInfo.isEnded) {
    return {
      ok: false,
      room,
      reasonCode: "ENDED",
      reason: "This study session has ended."
    };
  }

  if (room.visibility === "private") {
    const access = evaluateRoomAccess(room, user, nowMs);
    if (!access.allowed) {
      return {
        ok: false,
        room,
        reasonCode: access.reasonCode,
        reason: access.message
      };
    }
  }

  const identity = getStudyUserIdentity(user);
  const isHost = isUserHostOfRoom(room, user);
  if (isUserMemberOfRoom(room, identity.userId)) {
    return { ok: true, room };
  }

  if (!isHost && isRoomFull(room)) {
    return {
      ok: false,
      room,
      reasonCode: "FULL",
      reason: `"${room.title}" is full (${room.activeStudents.length}/${room.maxMembers} participants).`
    };
  }

  const nextStudents = [
    ...(room.activeStudents || []),
    {
      id: `user-${Date.now()}`,
      userId: identity.userId,
      name: identity.name,
      status: isHost ? "Host" : "Member",
      initials: identity.initials,
      color: "#3B302A"
    }
  ];

  return {
    ok: true,
    room: {
      ...room,
      activeStudents: nextStudents,
      membersCount: nextStudents.length
    }
  };
}

export function leaveStudyRoom(room, user) {
  const identity = getStudyUserIdentity(user);
  const isHost = isUserHostOfRoom(room, user);

  if (!isUserMemberOfRoom(room, identity.userId) && !isHost) {
    return {
      ok: false,
      room,
      reason: `You are not currently a member of "${room.title}".`
    };
  }

  const nextStudents = isHost
    ? room.activeStudents || []
    : (room.activeStudents || []).filter((s) => s.userId !== identity.userId);

  return {
    ok: true,
    room: {
      ...room,
      hostPresent: isHost ? false : room.hostPresent,
      activeStudents: nextStudents,
      membersCount: nextStudents.length
    }
  };
}

export function requestPrivateJoin(room, user, nowMs = Date.now()) {
  const scheduleInfo = computeRoomScheduleStatus(room, nowMs);
  if (scheduleInfo.isEnded) {
    return { ok: false, room, reason: "This study session has already ended." };
  }
  if (scheduleInfo.isUpcoming) {
    return {
      ok: false,
      room,
      reason: `This study room is scheduled for ${scheduleInfo.dateLabel} at ${scheduleInfo.timeLabel}. Please come back later.`
    };
  }
  if (!room.hostPresent) {
    return {
      ok: false,
      room,
      reason: "The host has not started this meeting yet. Please wait for the host."
    };
  }

  const identity = getStudyUserIdentity(user);
  if (isUserHostOfRoom(room, user) || (room.approvedUserIds || []).includes(identity.userId)) {
    return { ok: true, room };
  }
  if ((room.rejectedUserIds || []).includes(identity.userId)) {
    return {
      ok: false,
      room,
      reason: "The host declined your entry request for this session."
    };
  }
  if ((room.pendingRequests || []).some((r) => r.userId === identity.userId)) {
    return { ok: false, room, reason: "Join request already pending host approval." };
  }

  const nextRequests = [
    ...(room.pendingRequests || []),
    {
      userId: identity.userId,
      name: identity.name,
      initials: identity.initials,
      requestedAt: new Date().toISOString()
    }
  ];

  return {
    ok: true,
    room: {
      ...room,
      pendingRequests: nextRequests
    }
  };
}

export function approveJoinRequest(room, targetUserId) {
  const nextPending = (room.pendingRequests || []).filter((r) => r.userId !== targetUserId);
  const nextApproved = Array.from(new Set([...(room.approvedUserIds || []), targetUserId]));
  const nextRejected = (room.rejectedUserIds || []).filter((id) => id !== targetUserId);
  return {
    ...room,
    pendingRequests: nextPending,
    approvedUserIds: nextApproved,
    rejectedUserIds: nextRejected
  };
}

export function rejectJoinRequest(room, targetUserId) {
  const nextPending = (room.pendingRequests || []).filter((r) => r.userId !== targetUserId);
  const nextApproved = (room.approvedUserIds || []).filter((id) => id !== targetUserId);
  const nextRejected = Array.from(new Set([...(room.rejectedUserIds || []), targetUserId]));
  return {
    ...room,
    pendingRequests: nextPending,
    approvedUserIds: nextApproved,
    rejectedUserIds: nextRejected
  };
}

export function endRoomSession(room, user) {
  if (!isUserHostOfRoom(room, user)) {
    return {
      ok: false,
      room,
      reason: "Only the room host can end the study session for everyone."
    };
  }
  return {
    ok: true,
    room: {
      ...room,
      manuallyEnded: true,
      hostPresent: false,
      status: "Ended",
      endedAt: new Date().toISOString()
    }
  };
}

export function cancelRoomSession(room, user) {
  if (!isUserHostOfRoom(room, user)) {
    return {
      ok: false,
      room,
      reason: "Only the room host can cancel this scheduled study room."
    };
  }
  return {
    ok: true,
    room: {
      ...room,
      cancelled: true,
      hostPresent: false,
      status: "Cancelled",
      endedAt: new Date().toISOString()
    }
  };
}

export function partitionDashboardRooms(rooms, nowMs = Date.now()) {
  const activeAndUpcoming = [];
  const history = [];

  (rooms || []).forEach((room) => {
    const schedule = computeRoomScheduleStatus(room, nowMs);
    if (schedule.isEnded || room.cancelled) {
      history.push(room);
    } else {
      activeAndUpcoming.push(room);
    }
  });

  history.sort((a, b) => {
    const aMs = new Date(a.endedAt || a.scheduledEnd || a.scheduledStart || 0).getTime();
    const bMs = new Date(b.endedAt || b.scheduledEnd || b.scheduledStart || 0).getTime();
    return bMs - aMs;
  });

  return { activeAndUpcoming, history };
}

// ============================================================================
// CREATE ROOM FORM VALIDATION & OBJECT CONSTRUCTION
// ============================================================================

export function validateNewGroupInput(input, nowMs = Date.now()) {
  const errors = {};
  const title = (input?.title || "").trim();
  const topic = (input?.topic || "").trim();
  const subject = (input?.subject || "").trim();
  const maxRaw = String(input?.maxMembers ?? "").trim();
  const maxNum = Number(maxRaw);

  if (!title) {
    errors.title = "Please enter a room name.";
  } else if (title.length < 3) {
    errors.title = "Room name must be at least 3 characters.";
  }

  if (!subject) {
    errors.subject = "Please choose a subject.";
  }

  if (!topic) {
    errors.topic = "Please specify the study topic or focus area.";
  } else if (topic.length < 3) {
    errors.topic = "Topic must be at least 3 characters.";
  }

  if (
    !maxRaw ||
    !/^\d+$/.test(maxRaw) ||
    !Number.isInteger(maxNum) ||
    maxNum < MIN_ROOM_CAPACITY ||
    maxNum > MAX_ROOM_CAPACITY
  ) {
    errors.maxMembers = `Max participants must be a whole number between ${MIN_ROOM_CAPACITY} and ${MAX_ROOM_CAPACITY}.`;
  }

  const dateStr = (input?.scheduledDate || "").trim();
  const startStr = (input?.scheduledStartTime || "").trim();
  const endStr = (input?.scheduledEndTime || "").trim();

  if (!dateStr) {
    errors.scheduledDate = "Please select a scheduled date.";
  }
  if (!startStr) {
    errors.scheduledStartTime = "Please choose a start time.";
  }

  if (dateStr && startStr) {
    const startDateObj = new Date(`${dateStr}T${startStr}`);
    if (Number.isNaN(startDateObj.getTime())) {
      errors.scheduledStartTime = "Invalid start date or time.";
    } else if (startDateObj.getTime() < nowMs - 60 * 1000) {
      errors.scheduledStartTime = "Scheduled start date/time cannot be in the past.";
    } else if (endStr) {
      const endDateObj = new Date(`${dateStr}T${endStr}`);
      if (Number.isNaN(endDateObj.getTime())) {
        errors.scheduledEndTime = "Invalid scheduled end time.";
      } else if (endDateObj.getTime() <= startDateObj.getTime()) {
        errors.scheduledEndTime = "Scheduled end time must be later than start time.";
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}

export function createStudyRoomObject(input, user) {
  const identity = getStudyUserIdentity(user);
  const maxMembers = Number(input.maxMembers);
  const title = input.title.trim();
  const topic = input.topic.trim();
  const subject = input.subject;
  const semester = (input.semester || "").trim();
  const visibility = input.visibility === "private" ? "private" : "public";
  const description =
    (input.description || "").trim() ||
    `Live study room focusing on ${topic} for collaborative exam preparation.`;
  const documentTitle =
    (input.documentTitle || "").trim() || `${subject}: ${topic} Notes.pdf`;

  let scheduledStartIso;
  if (input.scheduledDate && input.scheduledStartTime) {
    scheduledStartIso = new Date(`${input.scheduledDate}T${input.scheduledStartTime}`).toISOString();
  } else {
    scheduledStartIso = new Date().toISOString();
  }

  let scheduledEndIso = null;
  if (input.scheduledDate && input.scheduledEndTime) {
    scheduledEndIso = new Date(`${input.scheduledDate}T${input.scheduledEndTime}`).toISOString();
  }

  const category = resolveRoomCategory(subject);
  const id = `room-${Date.now()}`;
  const generatedCode =
    input.code && String(input.code).trim()
      ? String(input.code).trim().toUpperCase()
      : generateUniqueRoomCode(visibility);
  const jitsiRoomName = buildJitsiRoomName(generatedCode, title, id);

  return normalizeStudyRoom({
    id,
    code: generatedCode,
    jitsiRoomName,
    visibility,
    semester,
    subject,
    category,
    title,
    topic,
    description,
    documentTitle,
    scheduledStart: scheduledStartIso,
    scheduledEnd: scheduledEndIso,
    schedule: `${formatLocalDateLabel(scheduledStartIso)} · ${formatLocalTimeLabel(scheduledStartIso)}`,
    totalPages: 1,
    defaultPage: 1,
    host: identity.name,
    hostId: identity.userId,
    hostPresent: false,
    manuallyEnded: false,
    maxMembers,
    membersCount: 1,
    activeStudents: [
      {
        id: `stu-${Date.now()}`,
        userId: identity.userId,
        name: identity.name,
        status: "Host",
        initials: identity.initials,
        color: "#3B302A"
      }
    ],
    pendingRequests: [],
    approvedUserIds: [identity.userId],
    rejectedUserIds: [],
    studyGoals: [
      {
        id: `goal-${Date.now()}`,
        text: `Review key concepts of ${topic}`,
        completed: false,
        createdBy: identity.name
      }
    ],
    sharedResources: [],
    chat: [
      {
        id: 1,
        sender: identity.name,
        senderId: identity.userId,
        text: `Welcome to ${title}! Session scheduled cleanly with Jitsi Meet ready.`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        avatar: identity.initials
      }
    ],
    documentSections: [
      {
        page: 1,
        title: `Session Agenda: ${topic}`,
        text: `Live study workspace for ${title}.\n\n• Subject: ${subject}${semester ? ` (${semester})` : ""}\n• Focus Topic: ${topic}\n• Host: ${identity.name}\n• Room Code: ${generatedCode}\n• Max Participants: ${maxMembers}`,
        insight: "Track shared study goals and share resource links or notes in the sidebar."
      }
    ]
  });
}

export function validateChatMessage(rawText) {
  const trimmed = (rawText || "").trim();
  if (!trimmed) {
    return { valid: false, text: "", error: "Please enter a message before sending." };
  }
  if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
    return {
      valid: false,
      text: trimmed,
      error: `Message cannot exceed ${MAX_CHAT_MESSAGE_LENGTH} characters.`
    };
  }
  return { valid: true, text: trimmed, error: "" };
}

export function addMessageToRoom(room, rawText, user) {
  const check = validateChatMessage(rawText);
  if (!check.valid) {
    return { ok: false, room, error: check.error };
  }

  const identity = getStudyUserIdentity(user);
  const newMsg = {
    id: Date.now(),
    sender: identity.name,
    senderId: identity.userId,
    text: check.text,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    avatar: identity.initials
  };

  return {
    ok: true,
    room: {
      ...room,
      chat: [...(room.chat || []), newMsg]
    }
  };
}

// ============================================================================
// SHARED STUDY GOALS & RESOURCE SHARING HELPERS
// ============================================================================

export function addGoalToRoom(room, rawGoalText, user) {
  const text = String(rawGoalText || "").trim();
  if (text.length < 3) {
    return { ok: false, room, error: "Study goal must be at least 3 characters." };
  }
  const identity = getStudyUserIdentity(user);
  const newGoal = {
    id: `goal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    text,
    completed: false,
    createdBy: identity.name
  };
  return {
    ok: true,
    room: {
      ...room,
      studyGoals: [...(room.studyGoals || []), newGoal]
    }
  };
}

export function toggleGoalInRoom(room, goalId) {
  return {
    ...room,
    studyGoals: (room.studyGoals || []).map((g) =>
      g.id === goalId ? { ...g, completed: !g.completed } : g
    )
  };
}

export function deleteGoalInRoom(room, goalId) {
  return {
    ...room,
    studyGoals: (room.studyGoals || []).filter((g) => g.id !== goalId)
  };
}

export function validateSharedResourceInput({ type, title, url, content, file }) {
  const cleanTitle = String(title || "").trim();
  if (cleanTitle.length < 2) {
    return { isValid: false, error: "Please enter a resource title." };
  }
  if (type === "link") {
    const cleanUrl = String(url || "").trim();
    if (!/^https?:\/\/\S+/i.test(cleanUrl)) {
      return { isValid: false, error: "Please enter a valid http:// or https:// URL." };
    }
  } else if (type === "note") {
    if (String(content || "").trim().length < 3) {
      return { isValid: false, error: "Please enter note content (at least 3 characters)." };
    }
  } else if (type === "file") {
    if (!file) {
      return { isValid: false, error: "Please select a PDF or academic document to share." };
    }
  }
  return { isValid: true, error: "" };
}

// ============================================================================
// COLLABORATIVE STUDY MATERIALS, PERSONAL UPLOADS, PINNING & FOLLOW ALONG
// ============================================================================

export function loadPersonalMaterials(user) {
  const identity = getStudyUserIdentity(user);
  const all = loadFromStorage(PERSONAL_MATERIALS_KEY, {});
  const list = all && Array.isArray(all[identity.userId]) ? all[identity.userId] : [];
  return list;
}

export function savePersonalMaterials(user, items) {
  const identity = getStudyUserIdentity(user);
  const all = loadFromStorage(PERSONAL_MATERIALS_KEY, {});
  const next = all && typeof all === "object" && !Array.isArray(all) ? { ...all } : {};
  next[identity.userId] = Array.isArray(items) ? items : [];
  saveToStorage(PERSONAL_MATERIALS_KEY, next);
}

export function classifyMaterialType(fileName = "", mimeType = "", isLink = false) {
  if (isLink) return "LINK";
  const ext = getFileExtension(fileName);
  if (ext === ".pdf" || (mimeType || "").toLowerCase() === "application/pdf") return "PDF";
  if (ext === ".ppt" || ext === ".pptx") return "PPT";
  if (ext === ".doc" || ext === ".docx") return "DOC";
  if (isImageFile(fileName, mimeType)) return "IMAGE";
  return ext.replace(".", "").toUpperCase() || "DOC";
}

export function validateStudyMaterialUpload({
  title,
  subject,
  topic,
  sourceType = "file",
  file,
  url
}) {
  const errors = {};
  if (!(title || "").trim() || title.trim().length < 3) {
    errors.title = "Material title must be at least 3 characters.";
  }
  if (!(subject || "").trim()) {
    errors.subject = "Please enter or select a subject.";
  }
  if (!(topic || "").trim() || topic.trim().length < 2) {
    errors.topic = "Please specify the topic covered.";
  }

  if (sourceType === "link") {
    const cleanUrl = String(url || "").trim();
    if (!/^https?:\/\/\S+/i.test(cleanUrl)) {
      errors.url = "Please enter a valid http:// or https:// external resource URL.";
    }
  } else {
    const fileCheck = validateNoteFile(file);
    if (!fileCheck.valid) {
      errors.file = fileCheck.error;
    }
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

export async function extractMaterialPagesForViewer(file, meta) {
  if (!file) {
    return [
      {
        page: 1,
        title: meta.title,
        text: `External Academic Link\n\n• Subject: ${meta.subject}\n• Topic: ${meta.topic}${
          meta.unit ? `\n• Unit: ${meta.unit}` : ""
        }\n• URL: ${meta.url}\n\n${meta.description || ""}`,
        insight: "Click 'Open External Resource' in the toolbar to view in a new tab."
      }
    ];
  }

  const ext = getFileExtension(file.name);
  const fileType = classifyMaterialType(file.name, file.type, false);

  if (isImageFile(file.name, file.type)) {
    let imageDataUrl = null;
    try {
      if (file.size <= 5 * 1024 * 1024) {
        imageDataUrl = await readFileAsDataUrl(file);
      }
    } catch {
      // Fallback
    }
    return [
      {
        page: 1,
        title: `${meta.title} — Image View`,
        isImage: true,
        imageDataUrl,
        text: `Uploaded Image (${file.name} · ${formatFileSize(file.size)})\nSubject: ${meta.subject} · Topic: ${meta.topic}`,
        insight: meta.description || "Use Zoom In / Out controls above to inspect diagrams clearly."
      }
    ];
  }

  if ((ext === ".txt" || ext === ".md") && typeof file.text === "function") {
    try {
      const text = (await file.text()).trim();
      if (text) {
        const chunk = 800;
        const pages = [];
        for (let i = 0; i < text.length && pages.length < 12; i += chunk) {
          const num = pages.length + 1;
          pages.push({
            page: num,
            title: `${meta.title} — Page ${num}`,
            text: text.slice(i, i + chunk),
            insight: `Source: ${file.name} · ${meta.subject}`
          });
        }
        return pages;
      }
    } catch {
      // Fallback below
    }
  }

  if (fileType === "PDF") {
    let pageCount = 3;
    try {
      if (typeof file.text === "function" && file.size <= 4 * 1024 * 1024) {
        const raw = await file.text();
        const matches = raw.match(/\/Type\s*\/Page\b/g);
        if (matches && matches.length >= 1) {
          pageCount = Math.min(30, matches.length);
        }
      }
    } catch {
      // Default to 3 interactive study pages if PDF is compressed object streams
    }

    return Array.from({ length: pageCount }, (_, i) => ({
      page: i + 1,
      title: `${meta.title} — Page ${i + 1} of ${pageCount}`,
      isPdfPage: true,
      text: [
        `PDF Document: ${file.name} (${formatFileSize(file.size)})`,
        `Subject: ${meta.subject} | Topic: ${meta.topic}${meta.unit ? ` | ${meta.unit}` : ""}`,
        `Viewing Page ${i + 1} of ${pageCount}.`,
        meta.description ? `\nNotes: ${meta.description}` : "",
        `\nTip: Switch to "Embedded PDF Frame" above if your browser displays this PDF natively, or use Prev/Next here alongside Follow Along.`
      ]
        .filter(Boolean)
        .join("\n"),
      insight: `Uploaded locally by ${meta.uploadedBy}. Stored in browser IndexedDB.`
    }));
  }

  // PPT/PPTX / DOC/DOCX structured viewer pages
  return [
    {
      page: 1,
      title: `${meta.title} (${fileType} Overview)`,
      text: [
        `Attached File: ${file.name} (${formatFileSize(file.size)})`,
        `Format: ${fileType}`,
        `Subject: ${meta.subject}`,
        `Topic: ${meta.topic}`,
        meta.unit ? `Unit: ${meta.unit}` : null,
        meta.description ? `\nDescription: ${meta.description}` : null
      ]
        .filter(Boolean)
        .join("\n"),
      insight: `Browser preview is summarized for ${fileType} files. Click Download to open the full file locally.`
    }
  ];
}

export function pinMaterialInRoom(room, materialId, user) {
  if (!isUserHostOfRoom(room, user)) {
    return { ok: false, room, reason: "Only the room host can pin study materials." };
  }
  return {
    ok: true,
    room: {
      ...room,
      pinnedMaterialId: materialId
    }
  };
}

export function unpinMaterialInRoom(room, user) {
  if (!isUserHostOfRoom(room, user)) {
    return { ok: false, room, reason: "Only the room host can unpin study materials." };
  }
  return {
    ok: true,
    room: {
      ...room,
      pinnedMaterialId: null
    }
  };
}

export function setFollowAlongInRoom(room, active, user, presentationPatch = null) {
  if (!isUserHostOfRoom(room, user)) {
    return { ok: false, room, reason: "Only the room host can control Follow Along mode." };
  }
  return {
    ok: true,
    room: {
      ...room,
      followAlongActive: Boolean(active),
      hostPresentationState: presentationPatch
        ? { ...presentationPatch, updatedAt: Date.now() }
        : room.hostPresentationState
    }
  };
}

export function syncHostPresentationInRoom(room, user, { materialId, page }) {
  if (!isUserHostOfRoom(room, user) || !room.followAlongActive) {
    return room;
  }
  return {
    ...room,
    hostPresentationState: {
      materialId,
      page: Number(page) || 1,
      updatedAt: Date.now()
    }
  };
}
