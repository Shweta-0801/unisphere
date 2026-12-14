import { loadFromStorage, saveToStorage } from "./storage";
import {
  MARKETPLACE_CATEGORIES,
  SEMESTER_CURRICULUM,
  SEMESTER_LIST,
  TEACHER_RESOURCE_CATEGORIES
} from "../components/notes/notesData";

export const UNMAPPED_SEMESTER = "Unassigned";

export const NOTES_STORAGE_KEY = "unisphere_notes_v1";
export const NOTES_LOCKER_KEY = "unisphere_notes_locker_v1";
export const MARKETPLACE_PURCHASES_KEY = "unisphere_marketplace_purchases_v1";
export const MARKETPLACE_FAVOURITES_KEY = "unisphere_marketplace_favourites_v1";
export const MARKETPLACE_ORDERS_KEY = "unisphere_marketplace_demo_orders_v1";
const FALLBACK_FILE_PREFIX = "unisphere_note_file_fallback_";

const DB_NAME = "unisphere_notes_files_db";
const DB_VERSION = 1;
const STORE_NAME = "files";

export const MAX_NOTE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_COVER_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"];
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp"
]);
export const ALLOWED_NOTE_EXTENSIONS = [
  ".pdf",
  ".txt",
  ".md",
  ".doc",
  ".docx",
  ".ppt",
  ".pptx",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp"
];
export const ALLOWED_NOTE_MIME_TYPES = new Set([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp"
]);

export const VERIFICATION_STATUSES = {
  PENDING: "Pending",
  VERIFIED: "Verified",
  REJECTED: "Rejected"
};

export function canUserVerifyNotes(user) {
  return user?.role === "Faculty" || user?.role === "Teacher";
}

export function formatFileSize(bytes) {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function getFileExtension(fileName = "") {
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : "";
}

export function isImageFile(fileName = "", mimeType = "") {
  const ext = getFileExtension(fileName);
  const mime = (mimeType || "").toLowerCase();
  return ALLOWED_IMAGE_EXTENSIONS.includes(ext) || ALLOWED_IMAGE_MIME_TYPES.has(mime);
}

/**
 * Validate an uploaded note file for presence, non-empty size, max size, and allowed type.
 */
export function validateNoteFile(file) {
  if (!file) {
    return {
      valid: false,
      error: "Please select a study file to upload (PDF, PPT/PPTX, DOC/DOCX, TXT, MD, or Image)."
    };
  }

  const ext = getFileExtension(file.name);
  const mime = (file.type || "").toLowerCase();
  const hasAllowedExt = ALLOWED_NOTE_EXTENSIONS.includes(ext);
  const hasAllowedMime = mime ? ALLOWED_NOTE_MIME_TYPES.has(mime) : false;

  if (!hasAllowedExt && !hasAllowedMime) {
    return {
      valid: false,
      error: `Unsupported file type "${ext || mime || "unknown"}". Allowed: PDF, PPT, PPTX, DOC, DOCX, TXT, MD, PNG, JPG, JPEG, WEBP.`
    };
  }

  if (typeof file.size !== "number" || file.size <= 0) {
    return {
      valid: false,
      error: "The selected file is empty (0 bytes). Please upload a non-empty file."
    };
  }

  if (file.size > MAX_NOTE_FILE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatFileSize(file.size)}) exceeds the maximum limit of ${formatFileSize(MAX_NOTE_FILE_BYTES)}.`
    };
  }

  return { valid: true, error: "" };
}

export function validateCoverImage(file) {
  if (!file) return { valid: true, error: "" };

  const ext = getFileExtension(file.name);
  const mime = (file.type || "").toLowerCase();
  const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.includes(ext);
  const hasAllowedMime = mime ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : false;

  if (!hasAllowedExt && !hasAllowedMime) {
    return {
      valid: false,
      error: `Unsupported cover image format "${ext || mime}". Use PNG, JPG, JPEG, or WEBP.`
    };
  }

  if (typeof file.size !== "number" || file.size <= 0) {
    return { valid: false, error: "Selected cover image is empty (0 bytes)." };
  }

  if (file.size > MAX_COVER_IMAGE_BYTES) {
    return {
      valid: false,
      error: `Cover image (${formatFileSize(file.size)}) exceeds ${formatFileSize(MAX_COVER_IMAGE_BYTES)}.`
    };
  }

  return { valid: true, error: "" };
}

export function parseSemesterLabel(rawSemester) {
  if (!rawSemester) return null;
  const text = String(rawSemester).trim();
  if (!text) return null;

  // Match explicit digit 1..8 (e.g. "3rd Semester", "4th Sem", "Semester 2", "7th/8th Semester")
  const digitMatch = text.match(/\b([1-8])(?:st|nd|rd|th)?\b/i);
  if (digitMatch) {
    return `Semester ${digitMatch[1]}`;
  }

  // Match Roman numerals (e.g. "Semester III")
  const romanMap = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
  const romanMatch = text.match(/\b(VIII|VII|VI|IV|V|III|II|I)\b/i);
  if (romanMatch) {
    const num = romanMap[romanMatch[1].toUpperCase()];
    if (num) return `Semester ${num}`;
  }

  return null;
}

export function detectUserSemester(user) {
  const parsed = parseSemesterLabel(user?.semester);
  if (parsed && SEMESTER_LIST.includes(parsed)) {
    return { semester: parsed, isDetectedFromProfile: true };
  }
  return { semester: "Semester 4", isDetectedFromProfile: false };
}

export function inferSemesterFromSubject(subject) {
  const clean = (subject || "").trim().toLowerCase();
  if (!clean) return null;

  const matchedSemesters = [];
  for (const [sem, subjects] of Object.entries(SEMESTER_CURRICULUM)) {
    if (subjects.some((s) => s.name.toLowerCase() === clean)) {
      matchedSemesters.push(sem);
    }
  }

  return matchedSemesters.length === 1 ? matchedSemesters[0] : null;
}

export function getSubjectsForSemester(semester, notes = []) {
  const normalizedNotes = (notes || []).map(normalizeNoteRecord);

  if (semester === UNMAPPED_SEMESTER) {
    const unmapped = normalizedNotes.filter((n) => n.semester === UNMAPPED_SEMESTER);
    const bySubj = new Map();
    unmapped.forEach((n) => {
      const key = n.subject || "General";
      if (!bySubj.has(key)) {
        bySubj.set(key, {
          code: "LEGACY",
          name: key,
          icon: "📁",
          description: "Notes without an assigned curriculum semester."
        });
      }
    });
    return Array.from(bySubj.values()).map((subj) => {
      const matching = unmapped.filter((n) => n.subject === subj.name);
      return {
        ...subj,
        totalCount: matching.length,
        verifiedCount: matching.filter((n) => n.verificationStatus === VERIFICATION_STATUSES.VERIFIED).length
      };
    });
  }

  const baseSubjects = SEMESTER_CURRICULUM[semester] || [];
  const subjectMap = new Map(baseSubjects.map((s) => [s.name.toLowerCase(), { ...s }]));

  // Include any legacy/custom subjects that belong to this semester in stored notes
  normalizedNotes.forEach((note) => {
    if (note.semester === semester && note.subject) {
      const key = note.subject.toLowerCase();
      if (!subjectMap.has(key)) {
        subjectMap.set(key, {
          code: "COURSE",
          name: note.subject,
          icon: "📘",
          description: `Uploaded study materials for ${note.subject}.`
        });
      }
    }
  });

  return Array.from(subjectMap.values()).map((subj) => {
    const matching = normalizedNotes.filter(
      (n) => n.semester === semester && (n.subject || "").toLowerCase() === subj.name.toLowerCase()
    );
    return {
      ...subj,
      totalCount: matching.length,
      verifiedCount: matching.filter((n) => n.verificationStatus === VERIFICATION_STATUSES.VERIFIED).length
    };
  });
}

export function formatUploadDate(rawDate) {
  if (!rawDate) return "Sep 15, 2026";
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

/**
 * Validate upload form fields and attached file together.
 */
export function validateNoteUpload({ title, semester, subject, pages, file }) {
  const errors = {};
  const cleanTitle = (title || "").trim();

  if (!cleanTitle) {
    errors.title = "Please enter a note title.";
  } else if (cleanTitle.length < 3) {
    errors.title = "Note title must be at least 3 characters.";
  }

  if (!semester || !SEMESTER_LIST.includes(parseSemesterLabel(semester))) {
    errors.semester = "Please select a valid semester.";
  }

  if (!subject || subject === "All Subjects") {
    errors.subject = "Please choose a valid subject.";
  }

  const pagesStr = String(pages ?? "").trim();
  const pagesNum = Number(pagesStr);
  if (!pagesStr || !/^\d+$/.test(pagesStr) || !Number.isInteger(pagesNum) || pagesNum < 1 || pagesNum > 500) {
    errors.pages = "Total pages must be a whole number between 1 and 500.";
  }

  const fileCheck = validateNoteFile(file);
  if (!fileCheck.valid) {
    errors.file = fileCheck.error;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}

export function getAllSubjectsList() {
  const seen = new Set();
  const list = [];
  Object.values(SEMESTER_CURRICULUM).forEach((arr) => {
    arr.forEach((subj) => {
      if (subj?.name && !seen.has(subj.name)) {
        seen.add(subj.name);
        list.push(subj.name);
      }
    });
  });
  return list.sort((a, b) => a.localeCompare(b));
}

export function calculateReviewsStats(reviewsList, fallbackRating = 0, fallbackCount = 0) {
  if (Array.isArray(reviewsList)) {
    if (reviewsList.length === 0) {
      return { rating: 0, count: 0 };
    }
    const total = reviewsList.reduce((acc, item) => acc + (Number(item.rating) || 0), 0);
    return {
      rating: Math.round((total / reviewsList.length) * 10) / 10,
      count: reviewsList.length
    };
  }
  return {
    rating: Number(fallbackRating) || 0,
    count: Number(fallbackCount) || 0
  };
}

/**
 * Validate Student Marketplace resource upload (unrestricted across all semesters, optional semester, Free/Paid pricing).
 */
export function validateMarketplaceUpload({
  title,
  description,
  subject,
  semester,
  category,
  pricingType,
  price,
  file,
  coverImage
}) {
  const errors = {};
  const cleanTitle = (title || "").trim();
  const cleanDescription = (description || "").trim();

  if (!cleanTitle || cleanTitle.length < 3) {
    errors.title = "Resource title must be at least 3 characters.";
  }

  if (!cleanDescription || cleanDescription.length < 8) {
    errors.description = "Please add a clear description (at least 8 characters).";
  }

  if (!subject || subject === "All Subjects") {
    errors.subject = "Please choose a subject.";
  }

  if (semester && String(semester).trim() !== "" && !SEMESTER_LIST.includes(parseSemesterLabel(semester))) {
    errors.semester = "Please choose a valid semester or leave it optional.";
  }

  if (!category || !MARKETPLACE_CATEGORIES.includes(category)) {
    errors.category = "Please select a valid resource category.";
  }

  if (pricingType === "paid") {
    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice <= 0 || numPrice > 9999) {
      errors.price = "Paid notes must have a positive price between ₹1 and ₹9,999.";
    }
  }

  const fileCheck = validateNoteFile(file);
  if (!fileCheck.valid) {
    errors.file = fileCheck.error;
  }

  if (coverImage) {
    const imgCheck = validateCoverImage(coverImage);
    if (!imgCheck.valid) {
      errors.coverImage = imgCheck.error;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}

/**
 * Normalize verification status, pricing, category, reviews stats & metadata across seeded and stored notes.
 */
export function normalizeNoteRecord(note) {
  const rawStatus = note.verificationStatus;
  const verificationStatus =
    rawStatus === VERIFICATION_STATUSES.VERIFIED ||
    rawStatus === VERIFICATION_STATUSES.PENDING ||
    rawStatus === VERIFICATION_STATUSES.REJECTED
      ? rawStatus
      : note.verified
      ? VERIFICATION_STATUSES.VERIFIED
      : VERIFICATION_STATUSES.PENDING;

  const isExplicitlyOptional = note.semester === "" || note.semester === null || note.semester === "Optional";
  const parsedSem = parseSemesterLabel(note.semester);
  const inferredSem = !isExplicitlyOptional && !parsedSem ? inferSemesterFromSubject(note.subject) : null;
  const canonicalSemester = isExplicitlyOptional ? "" : parsedSem || inferredSem || "";

  const noteId = String(note.noteId ?? note.id);
  const uploadedBy = note.uploadedBy || note.seller || "Student";
  const uploadDate =
    note.uploadDate ||
    (note.createdAt ? new Date(note.createdAt).toISOString() : "2026-03-15T00:00:00.000Z");

  const reviewsList = Array.isArray(note.reviewsList) ? note.reviewsList : [];
  const stats = calculateReviewsStats(reviewsList, note.rating, note.reviews);
  const numericPrice = Math.max(0, Number(note.price) || 0);
  const ext = note.fileName ? getFileExtension(note.fileName).replace(".", "").toUpperCase() : "";

  return {
    ...note,
    noteId,
    semester: canonicalSemester,
    category: note.category || "Digital Notes",
    uploadedBy,
    seller: note.seller || uploadedBy,
    uploadDate,
    price: numericPrice,
    reviewsList,
    rating: stats.rating,
    reviews: stats.count,
    verificationStatus,
    verified: verificationStatus === VERIFICATION_STATUSES.VERIFIED,
    fileName: note.fileName || null,
    fileType: note.fileType || (note.fileName ? "application/octet-stream" : "text/plain"),
    fileFormat: note.fileFormat || ext || "PDF",
    fileSize: typeof note.fileSize === "number" ? note.fileSize : null,
    fileSizeLabel: note.fileSizeLabel || (typeof note.fileSize === "number" ? formatFileSize(note.fileSize) : "2.10 MB"),
    coverImage: note.coverImage || null
  };
}

export function loadStoredNotes(fallbackNotes) {
  const stored = loadFromStorage(NOTES_STORAGE_KEY, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    return fallbackNotes.map(normalizeNoteRecord);
  }
  return stored.map(normalizeNoteRecord);
}

export function saveStoredNotes(notes) {
  const normalized = (notes || []).map(normalizeNoteRecord);
  saveToStorage(NOTES_STORAGE_KEY, normalized);
}

export function loadLockerNoteIds(fallbackIds = [1]) {
  const saved = loadFromStorage(NOTES_LOCKER_KEY, fallbackIds);
  if (!Array.isArray(saved)) return new Set(fallbackIds);
  return new Set(saved);
}

export function saveLockerNoteIds(idSet) {
  saveToStorage(NOTES_LOCKER_KEY, Array.from(idSet));
}

// ============================================================================
// IndexedDB Binary File Persistence (with safe localStorage fallback)
// ============================================================================

function openFilesDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "fileKey" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Failed to open IndexedDB"));
  });
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = String(dataUrl).split(",");
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function saveNoteFileBlob(fileKey, file) {
  try {
    const db = await openFilesDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({
        fileKey,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        blob: file
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Failed to store file in IndexedDB"));
    });
    db.close();
    return { storedIn: "indexeddb" };
  } catch (err) {
    // Fallback for environments without IndexedDB (small files <= 1.5 MB)
    if (file.size <= 1.5 * 1024 * 1024) {
      const dataUrl = await readFileAsDataUrl(file);
      saveToStorage(`${FALLBACK_FILE_PREFIX}${fileKey}`, {
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        dataUrl
      });
      return { storedIn: "localStorage" };
    }
    throw err;
  }
}

export async function getNoteFileBlob(fileKey) {
  if (!fileKey) return null;

  try {
    const db = await openFilesDb();
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(fileKey);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error("Failed to read file from IndexedDB"));
    });
    db.close();
    if (record && record.blob) {
      return {
        blob: record.blob,
        fileName: record.fileName,
        mimeType: record.mimeType
      };
    }
  } catch {
    // Try fallback below
  }

  const fallback = loadFromStorage(`${FALLBACK_FILE_PREFIX}${fileKey}`, null);
  if (fallback && fallback.dataUrl) {
    return {
      blob: dataUrlToBlob(fallback.dataUrl),
      fileName: fallback.fileName,
      mimeType: fallback.mimeType
    };
  }

  return null;
}

/**
 * Build a genuine downloadable study pack file for pre-seeded repository notes
 * that do not have a user-uploaded binary attached.
 */
export function buildSeededNoteBlob(note) {
  const lines = [
    `UNISPHERE ACADEMIC NOTES REPOSITORY`,
    `============================================================`,
    `Title: ${note.title}`,
    `Subject: ${note.subject}`,
    `Semester / Course: ${note.semester || "N/A"} (${note.course || "B.Tech"})`,
    `Contributor: ${note.seller || "Campus Peer"} (${note.sellerCollege || "UniSphere"})`,
    `Verification Status: ${note.verificationStatus || "Verified"}`,
    `Topics: ${note.topic || "General Revision"}`,
    ``,
    `Description:`,
    `${note.description || ""}`,
    ``,
    `------------------------------------------------------------`,
    `STUDY CONTENT`,
    `------------------------------------------------------------`,
    ""
  ];

  (note.previewPages || []).forEach((pg, idx) => {
    lines.push(`[Page ${pg.docPage || pg.pageNumber || idx + 1}] ${pg.title}`);
    lines.push(pg.content || "");
    if (pg.highlight) {
      lines.push(`Exam Tip: ${pg.highlight}`);
    }
    lines.push("");
  });

  return new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
}

export function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "unisphere-notes.txt";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Extract readable preview pages for text/markdown uploads or structured metadata for binary documents.
 */
export async function buildPreviewPagesForUpload(file, metadata) {
  const ext = getFileExtension(file.name);
  const isTextLike = ext === ".txt" || ext === ".md" || (file.type || "").startsWith("text/");

  if (isImageFile(file.name, file.type)) {
    try {
      const imageDataUrl = file.size <= MAX_COVER_IMAGE_BYTES ? await readFileAsDataUrl(file) : null;
      return [
        {
          pageNumber: 1,
          docPage: 1,
          label: "Image Preview",
          title: `${metadata.subject}: ${metadata.title}`,
          isImage: true,
          imageDataUrl,
          content: `• Image File: ${file.name} (${formatFileSize(file.size)})\n• Uploaded By: ${metadata.seller || metadata.facultyName || "Contributor"}`,
          highlight: metadata.description || "Use Download to save full resolution image."
        }
      ];
    } catch {
      // Fallback below
    }
  }

  if (isTextLike && typeof file.text === "function") {
    try {
      const rawText = (await file.text()).trim();
      if (rawText) {
        const chunkSize = 750;
        const pages = [];
        for (let i = 0; i < rawText.length && pages.length < 6; i += chunkSize) {
          const pageIndex = pages.length + 1;
          pages.push({
            pageNumber: pageIndex,
            docPage: pageIndex,
            label: `Page ${pageIndex}`,
            title: `${metadata.subject}: Section ${pageIndex}`,
            content: rawText.slice(i, i + chunkSize),
            highlight: `Extracted from uploaded file: ${file.name}`
          });
        }
        return pages;
      }
    } catch {
      // Fallback to metadata preview below
    }
  }

  return [
    {
      pageNumber: 1,
      docPage: 1,
      label: "Document Summary",
      title: `${metadata.subject}: ${metadata.title}`,
      content: [
        `• Attached File: ${file.name}`,
        `• File Size: ${formatFileSize(file.size)}`,
        `• Format: ${ext.replace(".", "").toUpperCase() || "DOCUMENT"}`,
        metadata.pages ? `• Total Pages: ${metadata.pages}` : null,
        metadata.category ? `• Category: ${metadata.category}` : null,
        `• Topics Covered: ${metadata.topic || metadata.description || "Core Semester Revision"}`,
        `• Uploaded By: ${metadata.seller || metadata.facultyName || "Contributor"}${metadata.sellerCollege ? ` (${metadata.sellerCollege})` : ""}`
      ]
        .filter(Boolean)
        .join("\n"),
      highlight: "Click 'Download' to save the full uploaded file to your device."
    }
  ];
}

// ============================================================================
// MARKETPLACE PURCHASES, FAVOURITES & REVIEW VALIDATION
// ============================================================================

export function loadMarketplacePurchases(user) {
  const userKey = getStudentUserKey(user);
  const stored = loadFromStorage(MARKETPLACE_PURCHASES_KEY, {});
  const list = stored && Array.isArray(stored[userKey]) ? stored[userKey] : [];
  return new Set(list.map(String));
}

export function saveMarketplacePurchases(user, idSet) {
  const userKey = getStudentUserKey(user);
  const stored = loadFromStorage(MARKETPLACE_PURCHASES_KEY, {});
  const next = stored && typeof stored === "object" && !Array.isArray(stored) ? { ...stored } : {};
  next[userKey] = Array.from(idSet).map(String);
  saveToStorage(MARKETPLACE_PURCHASES_KEY, next);
}

/**
 * Frontend-only payment-demo records. These are not payment verification and
 * must be replaced by backend-created/verified Razorpay orders before launch.
 */
export function loadMarketplaceOrders(user) {
  const userKey = getStudentUserKey(user);
  const stored = loadFromStorage(MARKETPLACE_ORDERS_KEY, {});
  return stored && Array.isArray(stored[userKey]) ? stored[userKey] : [];
}

export function saveMarketplaceOrders(user, orders) {
  const userKey = getStudentUserKey(user);
  const stored = loadFromStorage(MARKETPLACE_ORDERS_KEY, {});
  const next = stored && typeof stored === "object" && !Array.isArray(stored) ? { ...stored } : {};
  next[userKey] = Array.isArray(orders) ? orders : [];
  saveToStorage(MARKETPLACE_ORDERS_KEY, next);
}

export function loadMarketplaceFavourites(user) {
  const userKey = getStudentUserKey(user);
  const stored = loadFromStorage(MARKETPLACE_FAVOURITES_KEY, {});
  const list = stored && Array.isArray(stored[userKey]) ? stored[userKey] : [];
  return new Set(list.map(String));
}

export function saveMarketplaceFavourites(user, idSet) {
  const userKey = getStudentUserKey(user);
  const stored = loadFromStorage(MARKETPLACE_FAVOURITES_KEY, {});
  const next = stored && typeof stored === "object" && !Array.isArray(stored) ? { ...stored } : {};
  next[userKey] = Array.from(idSet).map(String);
  saveToStorage(MARKETPLACE_FAVOURITES_KEY, next);
}

export function hasUserPurchasedOrAccessed(note, user, purchasesSet, downloadedSet) {
  if (!note || !user) return false;
  const id = String(note.id);
  const isPaid = Number(note.price) > 0;
  if (isPaid) {
    return Boolean(purchasesSet?.has(id));
  }
  return Boolean(purchasesSet?.has(id) || downloadedSet?.has(id));
}

export function hasUserReviewedNote(note, user) {
  if (!note || !user) return false;
  const userKey = getStudentUserKey(user);
  return Array.isArray(note.reviewsList) && note.reviewsList.some((r) => r.userKey === userKey);
}

export function validateAndCreateReview({ rating, comment, note, user, hasAccess }) {
  if (!hasAccess) {
    return {
      isValid: false,
      error:
        Number(note?.price) > 0
          ? "Only verified buyers who purchased this paid note can submit a review."
          : "Access or download this free resource first to leave a verified review."
    };
  }

  if (hasUserReviewedNote(note, user)) {
    return {
      isValid: false,
      error: "You have already submitted a review for this resource."
    };
  }

  const numRating = Number(rating);
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    return { isValid: false, error: "Please select a star rating from 1 to 5." };
  }

  const cleanComment = (comment || "").trim();
  if (cleanComment.length < 3) {
    return { isValid: false, error: "Please write a brief review (at least 3 characters)." };
  }

  const review = {
    id: `rev-${Date.now()}`,
    userKey: getStudentUserKey(user),
    userName: user?.name || "UniSphere Student",
    rating: numRating,
    comment: cleanComment,
    createdAt: new Date().toISOString().slice(0, 10),
    verifiedPurchase: true
  };

  return { isValid: true, error: "", review };
}

export function validateTeacherResourceUpload({
  title,
  description,
  category,
  semester,
  subject,
  dueDate,
  file
}) {
  const errors = {};
  if (!(title || "").trim() || title.trim().length < 3) {
    errors.title = "Resource title must be at least 3 characters.";
  }
  if (!(description || "").trim() || description.trim().length < 5) {
    errors.description = "Please add a concise description.";
  }
  if (!category || !TEACHER_RESOURCE_CATEGORIES.includes(category)) {
    errors.category = "Please select a teacher resource category.";
  }
  if (!semester || !SEMESTER_LIST.includes(parseSemesterLabel(semester))) {
    errors.semester = "Please select a valid semester.";
  }
  if (!subject) {
    errors.subject = "Please choose a subject.";
  }
  if (category === "Assignments") {
    if (!dueDate) {
      errors.dueDate = "Assignment due date is required.";
    }
  }
  const fileCheck = validateNoteFile(file);
  if (!fileCheck.valid) {
    errors.file = fileCheck.error;
  }
  return { isValid: Object.keys(errors).length === 0, errors };
}

// ============================================================================
// TEACHER CORNER & MY LEARNING SPACE PERSISTENCE + VALIDATION HELPERS
// ============================================================================

export const FACULTY_MATERIALS_KEY = "unisphere_teacher_corner_materials_v1";
export const FACULTY_ASSIGNMENTS_KEY = "unisphere_teacher_corner_assignments_v1";
export const FACULTY_RESOURCES_KEY = "unisphere_teacher_corner_resources_v1";
export const FACULTY_LOCKER_KEY = "unisphere_teacher_corner_locker_v1";
export const LEARNING_NOTES_KEY = "unisphere_learning_space_notes_v1";

export function loadFacultyMaterials(fallback) {
  const stored = loadFromStorage(FACULTY_MATERIALS_KEY, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : fallback;
}

export function saveFacultyMaterials(items) {
  saveToStorage(FACULTY_MATERIALS_KEY, items || []);
}

export function loadFacultyAssignments(fallback) {
  const stored = loadFromStorage(FACULTY_ASSIGNMENTS_KEY, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : fallback;
}

export function saveFacultyAssignments(items) {
  saveToStorage(FACULTY_ASSIGNMENTS_KEY, items || []);
}

export function loadAdditionalResources(fallback) {
  const stored = loadFromStorage(FACULTY_RESOURCES_KEY, null);
  return Array.isArray(stored) && stored.length > 0 ? stored : fallback;
}

export function saveAdditionalResources(items) {
  saveToStorage(FACULTY_RESOURCES_KEY, items || []);
}

export function loadFacultyLockerIds() {
  const saved = loadFromStorage(FACULTY_LOCKER_KEY, []);
  return new Set(Array.isArray(saved) ? saved : []);
}

export function saveFacultyLockerIds(idSet) {
  saveToStorage(FACULTY_LOCKER_KEY, Array.from(idSet));
}

export function loadLearningSpaceNotes() {
  const saved = loadFromStorage(LEARNING_NOTES_KEY, []);
  return Array.isArray(saved) ? saved : [];
}

export function saveLearningSpaceNotes(items) {
  saveToStorage(LEARNING_NOTES_KEY, items || []);
}

export function getTeacherSubjectsForSemester(
  semester,
  materials = [],
  assignments = [],
  resources = []
) {
  const baseSubjects = SEMESTER_CURRICULUM[semester] || [];
  const subjectMap = new Map(baseSubjects.map((s) => [s.name.toLowerCase(), { ...s }]));

  const registerExtra = (item) => {
    if (item?.semester === semester && item?.subject) {
      const key = item.subject.toLowerCase();
      if (!subjectMap.has(key)) {
        subjectMap.set(key, {
          code: "FAC",
          name: item.subject,
          icon: "📘",
          description: `Faculty resources & coursework for ${item.subject}.`
        });
      }
    }
  };

  materials.forEach(registerExtra);
  assignments.forEach(registerExtra);
  resources.forEach(registerExtra);

  return Array.from(subjectMap.values()).map((subj) => {
    const key = subj.name.toLowerCase();
    const matCount = materials.filter(
      (m) => m.semester === semester && (m.subject || "").toLowerCase() === key
    ).length;
    const asgCount = assignments.filter(
      (a) => a.semester === semester && (a.subject || "").toLowerCase() === key
    ).length;
    const resCount = resources.filter(
      (r) => r.semester === semester && (r.subject || "").toLowerCase() === key
    ).length;

    return {
      ...subj,
      totalCount: matCount + asgCount + resCount,
      verifiedCount: asgCount,
      materialCount: matCount,
      assignmentCount: asgCount,
      resourceCount: resCount
    };
  });
}

export function getStudentUserKey(user) {
  const raw = user?.rollNo || user?.email || user?.name || "student";
  return String(raw).trim().toLowerCase();
}

export function getStudentAssignmentStatus(assignment, user) {
  const studentKey = getStudentUserKey(user);
  const submission = assignment?.submissions?.[studentKey] || null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let daysUntilDue = null;
  if (assignment?.dueDate) {
    const parts = String(assignment.dueDate).split("-").map(Number);
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      const due = new Date(parts[0], parts[1] - 1, parts[2]);
      due.setHours(0, 0, 0, 0);
      daysUntilDue = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    }
  }

  if (submission) {
    return {
      status: "Submitted",
      isUpcoming: false,
      daysUntilDue,
      submission
    };
  }

  if (daysUntilDue !== null && daysUntilDue < 0) {
    return {
      status: "Overdue",
      isUpcoming: false,
      daysUntilDue,
      submission: null
    };
  }

  return {
    status: "Pending",
    isUpcoming: daysUntilDue !== null && daysUntilDue >= 0 && daysUntilDue <= 3,
    daysUntilDue,
    submission: null
  };
}

export function validateFacultyMaterialUpload({ title, semester, subject, file }) {
  const errors = {};
  const cleanTitle = (title || "").trim();
  if (!cleanTitle || cleanTitle.length < 3) {
    errors.title = "Resource title must be at least 3 characters.";
  }
  if (!semester || !SEMESTER_LIST.includes(parseSemesterLabel(semester))) {
    errors.semester = "Please select a valid semester.";
  }
  if (!subject) {
    errors.subject = "Please choose a subject.";
  }
  const fileCheck = validateNoteFile(file);
  if (!fileCheck.valid) {
    errors.file = fileCheck.error;
  }
  return { isValid: Object.keys(errors).length === 0, errors };
}

export function validateFacultyAssignmentUpload({
  title,
  semester,
  subject,
  description,
  assignedDate,
  dueDate,
  submissionInstructions,
  file
}) {
  const errors = {};
  if (!(title || "").trim() || title.trim().length < 3) {
    errors.title = "Assignment title must be at least 3 characters.";
  }
  if (!semester || !SEMESTER_LIST.includes(parseSemesterLabel(semester))) {
    errors.semester = "Please select a valid semester.";
  }
  if (!subject) {
    errors.subject = "Please choose a subject.";
  }
  if (!(description || "").trim()) {
    errors.description = "Please provide an assignment description.";
  }
  if (!assignedDate) {
    errors.assignedDate = "Assigned date is required.";
  }
  if (!dueDate) {
    errors.dueDate = "Due date is required.";
  } else if (assignedDate && dueDate < assignedDate) {
    errors.dueDate = "Due date cannot be earlier than assigned date.";
  }
  if (!(submissionInstructions || "").trim()) {
    errors.submissionInstructions = "Please provide submission instructions.";
  }
  const fileCheck = validateNoteFile(file);
  if (!fileCheck.valid) {
    errors.file = fileCheck.error;
  }
  return { isValid: Object.keys(errors).length === 0, errors };
}

export function validateAdditionalResourceUpload({
  title,
  category,
  semester,
  subject,
  description,
  file
}) {
  const errors = {};
  if (!(title || "").trim() || title.trim().length < 3) {
    errors.title = "Title must be at least 3 characters.";
  }
  if (!category) {
    errors.category = "Please choose a resource category.";
  }
  if (!semester || !SEMESTER_LIST.includes(parseSemesterLabel(semester))) {
    errors.semester = "Please select a valid semester.";
  }
  if (!subject) {
    errors.subject = "Please choose a subject.";
  }
  if (!(description || "").trim()) {
    errors.description = "Please enter details or a brief description.";
  }
  if (category !== "Faculty Announcements" || file) {
    const fileCheck = validateNoteFile(file);
    if (!fileCheck.valid) {
      errors.file = fileCheck.error;
    }
  }
  return { isValid: Object.keys(errors).length === 0, errors };
}

export function buildFacultyResourceBlob(item, kind = "Faculty Resource") {
  const lines = [
    `UNISPHERE TEACHER CORNER — ${kind.toUpperCase()}`,
    `============================================================`,
    `Title: ${item.title}`,
    `Semester: ${item.semester}`,
    `Subject: ${item.subject}`,
    `Faculty: ${item.facultyName || "Course Faculty"}`,
    item.category ? `Category: ${item.category}` : null,
    item.uploadDate ? `Upload Date: ${formatUploadDate(item.uploadDate)}` : null,
    item.assignedDate ? `Assigned Date: ${item.assignedDate}` : null,
    item.dueDate ? `Due Date: ${item.dueDate}` : null,
    ``,
    `Description:`,
    `${item.description || ""}`,
    item.submissionInstructions ? `\nSubmission Instructions:\n${item.submissionInstructions}` : null,
    ``
  ].filter((l) => l !== null);

  (item.previewPages || []).forEach((pg, idx) => {
    lines.push(`[Section ${idx + 1}] ${pg.title}`);
    lines.push(pg.content || "");
    if (pg.highlight) lines.push(`Note: ${pg.highlight}`);
    lines.push("");
  });

  return new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
}
