import {
  canonicalizeClassId,
  extractNumericRoll,
  getRosterSnapshot,
  initializeClassesStore
} from "./attendanceService";
import { getCanonicalUserId } from "../utils/userIdentity";

const ACCOUNTS_STORE_KEY = "unisphere_demo_accounts_v2";
const LEGACY_ACCOUNTS_KEY = "unisphere_registered_users";
const AUTH_USER_KEY = "unisphere_auth_user";

function getInitials(name, fallback = "UN") {
  const words = (name || "")
    .replace(/[^\w\s]/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    if (["dr", "prof"].includes(words[0].toLowerCase()) && words.length >= 3) {
      return (words[1][0] + words[2][0]).toUpperCase();
    }
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].substring(0, 2).toUpperCase();
  }
  if (words.length === 1) {
    return words[0][0].toUpperCase();
  }
  return fallback;
}

function generateSaltHex() {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

async function hashDemoPassword(password, salt) {
  const input = `${salt}:${password}`;
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  // Deterministic non-plaintext fallback for restricted HTTP contexts without crypto.subtle
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fnv-${(h1 >>> 0).toString(16).padStart(8, "0")}-${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

function readAccountsStore() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }

    // Safely migrate legacy unisphere_registered_users while stripping any legacy plaintext password
    const legacyRaw = localStorage.getItem(LEGACY_ACCOUNTS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (Array.isArray(legacy)) {
        const sanitized = legacy.map((acc) => {
          const rest = { ...acc };
          delete rest.password;
          return rest;
        });
        localStorage.setItem(ACCOUNTS_STORE_KEY, JSON.stringify(sanitized));
        localStorage.removeItem(LEGACY_ACCOUNTS_KEY);
        return sanitized;
      }
    }
  } catch {
    // Fallback cleanly
  }
  return [];
}

function writeAccountsStore(accounts) {
  try {
    const sanitized = accounts.map((acc) => {
      const copy = { ...acc };
      delete copy.password;
      return copy;
    });
    localStorage.setItem(ACCOUNTS_STORE_KEY, JSON.stringify(sanitized));
  } catch (err) {
    console.warn("Unable to save local demo accounts:", err);
  }
}

export async function getPublicRegistrationClasses() {
  return initializeClassesStore().map((c) => ({
    id: c.id,
    name: c.name,
    section: c.section
  }));
}

function findMatchingRosterStudent({ email, rollNo }) {
  const roster = getRosterSnapshot();
  const cleanEmail = (email || "").trim().toLowerCase();
  const numericRoll = extractNumericRoll(rollNo);

  return (
    roster.find(
      (s) =>
        (numericRoll && Number(s.rollNo) === numericRoll) ||
        (cleanEmail && s.email && s.email.toLowerCase() === cleanEmail)
    ) || null
  );
}

export function buildSessionProfile(account) {
  const isFaculty = account.role === "Faculty" || account.role === "Teacher";
  if (isFaculty) {
    const baseFaculty = {
      id: account.id || "fac-demo",
      teacherId: account.teacherId || account.id || "fac-ananya",
      role: "Faculty",
      name: account.name || "Dr. Ananya Sharma",
      rollNo: account.rollNo || "FAC-CSE-104",
      email: account.email || "ananya.sharma@unisphere.edu",
      department: account.department || "Computer Science & Engineering",
      semester: account.semester || "Faculty • Associate Professor",
      subject: account.subject || "Data Structures & Algorithms",
      initials: getInitials(account.name, "FA"),
      isDemoAuth: true
    };
    return {
      ...baseFaculty,
      userId: getCanonicalUserId(baseFaculty)
    };
  }

  const matchedStudent = findMatchingRosterStudent({
    email: account.email,
    rollNo: account.rollNo
  });

  const classId = canonicalizeClassId(
    matchedStudent?.classId || account.primaryClassId || account.classIds?.[0] || "CSE-A"
  );

  const baseStudent = {
    id: matchedStudent?.id || account.studentId || account.id || `std-${Date.now()}`,
    studentId: matchedStudent?.id || account.studentId || extractNumericRoll(account.rollNo) || 101,
    role: "Student",
    name: account.name || matchedStudent?.name || "Student",
    rollNo: String(account.rollNo || matchedStudent?.displayRollNo || matchedStudent?.rollNo || "101"),
    numericRollNo: extractNumericRoll(account.rollNo || matchedStudent?.rollNo) || 101,
    email: account.email || matchedStudent?.email || null,
    department: account.department || matchedStudent?.department || "Computer Science & Engineering",
    semester: account.semester || matchedStudent?.semester || "4th Semester",
    classIds: [classId],
    primaryClassId: classId,
    initials: getInitials(account.name || matchedStudent?.name, "ST"),
    isDemoAuth: true
  };
  return {
    ...baseStudent,
    userId: getCanonicalUserId(baseStudent)
  };
}

export function saveStoredAuthSession(profile) {
  try {
    if (!profile) {
      localStorage.removeItem(AUTH_USER_KEY);
    } else {
      const clean = { ...profile };
      delete clean.password;
      delete clean.passwordHash;
      delete clean.salt;
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(clean));
    }
  } catch (err) {
    console.warn("Unable to save local auth session:", err);
  }
}

export function loadStoredAuthSession() {
  try {
    const saved = localStorage.getItem(AUTH_USER_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    return parsed ? buildSessionProfile(parsed) : null;
  } catch {
    return null;
  }
}

export async function registerLocalAccount({
  name,
  rollNoText,
  email,
  password,
  department,
  semester,
  classId,
  role = "Student"
}) {
  const cleanEmail = (email || "").trim().toLowerCase();
  const cleanRoll = (rollNoText || "").trim();
  const normalizedRole = role === "Faculty" ? "Faculty" : "Student";

  if (!name?.trim()) throw new Error("Please enter your full name.");
  if (!cleanEmail) throw new Error("Please enter a valid email address.");
  if (!password || password.length < 6) {
    throw new Error("Password must be at least 6 characters long.");
  }

  const accounts = readAccountsStore();
  const salt = generateSaltHex();
  const passwordHash = await hashDemoPassword(password, salt);

  const existingIdx = accounts.findIndex((a) => a.email?.toLowerCase() === cleanEmail);
  const newAccount = {
    id: existingIdx >= 0 ? accounts[existingIdx].id : `acc-${Date.now()}`,
    name: name.trim(),
    rollNo: cleanRoll || (normalizedRole === "Faculty" ? "FAC-CSE-104" : "101"),
    email: cleanEmail,
    department: department || "Computer Science & Engineering",
    semester:
      normalizedRole === "Faculty"
        ? "Faculty • Associate Professor"
        : semester || "4th Semester",
    classIds: normalizedRole === "Faculty" ? [] : [canonicalizeClassId(classId || "CSE-A")],
    primaryClassId: normalizedRole === "Faculty" ? null : canonicalizeClassId(classId || "CSE-A"),
    role: normalizedRole,
    salt,
    passwordHash,
    updatedAt: new Date().toISOString()
  };

  const nextAccounts = [...accounts];
  if (existingIdx >= 0) {
    nextAccounts[existingIdx] = newAccount;
  } else {
    nextAccounts.push(newAccount);
  }
  writeAccountsStore(nextAccounts);

  const profile = buildSessionProfile(newAccount);
  saveStoredAuthSession(profile);
  return { profile };
}

export async function signInLocalAccount({ identifier, password, requestedRole = "Student" }) {
  const cleanId = (identifier || "").trim().toLowerCase();
  if (!cleanId || !password) {
    throw new Error("Please enter your email (or Roll No) and password.");
  }

  const accounts = readAccountsStore();
  const matched = accounts.find(
    (a) =>
      a.email?.toLowerCase() === cleanId ||
      String(a.rollNo || "").trim().toLowerCase() === cleanId
  );

  if (matched) {
    if (matched.passwordHash && matched.salt) {
      const candidateHash = await hashDemoPassword(password, matched.salt);
      if (candidateHash !== matched.passwordHash) {
        throw new Error("Incorrect password for this demo account. Use Forgot Password or Quick Demo Access.");
      }
    }
    const profile = buildSessionProfile(matched);
    saveStoredAuthSession(profile);
    return profile;
  }

  // Convenience demo fallback if the identifier belongs to a seeded/teacher-added Attendance Register student or Dr. Ananya Sharma
  const isFacultyRequested = requestedRole === "Faculty" || requestedRole === "Teacher";
  if (
    isFacultyRequested &&
    (cleanId === "ananya.sharma@unisphere.edu" || cleanId === "fac-cse-104")
  ) {
    const profile = getQuickDemoProfile("Faculty");
    saveStoredAuthSession(profile);
    return profile;
  }

  const rosterMatch = findMatchingRosterStudent({ email: cleanId, rollNo: cleanId });
  if (rosterMatch && !isFacultyRequested) {
    const profile = buildSessionProfile({
      name: rosterMatch.name,
      rollNo: rosterMatch.displayRollNo || String(rosterMatch.rollNo),
      email: rosterMatch.email || cleanId,
      primaryClassId: rosterMatch.classId,
      role: "Student"
    });
    saveStoredAuthSession(profile);
    return profile;
  }

  // First-time local demo login: register hashed credentials dynamically for seamless viva demonstration
  const registered = await registerLocalAccount({
    name: isFacultyRequested ? "Dr. Ananya Sharma" : cleanId.split("@")[0] || "Student",
    rollNoText: cleanId.includes("@") ? (isFacultyRequested ? "FAC-CSE-104" : "101") : identifier.trim(),
    email: cleanId.includes("@") ? cleanId : `${cleanId}@unisphere.edu`,
    password,
    role: isFacultyRequested ? "Faculty" : "Student"
  });
  return registered.profile;
}

export async function resetLocalAccountPassword(identifier, newPassword) {
  const cleanId = (identifier || "").trim().toLowerCase();
  if (!cleanId) throw new Error("Enter your registered email or Roll No.");
  if (!newPassword || newPassword.length < 6) {
    throw new Error("New password must be at least 6 characters.");
  }

  const accounts = readAccountsStore();
  const salt = generateSaltHex();
  const passwordHash = await hashDemoPassword(newPassword, salt);

  const idx = accounts.findIndex(
    (a) =>
      a.email?.toLowerCase() === cleanId ||
      String(a.rollNo || "").trim().toLowerCase() === cleanId
  );

  let targetAccount;
  if (idx >= 0) {
    targetAccount = { ...accounts[idx], salt, passwordHash, updatedAt: new Date().toISOString() };
    const next = [...accounts];
    next[idx] = targetAccount;
    writeAccountsStore(next);
  } else {
    targetAccount = {
      id: `acc-${Date.now()}`,
      name: cleanId.split("@")[0] || "UniSphere User",
      rollNo: cleanId.includes("@") ? "101" : identifier.trim(),
      email: cleanId.includes("@") ? cleanId : `${cleanId}@unisphere.edu`,
      role: "Student",
      primaryClassId: "CSE-A",
      salt,
      passwordHash,
      updatedAt: new Date().toISOString()
    };
    writeAccountsStore([...accounts, targetAccount]);
  }

  const profile = buildSessionProfile(targetAccount);
  saveStoredAuthSession(profile);
  return profile;
}

export function getQuickDemoProfile(role = "Student", customName) {
  const isFaculty = role === "Faculty" || role === "Teacher";
  if (isFaculty) {
    return buildSessionProfile({
      id: "fac-ananya",
      teacherId: "fac-ananya",
      name: customName || "Dr. Ananya Sharma",
      rollNo: "FAC-CSE-104",
      email: "ananya.sharma@unisphere.edu",
      department: "Computer Science & Engineering",
      semester: "Faculty • Associate Professor",
      subject: "Data Structures & Algorithms",
      role: "Faculty"
    });
  }

  return buildSessionProfile({
    id: 101,
    studentId: 101,
    name: customName || "Alex Sharma",
    rollNo: "101",
    email: "alex.sharma@unisphere.edu",
    department: "Computer Science & Engineering",
    semester: "4th Semester",
    primaryClassId: "CSE-A",
    role: "Student"
  });
}
