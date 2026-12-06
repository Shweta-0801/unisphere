import { loadFromStorage, saveToStorage } from "./storage";

export const NOTES_STORAGE_KEY = "unisphere_notes_v1";
export const NOTES_LOCKER_KEY = "unisphere_notes_locker_v1";
const FALLBACK_FILE_PREFIX = "unisphere_note_file_fallback_";

const DB_NAME = "unisphere_notes_files_db";
const DB_VERSION = 1;
const STORE_NAME = "files";

export const MAX_NOTE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_NOTE_EXTENSIONS = [".pdf", ".txt", ".md", ".doc", ".docx", ".ppt", ".pptx"];
export const ALLOWED_NOTE_MIME_TYPES = new Set([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation"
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

/**
 * Validate an uploaded note file for presence, non-empty size, max size, and allowed type.
 */
export function validateNoteFile(file) {
  if (!file) {
    return { valid: false, error: "Please select a study note file to upload (.pdf, .txt, .md, .doc, .docx, .ppt, .pptx)." };
  }

  const ext = getFileExtension(file.name);
  const mime = (file.type || "").toLowerCase();
  const hasAllowedExt = ALLOWED_NOTE_EXTENSIONS.includes(ext);
  const hasAllowedMime = mime ? ALLOWED_NOTE_MIME_TYPES.has(mime) : false;

  if (!hasAllowedExt && !hasAllowedMime) {
    return {
      valid: false,
      error: `Unsupported file type "${ext || mime || "unknown"}". Allowed formats: PDF, TXT, MD, DOC, DOCX, PPT, PPTX.`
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

/**
 * Validate upload form fields and attached file together.
 */
export function validateNoteUpload({ title, subject, pages, file }) {
  const errors = {};
  const cleanTitle = (title || "").trim();

  if (!cleanTitle) {
    errors.title = "Please enter a note title.";
  } else if (cleanTitle.length < 3) {
    errors.title = "Note title must be at least 3 characters.";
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

/**
 * Normalize verification status & metadata across seeded and stored notes.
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

  return {
    ...note,
    verificationStatus,
    verified: verificationStatus === VERIFICATION_STATUSES.VERIFIED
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

function readFileAsDataUrl(file) {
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
        `• Total Pages: ${metadata.pages}`,
        `• Topics Covered: ${metadata.topic || "Core Semester Revision"}`,
        `• Uploaded By: ${metadata.seller} (${metadata.sellerCollege})`
      ].join("\n"),
      highlight: "Click 'Download Notes' to save the full uploaded file to your device."
    }
  ];
}
