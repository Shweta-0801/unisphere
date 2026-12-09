/**
 * Canonical user identity helpers built on top of UniSphere's existing AuthContext profile.
 * Ensures ownership and user-scoped data never rely solely on display names.
 */

const GENERIC_FALLBACK_EMAILS = new Set([
  "student@unisphere.edu",
  "faculty@unisphere.edu"
]);

const GENERIC_FALLBACK_ROLLS = new Set([
  "2024-cse-042",
  "fac-cse-104"
]);

export function getCanonicalUserId(user) {
  if (!user || typeof user !== "object") return null;

  if (typeof user.userId === "string" && user.userId.trim()) {
    return user.userId.trim().toLowerCase();
  }

  if (typeof user.id === "string" && user.id.trim()) {
    return user.id.trim().toLowerCase();
  }

  const email = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
  const rollNo = typeof user.rollNo === "string" ? user.rollNo.trim().toLowerCase() : "";
  const role = typeof user.role === "string" && user.role.trim()
    ? user.role.trim().toLowerCase()
    : "student";
  const name = typeof user.name === "string" ? user.name.trim().toLowerCase() : "";

  if (email && !GENERIC_FALLBACK_EMAILS.has(email)) {
    return `email:${email}`;
  }

  if (rollNo && !GENERIC_FALLBACK_ROLLS.has(rollNo)) {
    return `${role}:roll:${rollNo}`;
  }

  if (rollNo || name || email) {
    return `${role}:${rollNo || email || "default"}:${name || "user"}`;
  }

  return null;
}

export function getUserDisplayName(user) {
  if (typeof user?.name === "string" && user.name.trim()) {
    return user.name.trim();
  }
  return "Student";
}

export function getUserInitials(name, fallback = "ST") {
  if (typeof name !== "string" || !name.trim()) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}
