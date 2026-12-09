/**
 * Client-side Lost & Found persistence, user isolation, and reward ledger service.
 * Keeps report ownership, points, and voucher redemptions isolated per canonical userId.
 */

export const REPORTS_STORAGE_KEY = "unisphere_lostfound_reports";
export const USER_LEDGER_PREFIX = "unisphere_lostfound_ledger_";
export const POINTS_PER_RESOLUTION = 100;
export const REWARD_COST_POINTS = 1000;
export const REPORT_EXPIRY_MS = 3 * 60 * 60 * 1000;
export const REWARD_VALIDITY_MS = 24 * 60 * 60 * 1000;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2MB safe localStorage limit

export const DEFAULT_REPORTS = [
  {
    id: "rep-1",
    type: "lost",
    itemName: "Casio Scientific Calculator",
    description: "Black Casio fx-991EX calculator with blue sticker on the back. Left on desk row 4.",
    location: "Turing Block",
    markerNote: "Reported missing in Turing Block Room 204",
    photo: null,
    createdAt: Date.now() - 1.2 * 60 * 60 * 1000,
    status: "active",
    reportedBy: "Aanvi Palia",
    reporterId: "sample:aanvi.palia",
    reporterRollNo: "2024-CSE-019",
    pointsAwarded: false,
  },
  {
    id: "rep-2",
    type: "found",
    itemName: "Stainless Steel Water Bottle",
    description: "Silver Milton 750ml insulated bottle found on study desk.",
    location: "Library",
    markerNote: "Found near Library 1st Floor Study Hall",
    photo: null,
    createdAt: Date.now() - 0.8 * 60 * 60 * 1000,
    status: "active",
    reportedBy: "Aanvi Palia",
    reporterId: "sample:aanvi.palia",
    reporterRollNo: "2024-CSE-019",
    pointsAwarded: false,
  },
  {
    id: "rep-3",
    type: "lost",
    itemName: "College ID Card & Lanyard",
    description: "Blue UniSphere lanyard with CSE student RFID pass.",
    location: "Cafeteria",
    markerNote: "Lost near counter 2 during lunch hour",
    photo: null,
    createdAt: Date.now() - 2.1 * 60 * 60 * 1000,
    status: "active",
    reportedBy: "Rohan Sharma",
    reporterId: "sample:rohan.sharma",
    reporterRollNo: "2024-CSE-089",
    pointsAwarded: false,
  },
  {
    id: "rep-4",
    type: "found",
    itemName: "Black Leather Wallet",
    description: "Black wallet containing student bus pass and metro card.",
    location: "Academic Block",
    markerNote: "Returned to owner via Academic Office",
    photo: null,
    createdAt: Date.now() - 4.5 * 60 * 60 * 1000,
    status: "resolved",
    reportedBy: "Aanvi Palia",
    reporterId: "sample:aanvi.palia",
    reporterRollNo: "2024-CSE-019",
    pointsAwarded: true,
    receiverName: "Simran Kaur",
    receiverRollNo: "2024-CSE-112",
  },
];

export function getLedgerStorageKey(userId) {
  if (!userId) return null;
  return `${USER_LEDGER_PREFIX}${userId}`;
}

export function createEmptyLedger(userId) {
  return {
    userId: userId || null,
    points: 0,
    awardedReportIds: [],
    rewards: [],
  };
}

export function safeReadStorage(key, storage = globalThis?.localStorage) {
  try {
    if (!storage || !key) {
      return { ok: false, data: null, error: "Browser storage is unavailable." };
    }
    const raw = storage.getItem(key);
    if (raw === null) {
      return { ok: true, data: null, missing: true };
    }
    return { ok: true, data: JSON.parse(raw), missing: false };
  } catch {
    return { ok: false, data: null, error: "Saved data could not be read." };
  }
}

export function safeWriteStorage(key, value, storage = globalThis?.localStorage) {
  try {
    if (!storage || !key) {
      return { ok: false, error: "Browser storage is unavailable. Changes could not be saved." };
    }
    storage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    const isQuota = err && (err.name === "QuotaExceededError" || err.code === 22);
    return {
      ok: false,
      error: isQuota
        ? "Storage limit exceeded. Try removing large photos or clearing old browser data."
        : "Unable to save changes to browser storage.",
    };
  }
}

export function loadReports(storage = globalThis?.localStorage) {
  const result = safeReadStorage(REPORTS_STORAGE_KEY, storage);
  if (!result.ok) {
    return { ok: false, reports: [], error: result.error };
  }
  if (result.missing) {
    return { ok: true, reports: DEFAULT_REPORTS };
  }
  if (!Array.isArray(result.data)) {
    return { ok: false, reports: [], error: "Stored reports format is invalid." };
  }
  // Preserve every stored record (including any legacy records without reporterId)
  return { ok: true, reports: result.data };
}

export function saveReports(reports, storage = globalThis?.localStorage) {
  if (!Array.isArray(reports)) {
    return { ok: false, error: "Invalid report list." };
  }
  return safeWriteStorage(REPORTS_STORAGE_KEY, reports, storage);
}

export function loadUserLedger(userId, storage = globalThis?.localStorage) {
  const key = getLedgerStorageKey(userId);
  if (!key) {
    return { ok: false, ledger: createEmptyLedger(null), error: "User is not signed in." };
  }
  const result = safeReadStorage(key, storage);
  if (!result.ok) {
    return { ok: false, ledger: createEmptyLedger(userId), error: result.error };
  }
  if (result.missing || !result.data || typeof result.data !== "object") {
    return { ok: true, ledger: createEmptyLedger(userId) };
  }

  const parsed = result.data;
  const safePoints =
    typeof parsed.points === "number" && Number.isFinite(parsed.points) && parsed.points >= 0
      ? Math.floor(parsed.points)
      : 0;
  const safeAwardedIds = Array.isArray(parsed.awardedReportIds)
    ? parsed.awardedReportIds.filter((id) => typeof id === "string")
    : [];
  const safeRewards = Array.isArray(parsed.rewards)
    ? parsed.rewards.filter((r) => r && typeof r === "object" && (!r.userId || r.userId === userId))
    : [];

  return {
    ok: true,
    ledger: {
      userId,
      points: safePoints,
      awardedReportIds: safeAwardedIds,
      rewards: safeRewards,
    },
  };
}

export function saveUserLedger(userId, ledger, storage = globalThis?.localStorage) {
  const key = getLedgerStorageKey(userId);
  if (!key) {
    return { ok: false, error: "User is not signed in." };
  }
  const payload = {
    userId,
    points: Math.max(0, Math.floor(ledger.points || 0)),
    awardedReportIds: Array.isArray(ledger.awardedReportIds) ? ledger.awardedReportIds : [],
    rewards: Array.isArray(ledger.rewards) ? ledger.rewards : [],
  };
  return safeWriteStorage(key, payload, storage);
}

export function isReportOwnedByUser(report, userId) {
  if (!report || !userId) return false;
  return typeof report.reporterId === "string" && report.reporterId === userId;
}

export function getUserReports(reports, userId) {
  if (!Array.isArray(reports) || !userId) return [];
  return reports.filter((item) => isReportOwnedByUser(item, userId));
}

export function isReportExpired(item, referenceTime) {
  if (!item || typeof item.createdAt !== "number") return false;
  return referenceTime - item.createdAt > REPORT_EXPIRY_MS;
}

export function isRewardExpired(reward, referenceTime) {
  if (!reward || typeof reward.expiresAt !== "number") return false;
  return referenceTime > reward.expiresAt;
}

export function validateNewReport({ type, itemName, description, location }) {
  const fieldErrors = {};

  if (type !== "lost" && type !== "found") {
    fieldErrors.type = "Please select whether the item is lost or found.";
  }

  const trimmedName = typeof itemName === "string" ? itemName.trim() : "";
  if (!trimmedName) {
    fieldErrors.itemName = "Please enter the item name.";
  } else if (trimmedName.length < 2) {
    fieldErrors.itemName = "Item name must be at least 2 characters.";
  }

  const trimmedLocation = typeof location === "string" ? location.trim() : "";
  if (!trimmedLocation) {
    fieldErrors.location = "Please select a campus location.";
  }

  const trimmedDesc = typeof description === "string" ? description.trim() : "";
  if (!trimmedDesc) {
    fieldErrors.description = "Please enter an item description.";
  } else if (trimmedDesc.length < 5) {
    fieldErrors.description = "Description must be at least 5 characters.";
  }

  const valid = Object.keys(fieldErrors).length === 0;
  const summaryError = valid
    ? ""
    : fieldErrors.itemName || fieldErrors.location || fieldErrors.description || fieldErrors.type;

  return { valid, fieldErrors, summaryError };
}

export function createAndPersistReport({
  currentUser,
  userId,
  existingReports,
  formValues,
  now = Date.now(),
  storage = globalThis?.localStorage,
}) {
  if (!userId) {
    return {
      ok: false,
      fieldErrors: {},
      error: "You must be signed in to submit a report.",
    };
  }

  const validation = validateNewReport(formValues);
  if (!validation.valid) {
    return {
      ok: false,
      fieldErrors: validation.fieldErrors,
      error: validation.summaryError,
    };
  }

  const normalizedName = formValues.itemName.trim().toLowerCase();
  const normalizedLocation = formValues.location.trim().toLowerCase();
  const baseList = Array.isArray(existingReports) ? existingReports : [];

  // Prevent accidental duplicate submissions of the same active item by the same user within 60 seconds
  const duplicateRecent = baseList.find(
    (item) =>
      isReportOwnedByUser(item, userId) &&
      item.status === "active" &&
      item.type === formValues.type &&
      String(item.itemName || "").trim().toLowerCase() === normalizedName &&
      String(item.location || "").trim().toLowerCase() === normalizedLocation &&
      now - (item.createdAt || 0) < 60 * 1000
  );

  if (duplicateRecent) {
    return {
      ok: false,
      fieldErrors: {},
      error: "An identical active report was just submitted. Duplicate submission prevented.",
    };
  }

  const uniqueSuffix = Math.random().toString(36).slice(2, 6);
  const newReport = {
    id: `rep-${now.toString(36)}-${uniqueSuffix}`,
    type: formValues.type,
    itemName: formValues.itemName.trim(),
    description: formValues.description.trim(),
    location: formValues.location.trim(),
    markerNote: typeof formValues.markerNote === "string" ? formValues.markerNote.trim() : "",
    photo: formValues.photo || null,
    createdAt: now,
    status: "active",
    reportedBy: currentUser?.name || "Student",
    reporterId: userId,
    reporterRollNo: currentUser?.rollNumber || currentUser?.rollNo || "",
    pointsAwarded: false,
  };

  // Read latest reports from storage so updates from other tabs are not clobbered
  const latestLoad = loadReports(storage);
  const currentList = latestLoad.ok ? latestLoad.reports : baseList;
  const updatedReports = [newReport, ...currentList];

  const writeResult = saveReports(updatedReports, storage);
  if (!writeResult.ok) {
    return {
      ok: false,
      fieldErrors: {},
      error: writeResult.error,
    };
  }

  return {
    ok: true,
    report: newReport,
    reports: updatedReports,
  };
}

export function validateHandoverConfirmation({
  receiverName,
  receiverRollNo,
  receiverAcknowledged,
}) {
  const fieldErrors = {};

  if (!String(receiverName || "").trim()) {
    fieldErrors.receiverName = "Please enter the receiver student's name.";
  }
  if (!String(receiverRollNo || "").trim()) {
    fieldErrors.receiverRollNo = "Please enter the receiver's student roll / ID number.";
  }
  if (!receiverAcknowledged) {
    fieldErrors.receiverAcknowledged = "Please check the verification acknowledgment box.";
  }

  const valid = Object.keys(fieldErrors).length === 0;
  const summaryError = valid
    ? ""
    : fieldErrors.receiverName || fieldErrors.receiverRollNo || fieldErrors.receiverAcknowledged;

  return { valid, fieldErrors, summaryError };
}

export function resolveReportAndAwardPoints({
  reportId,
  currentUserId,
  receiverName,
  receiverRollNo,
  receiverNote,
  receiverAcknowledged,
  reports,
  now = Date.now(),
  storage = globalThis?.localStorage,
}) {
  if (!currentUserId) {
    return { ok: false, fieldErrors: {}, error: "You must be signed in to confirm handover." };
  }

  const validation = validateHandoverConfirmation({
    receiverName,
    receiverRollNo,
    receiverAcknowledged,
  });
  if (!validation.valid) {
    return {
      ok: false,
      fieldErrors: validation.fieldErrors,
      error: validation.summaryError,
    };
  }

  const latestLoad = loadReports(storage);
  const currentReports = latestLoad.ok
    ? latestLoad.reports
    : (Array.isArray(reports) ? reports : []);

  const target = currentReports.find((item) => item.id === reportId);
  if (!target) {
    return { ok: false, fieldErrors: {}, error: "Report record could not be found." };
  }

  if (!isReportOwnedByUser(target, currentUserId)) {
    return {
      ok: false,
      fieldErrors: {},
      error: "Only the user who submitted this report can confirm handover and claim points.",
    };
  }

  if (target.status === "resolved") {
    return {
      ok: false,
      fieldErrors: {},
      error: "This report has already been marked as resolved.",
    };
  }

  const ledgerLoad = loadUserLedger(currentUserId, storage);
  if (!ledgerLoad.ok) {
    return { ok: false, fieldErrors: {}, error: ledgerLoad.error };
  }

  const currentLedger = ledgerLoad.ledger;
  const alreadyAwarded =
    Boolean(target.pointsAwarded) || currentLedger.awardedReportIds.includes(reportId);
  const awardedPoints = alreadyAwarded ? 0 : POINTS_PER_RESOLUTION;

  const updatedReport = {
    ...target,
    status: "resolved",
    pointsAwarded: true,
    receiverName: receiverName.trim(),
    receiverRollNo: receiverRollNo.trim(),
    handoverNote: String(receiverNote || "").trim() || "Item verified and handed over successfully.",
    resolvedAt: now,
    resolvedById: currentUserId,
  };

  const updatedReports = currentReports.map((item) =>
    item.id === reportId ? updatedReport : item
  );

  // Persist report resolution first
  const reportSave = saveReports(updatedReports, storage);
  if (!reportSave.ok) {
    return { ok: false, fieldErrors: {}, error: reportSave.error };
  }

  let nextLedger = currentLedger;
  if (awardedPoints > 0) {
    nextLedger = {
      ...currentLedger,
      points: currentLedger.points + awardedPoints,
      awardedReportIds: [...currentLedger.awardedReportIds, reportId],
    };

    const ledgerSave = saveUserLedger(currentUserId, nextLedger, storage);
    if (!ledgerSave.ok) {
      // Roll back report update so no partial state occurs
      saveReports(currentReports, storage);
      return {
        ok: false,
        fieldErrors: {},
        error: `${ledgerSave.error} Report status was not changed.`,
      };
    }
  }

  return {
    ok: true,
    reports: updatedReports,
    updatedReport,
    ledger: nextLedger,
    awardedPoints,
  };
}

export function redeemVoucherReward({
  currentUserId,
  now = Date.now(),
  storage = globalThis?.localStorage,
}) {
  if (!currentUserId) {
    return { ok: false, error: "You must be signed in to redeem a reward." };
  }

  const ledgerLoad = loadUserLedger(currentUserId, storage);
  if (!ledgerLoad.ok) {
    return {
      ok: false,
      error: ledgerLoad.error || "Unable to verify your current point balance.",
      ledger: ledgerLoad.ledger,
    };
  }

  const currentLedger = ledgerLoad.ledger;
  if (currentLedger.points < REWARD_COST_POINTS) {
    return {
      ok: false,
      error: `Insufficient points. You have ${currentLedger.points} points and need ${REWARD_COST_POINTS} points to redeem this voucher.`,
      ledger: currentLedger,
    };
  }

  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const codeNum = String(Math.floor(1000 + Math.random() * 9000));
  const newReward = {
    id: `rew-${now.toString(36)}-${suffix}`,
    userId: currentUserId,
    outlet: "Campus Food Court & Cafe",
    discount: "25% OFF Meal Voucher (Max ₹100)",
    voucherCode: `UNIS-FOOD-${codeNum}`,
    pointsSpent: REWARD_COST_POINTS,
    issuedAt: now,
    expiresAt: now + REWARD_VALIDITY_MS,
    validityHours: 24,
  };

  const nextLedger = {
    ...currentLedger,
    points: currentLedger.points - REWARD_COST_POINTS,
    rewards: [newReward, ...currentLedger.rewards],
  };

  const saveResult = saveUserLedger(currentUserId, nextLedger, storage);
  if (!saveResult.ok) {
    return {
      ok: false,
      error: `${saveResult.error} Your points were not deducted.`,
      ledger: currentLedger,
    };
  }

  return {
    ok: true,
    reward: newReward,
    ledger: nextLedger,
  };
}
