import { loadFromStorage, saveToStorage } from "./storage";

export const GROUP_STUDY_STORAGE_KEY = "unisphere_group_study_rooms_v1";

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

export function normalizeStudyRoom(room) {
  const studentsList = Array.isArray(room.activeStudents)
    ? room.activeStudents.map((stu, idx) => ({
        ...stu,
        userId:
          stu.userId ||
          `seed-${String(stu.name || idx).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
      }))
    : [];

  const parsedMax = Number(room.maxMembers);
  const maxMembers = Number.isInteger(parsedMax) && parsedMax >= MIN_ROOM_CAPACITY
    ? Math.max(parsedMax, studentsList.length)
    : Math.max(6, studentsList.length);

  return {
    ...room,
    category: resolveRoomCategory(room.subject, room.category),
    maxMembers,
    activeStudents: studentsList,
    membersCount: studentsList.length,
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

export function isUserMemberOfRoom(room, userId) {
  if (!room || !userId) return false;
  return (room.activeStudents || []).some((s) => s.userId === userId);
}

export function isRoomFull(room) {
  if (!room) return false;
  return (room.activeStudents?.length || 0) >= (room.maxMembers || 6);
}

export function matchesCategoryFilter(room, selectedCategory) {
  if (selectedCategory === "All Circles") return true;
  return resolveRoomCategory(room.subject, room.category) === selectedCategory;
}

export function joinStudyRoom(room, user) {
  const identity = getStudyUserIdentity(user);
  if (isUserMemberOfRoom(room, identity.userId)) {
    return {
      ok: false,
      room,
      reason: `You are already a member of "${room.title}".`
    };
  }

  if (isRoomFull(room)) {
    return {
      ok: false,
      room,
      reason: `"${room.title}" is full (${room.activeStudents.length}/${room.maxMembers} members).`
    };
  }

  const nextStudents = [
    ...(room.activeStudents || []),
    {
      id: `user-${Date.now()}`,
      userId: identity.userId,
      name: identity.name,
      status: "Member",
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
  if (!isUserMemberOfRoom(room, identity.userId)) {
    return {
      ok: false,
      room,
      reason: `You are not currently a member of "${room.title}".`
    };
  }

  const nextStudents = (room.activeStudents || []).filter(
    (s) => s.userId !== identity.userId
  );

  return {
    ok: true,
    room: {
      ...room,
      activeStudents: nextStudents,
      membersCount: nextStudents.length
    }
  };
}

export function validateNewGroupInput(input) {
  const errors = {};
  const title = (input?.title || "").trim();
  const topic = (input?.topic || "").trim();
  const subject = (input?.subject || "").trim();
  const maxRaw = String(input?.maxMembers ?? "").trim();
  const maxNum = Number(maxRaw);

  if (!title) {
    errors.title = "Please enter a study group title.";
  } else if (title.length < 3) {
    errors.title = "Group title must be at least 3 characters.";
  }

  if (!subject) {
    errors.subject = "Please choose a subject course.";
  }

  if (!topic) {
    errors.topic = "Please specify the syllabus topic or focus area.";
  } else if (topic.length < 3) {
    errors.topic = "Syllabus topic must be at least 3 characters.";
  }

  if (
    !maxRaw ||
    !/^\d+$/.test(maxRaw) ||
    !Number.isInteger(maxNum) ||
    maxNum < MIN_ROOM_CAPACITY ||
    maxNum > MAX_ROOM_CAPACITY
  ) {
    errors.maxMembers = `Room capacity must be a whole number between ${MIN_ROOM_CAPACITY} and ${MAX_ROOM_CAPACITY}.`;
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
  const description =
    (input.description || "").trim() ||
    `Study circle focusing on ${topic} for semester preparation.`;
  const documentTitle =
    (input.documentTitle || "").trim() ||
    `${subject}: ${topic} Notes.pdf`;
  const schedule = (input.schedule || "").trim() || "Daily Study Circle";
  const category = resolveRoomCategory(subject);
  const codePrefix = category === "DBMS" ? "DB" : "CS";
  const generatedCode = `${codePrefix}-${Math.floor(300 + Math.random() * 99)}`;

  return normalizeStudyRoom({
    id: `room-${Date.now()}`,
    code: generatedCode,
    subject,
    category,
    title,
    description,
    documentTitle,
    schedule,
    status: "Active Circle",
    totalPages: 1,
    defaultPage: 1,
    host: identity.name,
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
    chat: [
      {
        id: 1,
        sender: identity.name,
        senderId: identity.userId,
        text: `Welcome to ${title}! Let's collaborate and prepare effectively.`,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        avatar: identity.initials
      }
    ],
    documentSections: [
      {
        page: 1,
        title: `Unit Overview: ${topic}`,
        text: `Discussion sheet for ${title}.\n\n• Target Exam Topic: ${topic}\n• Course: ${subject}\n• Session Host: ${identity.name}\n• Capacity: ${maxMembers} Members\n\nMembers can collaborate here, ask doubts in the room discussion, and share key exam insights.`,
        insight: "Share your doubts or problem solutions in the room discussion below."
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
