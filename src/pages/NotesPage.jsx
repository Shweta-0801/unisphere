import { useState, useMemo, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BookOpen,
  FolderHeart,
  GraduationCap,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Upload,
  X
} from "lucide-react";
import AppLayout from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {
  INITIAL_ADDITIONAL_RESOURCES,
  INITIAL_FACULTY_ASSIGNMENTS,
  INITIAL_FACULTY_MATERIALS,
  INITIAL_NOTES,
  MARKETPLACE_CATEGORIES,
  SEMESTER_CURRICULUM,
  SEMESTER_LIST
} from "../components/notes/notesData";
import NotesList from "../components/notes/NotesList";
import SubjectGrid from "../components/notes/SubjectGrid";
import UploadNoteForm from "../components/notes/UploadNoteForm";
import NotePreviewModal from "../components/notes/NotePreviewModal";
import PaymentDemoModal from "../components/notes/PaymentDemoModal";
import {
  PENDING_PURCHASE_KEY,
  PENDING_PURCHASE_TTL_MS,
  RAZORPAY_DEMO_CHANNEL
} from "../hooks/useRazorpayCheckout";
import ResourceDetailsModal from "../components/notes/ResourceDetailsModal";
import TeacherCornerSection from "../components/notes/TeacherCornerSection";
import LearningSpaceSection from "../components/notes/LearningSpaceSection";
import {
  MARKETPLACE_ORDERS_KEY,
  MARKETPLACE_PURCHASES_KEY,
  VERIFICATION_STATUSES,
  buildFacultyResourceBlob,
  buildPreviewPagesForUpload,
  buildSeededNoteBlob,
  calculateReviewsStats,
  canUserVerifyNotes,
  detectUserSemester,
  formatFileSize,
  getAllSubjectsList,
  getFileExtension,
  getNoteFileBlob,
  getStudentUserKey,
  loadAdditionalResources,
  loadFacultyAssignments,
  loadFacultyLockerIds,
  loadFacultyMaterials,
  loadLearningSpaceNotes,
  loadLockerNoteIds,
  loadMarketplaceFavourites,
  loadMarketplaceOrders,
  loadMarketplacePurchases,
  loadStoredNotes,
  parseSemesterLabel,
  saveAdditionalResources,
  saveFacultyAssignments,
  saveFacultyLockerIds,
  saveFacultyMaterials,
  saveLearningSpaceNotes,
  saveLockerNoteIds,
  saveMarketplaceFavourites,
  saveMarketplaceOrders,
  saveMarketplacePurchases,
  saveNoteFileBlob,
  saveStoredNotes,
  triggerBlobDownload
} from "../utils/notesFileStore";
import "../components/notes/Notes.css";

const SECTION_KEYS = {
  TEACHER_RESOURCES: "teacher-resources",
  MARKETPLACE: "marketplace",
  MY_RESOURCES: "my-resources"
};

export default function NotesPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const uploadTriggerRef = useRef(null);

  const currentUserName = user?.name || "Student";
  const currentUserInitials = user?.initials || currentUserName.slice(0, 2).toUpperCase();
  const canVerify = canUserVerifyNotes(user);
  const detectedProfileSemester = useMemo(() => detectUserSemester(user), [user]);
  const currentUserKey = getStudentUserKey(user);
  const processedReturnRef = useRef(false);
  const lastLoadedUserKeyRef = useRef(currentUserKey);

  // Student Marketplace State (unrestricted across ALL semesters)
  const [notes, setNotes] = useState(() => loadStoredNotes(INITIAL_NOTES));
  const [downloadedNoteIds, setDownloadedNoteIds] = useState(() => loadLockerNoteIds(["1"]));
  const [purchasedNoteIds, setPurchasedNoteIds] = useState(() => loadMarketplacePurchases(user));
  const [favouriteNoteIds, setFavouriteNoteIds] = useState(() => loadMarketplaceFavourites(user));
  const [purchaseOrders, setPurchaseOrders] = useState(() => loadMarketplaceOrders(user));

  // Marketplace Search, Filters & Sort State
  const [searchQuery, setSearchQuery] = useState("");
  const [mpSubjectFilter, setMpSubjectFilter] = useState("All");
  const [mpSemesterFilter, setMpSemesterFilter] = useState("All");
  const [mpCategoryFilter, setMpCategoryFilter] = useState("All");
  const [mpPriceFilter, setMpPriceFilter] = useState("all"); // "all" | "free" | "paid"
  const [showSubjectFolders, setShowSubjectFolders] = useState(true);
  const [mpRatingFilter, setMpRatingFilter] = useState("all"); // "all" | "4" | "4.5"
  const [sortBy, setSortBy] = useState("latest"); // "latest" | "popular" | "price-asc" | "price-desc"

  // Teacher Resources State
  const [facultyMaterials, setFacultyMaterials] = useState(() =>
    loadFacultyMaterials(INITIAL_FACULTY_MATERIALS)
  );
  const [facultyAssignments, setFacultyAssignments] = useState(() =>
    loadFacultyAssignments(INITIAL_FACULTY_ASSIGNMENTS)
  );
  const [additionalResources] = useState(() =>
    loadAdditionalResources(INITIAL_ADDITIONAL_RESOURCES)
  );
  const [downloadedFacultyIds, setDownloadedFacultyIds] = useState(() => loadFacultyLockerIds());

  // My Resources Personal Study Reminders
  const [learningNotes, setLearningNotes] = useState(() => loadLearningSpaceNotes());

  // Modals & Toast
  const [previewItem, setPreviewItem] = useState(null);
  const [detailsNote, setDetailsNote] = useState(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [paymentSession, setPaymentSession] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // URL-backed Active Section (supports legacy aliases cleanly)
  const rawSectionParam = searchParams.get("section");
  const activeSection =
    rawSectionParam === SECTION_KEYS.TEACHER_RESOURCES || rawSectionParam === "teacher-corner"
      ? SECTION_KEYS.TEACHER_RESOURCES
      : rawSectionParam === SECTION_KEYS.MARKETPLACE
      ? SECTION_KEYS.MARKETPLACE
      : rawSectionParam === SECTION_KEYS.MY_RESOURCES ||
        rawSectionParam === "learning-space" ||
        searchParams.get("view") === "locker"
      ? SECTION_KEYS.MY_RESOURCES
      : SECTION_KEYS.TEACHER_RESOURCES;

  // Persist changes to localStorage
  useEffect(() => {
    saveStoredNotes(notes);
  }, [notes]);

  useEffect(() => {
    saveLockerNoteIds(downloadedNoteIds);
  }, [downloadedNoteIds]);

  useEffect(() => {
    if (lastLoadedUserKeyRef.current !== currentUserKey) return;
    saveMarketplacePurchases(user, purchasedNoteIds);
  }, [user, currentUserKey, purchasedNoteIds]);

  useEffect(() => {
    if (lastLoadedUserKeyRef.current !== currentUserKey) return;
    saveMarketplaceFavourites(user, favouriteNoteIds);
  }, [user, currentUserKey, favouriteNoteIds]);

  useEffect(() => {
    if (lastLoadedUserKeyRef.current !== currentUserKey) return;
    saveMarketplaceOrders(user, purchaseOrders);
  }, [user, currentUserKey, purchaseOrders]);

  // Reload user-scoped marketplace purchases/orders when logged-in user changes
  useEffect(() => {
    if (lastLoadedUserKeyRef.current === currentUserKey) return;
    lastLoadedUserKeyRef.current = currentUserKey;
    setPurchasedNoteIds(loadMarketplacePurchases(user));
    setFavouriteNoteIds(loadMarketplaceFavourites(user));
    setPurchaseOrders(loadMarketplaceOrders(user));
  }, [user, currentUserKey]);

  // Keep open tabs synchronized if Razorpay Payment Page redirects into a second tab
  useEffect(() => {
    const syncPurchasedFromStorage = (incomingNoteId = null, incomingOrder = null) => {
      const latestPurchases = loadMarketplacePurchases(user);
      const latestOrders = loadMarketplaceOrders(user);
      setPurchasedNoteIds(latestPurchases);
      setPurchaseOrders(latestOrders);

      setPaymentSession((prev) => {
        if (!prev?.note) return prev;
        const targetId = String(prev.note.id);
        const matchesIncoming = incomingNoteId && String(incomingNoteId) === targetId;
        if (!matchesIncoming && !latestPurchases.has(targetId)) return prev;

        const matchingOrder =
          incomingOrder ||
          latestOrders.find(
            (o) => String(o.noteId) === targetId && o.status === "success"
          ) || {
            ...prev.order,
            status: "success",
            completedAt: new Date().toISOString(),
            isDemo: true,
            isVerified: false,
            message:
              "Razorpay demo checkout completed in another tab and synced here locally (no server verification)."
          };

        return { note: prev.note, order: matchingOrder };
      });
    };

    const handleStorage = (event) => {
      if (
        event.key === MARKETPLACE_PURCHASES_KEY ||
        event.key === MARKETPLACE_ORDERS_KEY ||
        event.key === PENDING_PURCHASE_KEY
      ) {
        syncPurchasedFromStorage();
      }
    };

    window.addEventListener("storage", handleStorage);

    let channel = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      channel = new BroadcastChannel(RAZORPAY_DEMO_CHANNEL);
      channel.onmessage = (evt) => {
        const data = evt?.data;
        if (
          data?.type === "RAZORPAY_DEMO_UNLOCKED" &&
          data.userKey === currentUserKey
        ) {
          syncPurchasedFromStorage(data.noteId, data.order);
          if (data.order?.noteTitle) {
            triggerToast(
              `✓ Payment synced from Razorpay tab. "${data.order.noteTitle}" is now unlocked.`
            );
          }
        }
      };
    }

    return () => {
      window.removeEventListener("storage", handleStorage);
      if (channel) channel.close();
    };
  }, [user, currentUserKey]);

  useEffect(() => {
    saveFacultyMaterials(facultyMaterials);
  }, [facultyMaterials]);

  useEffect(() => {
    saveFacultyAssignments(facultyAssignments);
  }, [facultyAssignments]);

  useEffect(() => {
    saveAdditionalResources(additionalResources);
  }, [additionalResources]);

  useEffect(() => {
    saveFacultyLockerIds(downloadedFacultyIds);
  }, [downloadedFacultyIds]);

  useEffect(() => {
    saveLearningSpaceNotes(learningNotes);
  }, [learningNotes]);

  const syncedPreviewItem = useMemo(() => {
    if (!previewItem) return null;
    if (previewItem.id && notes.some((n) => n.id === previewItem.id)) {
      return notes.find((n) => n.id === previewItem.id);
    }
    return previewItem;
  }, [previewItem, notes]);

  const syncedDetailsNote = useMemo(() => {
    if (!detailsNote) return null;
    return notes.find((n) => n.id === detailsNote.id) || detailsNote;
  }, [detailsNote, notes]);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 3600);
  };

  // A Razorpay Payment Page can redirect back after its configured success action.
  // This only records a local demo unlock; it is NOT proof of a captured payment.
  useEffect(() => {
    const returnFlag = searchParams.get("razorpay_demo_return");
    if (returnFlag !== "success") {
      processedReturnRef.current = false;
      return;
    }
    if (processedReturnRef.current) return;
    processedReturnRef.current = true;

    let pending = null;
    try {
      pending = JSON.parse(window.localStorage.getItem(PENDING_PURCHASE_KEY) || "null");
    } catch {
      pending = null;
    }

    const returnedPaymentId =
      searchParams.get("razorpay_payment_id") ||
      searchParams.get("payment_id") ||
      "";

    const isFresh =
      pending?.createdAt &&
      Date.now() - Number(pending.createdAt) < PENDING_PURCHASE_TTL_MS;
    const belongsToCurrentUser = pending?.userKey === currentUserKey;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("razorpay_demo_return");
    nextParams.delete("razorpay_payment_id");
    nextParams.delete("payment_id");
    nextParams.set("section", SECTION_KEYS.MARKETPLACE);
    setSearchParams(nextParams, { replace: true });
    window.localStorage.removeItem(PENDING_PURCHASE_KEY);

    if (pending?.noteId && isFresh && belongsToCurrentUser) {
      const noteIdStr = String(pending.noteId);
      const note = notes.find((item) => String(item.id) === noteIdStr) || {
        id: noteIdStr,
        title: pending.noteTitle || "Purchased note",
        price: pending.amount
      };
      const demoOrder = {
        id: pending.orderId || `razorpay-page-demo-${Date.now()}`,
        noteId: noteIdStr,
        noteTitle: pending.noteTitle || note.title,
        amount: Number(pending.amount) || Number(note.price) || 0,
        currency: "INR",
        status: "success",
        paymentId: returnedPaymentId,
        createdAt: new Date(pending.createdAt).toISOString(),
        completedAt: new Date().toISOString(),
        isDemo: true,
        isVerified: false,
        message:
          "Razorpay redirected back to UniSphere. The note is unlocked locally for this demo only; no server-side payment verification was performed."
      };

      const nextPurchases = new Set(loadMarketplacePurchases(user));
      nextPurchases.add(noteIdStr);
      saveMarketplacePurchases(user, nextPurchases);
      setPurchasedNoteIds(nextPurchases);

      const existingOrders = loadMarketplaceOrders(user);
      const hasExisting = existingOrders.some((o) => o.id === demoOrder.id);
      const nextOrders = hasExisting
        ? existingOrders.map((o) => (o.id === demoOrder.id ? demoOrder : o))
        : [demoOrder, ...existingOrders];
      saveMarketplaceOrders(user, nextOrders);
      setPurchaseOrders(nextOrders);

      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        try {
          const channel = new BroadcastChannel(RAZORPAY_DEMO_CHANNEL);
          channel.postMessage({
            type: "RAZORPAY_DEMO_UNLOCKED",
            userKey: currentUserKey,
            noteId: noteIdStr,
            order: demoOrder
          });
          channel.close();
        } catch {
          // Ignore BroadcastChannel errors
        }
      }

      setPaymentSession({ note, order: demoOrder });
      triggerToast(`✓ Razorpay return received. "${note.title}" is unlocked locally.`);
    } else {
      triggerToast("No valid pending demo purchase was found. The note was not unlocked.");
    }
  }, [searchParams, setSearchParams, user, currentUserKey, notes]);

  const handleSectionChange = (nextSection) => {
    setSearchParams({ section: nextSection });
  };

  const resetMarketplaceFilters = () => {
    setSearchQuery("");
    setMpSubjectFilter("All");
    setMpSemesterFilter("All");
    setMpCategoryFilter("All");
    setMpPriceFilter("all");
    setMpRatingFilter("all");
    setSortBy("latest");
  };

  const allMarketplaceSubjects = useMemo(() => {
    const set = new Set(getAllSubjectsList());
    notes.forEach((n) => {
      if (n.subject) set.add(n.subject);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [notes]);

  const effectiveUnlockedNoteIds = useMemo(() => {
    const next = new Set(Array.from(purchasedNoteIds, String));
    downloadedNoteIds.forEach((id) => next.add(String(id)));
    return next;
  }, [purchasedNoteIds, downloadedNoteIds]);

  const marketplaceSubjectFolders = useMemo(() => {
    const metaBySubject = new Map();
    Object.values(SEMESTER_CURRICULUM).forEach((arr) => {
      arr.forEach((subj) => {
        if (subj?.name) {
          metaBySubject.set(subj.name.toLowerCase(), subj);
        }
      });
    });

    const grouped = new Map();
    notes.forEach((n) => {
      const name = n.subject || "General";
      const key = name.toLowerCase();
      if (!grouped.has(key)) {
        const meta = metaBySubject.get(key);
        grouped.set(key, {
          name,
          code: meta?.code || "COURSE",
          icon: meta?.icon || "📘",
          description: meta?.description || `Shared peer notes and revision sheets for ${name}.`,
          totalCount: 0,
          verifiedCount: 0
        });
      }
      const entry = grouped.get(key);
      entry.totalCount += 1;
      if ((n.verificationStatus || VERIFICATION_STATUSES.VERIFIED) === VERIFICATION_STATUSES.VERIFIED) {
        entry.verifiedCount += 1;
      }
    });
    return Array.from(grouped.values()).sort((a, b) => b.totalCount - a.totalCount);
  }, [notes]);

  const hasActiveMarketplaceFilters =
    searchQuery.trim() !== "" ||
    mpSubjectFilter !== "All" ||
    mpSemesterFilter !== "All" ||
    mpCategoryFilter !== "All" ||
    mpPriceFilter !== "all" ||
    mpRatingFilter !== "all";

  // Unrestricted Student Marketplace Filtering & Sorting across ALL semesters
  const filteredMarketplaceNotes = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();

    return notes
      .filter((note) => {
        if (
          mpSubjectFilter !== "All" &&
          (note.subject || "").toLowerCase() !== mpSubjectFilter.toLowerCase()
        ) {
          return false;
        }

        if (mpSemesterFilter !== "All") {
          if (mpSemesterFilter === "Not Specified") {
            if (note.semester) return false;
          } else if (note.semester !== mpSemesterFilter) {
            return false;
          }
        }

        if (mpCategoryFilter !== "All" && note.category !== mpCategoryFilter) {
          return false;
        }

        const price = Number(note.price) || 0;
        if (mpPriceFilter === "free" && price > 0) return false;
        if (mpPriceFilter === "paid" && price <= 0) return false;

        if (mpRatingFilter === "4" && (Number(note.rating) || 0) < 4) return false;
        if (mpRatingFilter === "4.5" && (Number(note.rating) || 0) < 4.5) return false;

        if (query) {
          const uploader = (note.uploadedBy || note.seller || "").toLowerCase();
          const haystack = [
            note.title,
            note.subject,
            note.topic,
            note.category,
            note.description,
            note.fileName,
            uploader
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(query)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "popular") {
          const scoreB = (Number(b.reviews) || 0) * 10 + (Number(b.rating) || 0);
          const scoreA = (Number(a.reviews) || 0) * 10 + (Number(a.rating) || 0);
          return scoreB - scoreA;
        }
        if (sortBy === "price-asc") {
          return (Number(a.price) || 0) - (Number(b.price) || 0);
        }
        if (sortBy === "price-desc") {
          return (Number(b.price) || 0) - (Number(a.price) || 0);
        }
        // Default: latest
        return (
          new Date(b.uploadDate || 0).getTime() - new Date(a.uploadDate || 0).getTime()
        );
      });
  }, [
    notes,
    searchQuery,
    mpSubjectFilter,
    mpSemesterFilter,
    mpCategoryFilter,
    mpPriceFilter,
    mpRatingFilter,
    sortBy
  ]);

  // Shared local unlock & persistence helper (frontend-only demo; not server-verified)
  const unlockNoteAndSaveOrder = (noteObj, completedOrder, toastText) => {
    const noteIdStr = String(noteObj.id);
    const nextPurchases = new Set(loadMarketplacePurchases(user));
    nextPurchases.add(noteIdStr);
    saveMarketplacePurchases(user, nextPurchases);
    setPurchasedNoteIds(nextPurchases);

    const existingOrders = loadMarketplaceOrders(user);
    const hasExisting = existingOrders.some((o) => o.id === completedOrder.id);
    const nextOrders = hasExisting
      ? existingOrders.map((o) => (o.id === completedOrder.id ? completedOrder : o))
      : [completedOrder, ...existingOrders];
    saveMarketplaceOrders(user, nextOrders);
    setPurchaseOrders(nextOrders);
    setPaymentSession({ note: noteObj, order: completedOrder });

    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      try {
        const channel = new BroadcastChannel(RAZORPAY_DEMO_CHANNEL);
        channel.postMessage({
          type: "RAZORPAY_DEMO_UNLOCKED",
          userKey: getStudentUserKey(user),
          noteId: noteIdStr,
          order: completedOrder
        });
        channel.close();
      } catch {
        // Ignore BroadcastChannel errors
      }
    }

    if (toastText) triggerToast(toastText);
  };

  // Frontend-only Razorpay Test Mode demo. Local unlocks are convenience only
  // and are not cryptographic server-side payment confirmations.
  const handlePurchaseNote = (note) => {
    const idStr = String(note.id);
    if (purchasedNoteIds.has(idStr)) {
      triggerToast(`✓ "${note.title}" is already unlocked for this account.`);
      return;
    }

    const order = {
      id: `demo-order-${Date.now()}`,
      noteId: idStr,
      noteTitle: note.title,
      amount: Number(note.price) || 0,
      currency: "INR",
      seller: note.uploadedBy || note.seller || "Campus Contributor",
      status: "idle",
      createdAt: new Date().toISOString(),
      isDemo: true,
      isVerified: false
    };
    setPaymentSession({ note, order });
  };

  const handlePaymentDemoStatus = (status, details = {}) => {
    setPaymentSession((currentSession) => {
      if (!currentSession?.note || !currentSession?.order) return currentSession;

      const updatedOrder = {
        ...currentSession.order,
        status,
        ...(status !== "preparing" ? { completedAt: new Date().toISOString() } : {}),
        message: details.message || "",
        paymentId: details.paymentId || currentSession.order.paymentId || "",
        razorpayOrderId:
          details.razorpayOrderId || currentSession.order.razorpayOrderId || "",
        razorpaySignature: details.signature || "",
        isDemo: true,
        isVerified: false
      };

      if (status === "success") {
        // Defer storage/state cascade outside setPaymentSession updater to avoid nested React warnings
        window.setTimeout(() => {
          unlockNoteAndSaveOrder(
            currentSession.note,
            updatedOrder,
            `✓ Payment captured! "${currentSession.note.title}" is now Purchased & unlocked.`
          );
        }, 0);
        return { ...currentSession, order: updatedOrder };
      }

      setPurchaseOrders((prev) => {
        const exists = prev.some((o) => o.id === updatedOrder.id);
        const next = exists
          ? prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
          : [updatedOrder, ...prev];
        saveMarketplaceOrders(user, next);
        return next;
      });

      if (status === "redirecting") {
        triggerToast("Opening Razorpay hosted Test Mode checkout...");
      } else if (status === "checkout_open") {
        triggerToast("Razorpay Test Mode Checkout opened.");
      } else if (status === "failed" || status === "cancelled") {
        triggerToast(
          `⚠️ Checkout did not complete. "${currentSession.note.title}" remains locked.`
        );
      }

      return { ...currentSession, order: updatedOrder };
    });
  };

  // Manual return action for the new-tab Razorpay hosted Payment Page flow.
  const handleConfirmDemoPurchase = () => {
    if (!paymentSession?.note || !paymentSession?.order) return;

    let pending = null;
    try {
      pending = JSON.parse(window.localStorage.getItem(PENDING_PURCHASE_KEY) || "null");
    } catch {
      pending = null;
    }

    const expectedUserKey = getStudentUserKey(user);
    const isFresh =
      pending?.createdAt &&
      Date.now() - Number(pending.createdAt) < PENDING_PURCHASE_TTL_MS;
    const matchesNote =
      String(pending?.noteId) === String(paymentSession.note.id);
    const matchesUser = pending?.userKey === expectedUserKey;

    if (!isFresh || !matchesNote || !matchesUser) {
      triggerToast(
        "No matching pending demo checkout was found. The note was not unlocked."
      );
      return;
    }

    const completedOrder = {
      ...paymentSession.order,
      status: "success",
      completedAt: new Date().toISOString(),
      isDemo: true,
      isVerified: false,
      message:
        "Marked complete by the student in the frontend-only demo. This is not server-verified proof of payment."
    };

    window.localStorage.removeItem(PENDING_PURCHASE_KEY);
    unlockNoteAndSaveOrder(
      paymentSession.note,
      completedOrder,
      `✓ "${paymentSession.note.title}" marked Purchased & unlocked locally.`
    );
  };

  const closePaymentDemo = () => {
    if (["preparing", "redirecting", "checkout_open"].includes(paymentSession?.order?.status)) {
      const cancelledOrder = {
        ...paymentSession.order,
        status: "cancelled",
        completedAt: new Date().toISOString()
      };
      setPurchaseOrders((prev) => {
        const exists = prev.some((o) => o.id === cancelledOrder.id);
        const next = exists
          ? prev.map((order) => (order.id === cancelledOrder.id ? cancelledOrder : order))
          : [cancelledOrder, ...prev];
        saveMarketplaceOrders(user, next);
        return next;
      });
    }
    setPaymentSession(null);
  };

  // Marketplace Download
  const handleDownloadMarketplaceNote = async (note) => {
    if (note.verificationStatus === VERIFICATION_STATUSES.REJECTED) {
      triggerToast("⚠️ Rejected notes cannot be downloaded.");
      return;
    }

    const isPaid = Number(note.price) > 0;
    const idStr = String(note.id);
    const hasAccess =
      !isPaid ||
      purchasedNoteIds.has(idStr) ||
      downloadedNoteIds.has(idStr) ||
      downloadedNoteIds.has(note.id);
    if (!hasAccess) {
      triggerToast(`🔒 Please purchase "${note.title}" (₹${note.price}) before downloading.`);
      setDetailsNote(note);
      return;
    }

    try {
      if (note.fileKey) {
        const storedFile = await getNoteFileBlob(note.fileKey);
        if (!storedFile || !storedFile.blob) {
          triggerToast("⚠️ Uploaded file binary was not found in browser storage.");
          return;
        }
        triggerBlobDownload(
          storedFile.blob,
          storedFile.fileName || note.fileName || `${note.title}.pdf`
        );
      } else {
        const packBlob = buildSeededNoteBlob(note);
        const safeName = note.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        triggerBlobDownload(packBlob, `${safeName || "unisphere-notes"}.txt`);
      }

      setDownloadedNoteIds((prev) => {
        const next = new Set(prev);
        next.add(note.id);
        next.add(idStr);
        return next;
      });
      if (!isPaid) {
        setPurchasedNoteIds((prev) => {
          const next = new Set(prev);
          next.add(idStr);
          return next;
        });
      }
      triggerToast(`📥 "${note.fileName || note.title}" downloaded and saved to My Resources.`);
    } catch (err) {
      triggerToast(`⚠️ Download failed: ${err?.message || "Unable to read file."}`);
    }
  };

  // Toggle Favourite
  const handleToggleFavourite = (noteId) => {
    const idStr = String(noteId);
    setFavouriteNoteIds((prev) => {
      const next = new Set(prev);
      if (next.has(idStr)) {
        next.delete(idStr);
        triggerToast("Removed from My Favourites.");
      } else {
        next.add(idStr);
        triggerToast("❤️ Saved to My Favourites in My Resources.");
      }
      return next;
    });
  };

  // Toggle Personal Locker
  const handleToggleLocker = (noteId) => {
    const idStr = String(noteId);
    setDownloadedNoteIds((prev) => {
      const next = new Set(prev);
      const exists = next.has(noteId) || next.has(idStr);
      if (exists) {
        next.delete(noteId);
        next.delete(idStr);
        triggerToast("Removed from Personal Locker.");
      } else {
        next.add(noteId);
        next.add(idStr);
        triggerToast("📥 Added to Personal Locker in My Resources.");
      }
      return next;
    });
  };

  // Submit Review on Marketplace Resource
  const handleAddReview = (noteId, review) => {
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        const nextReviewsList = [review, ...(Array.isArray(n.reviewsList) ? n.reviewsList : [])];
        const stats = calculateReviewsStats(nextReviewsList);
        return {
          ...n,
          reviewsList: nextReviewsList,
          rating: stats.rating,
          reviews: stats.count
        };
      })
    );
    triggerToast(`⭐ Review published (${review.rating}/5) with Verified Purchase badge!`);
  };

  // Student Marketplace Upload (Unrestricted across all semesters, optional semester)
  const handleUploadMarketplaceSubmit = async (formData) => {
    const timestamp = Date.now();
    const noteId = `note-${timestamp}`;
    const fileKey = noteId;
    const file = formData.file;
    const optionalSemester = formData.semester ? parseSemesterLabel(formData.semester) || "" : "";
    const uploader = currentUserName;
    const uploaderKey = getStudentUserKey(user);

    await saveNoteFileBlob(fileKey, file);
    const previewPages = await buildPreviewPagesForUpload(file, {
      title: formData.title,
      subject: formData.subject,
      topic: formData.topic,
      category: formData.category,
      description: formData.description,
      pages: Number(formData.pages) || 12,
      seller: uploader,
      sellerCollege: user?.department || "Campus Verified"
    });

    const priceNum = Math.max(0, Number(formData.price) || 0);
    const newNote = {
      id: timestamp,
      noteId,
      createdAt: timestamp,
      uploadDate: new Date(timestamp).toISOString(),
      title: formData.title,
      semester: optionalSemester,
      subject: formData.subject,
      category: formData.category,
      topic: formData.topic || formData.category,
      description: formData.description,
      uploadedBy: uploader,
      uploaderKey,
      seller: uploader,
      sellerCollege: user?.department || "Campus Contributor",
      uploadedByRole: user?.role || "Student",
      price: priceNum,
      rating: 0,
      reviews: 0,
      reviewsList: [],
      pages: Number(formData.pages) || 12,
      coverImage: formData.coverImage || null,
      badge: priceNum === 0 ? "Free Resource" : "Premium Peer Note",
      verificationStatus: canVerify
        ? VERIFICATION_STATUSES.VERIFIED
        : VERIFICATION_STATUSES.PENDING,
      verified: canVerify,
      fileKey,
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      fileExtension: getFileExtension(file.name),
      fileFormat: getFileExtension(file.name).replace(".", "").toUpperCase() || "FILE",
      fileSize: file.size,
      fileSizeLabel: formatFileSize(file.size),
      previewPages
    };

    setNotes((prev) => [newNote, ...prev]);
    setShowUploadModal(false);
    setSearchParams({ section: SECTION_KEYS.MARKETPLACE });
    resetMarketplaceFilters();
    uploadTriggerRef.current?.focus();
    triggerToast(
      `🎉 "${newNote.title}" uploaded to Student Marketplace (${
        priceNum === 0 ? "Free" : `₹${priceNum}`
      })!`
    );
    return { success: true };
  };

  // Faculty Verification Moderation (Marketplace)
  const handleVerificationChange = (noteId, nextStatus) => {
    if (!canVerify) {
      triggerToast("🔒 Unauthorized: Only Faculty members can change verification status.");
      return;
    }

    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        return {
          ...n,
          verificationStatus: nextStatus,
          verified: nextStatus === VERIFICATION_STATUSES.VERIFIED,
          reviewedBy: currentUserName,
          rejectionReason:
            nextStatus === VERIFICATION_STATUSES.REJECTED
              ? `Flagged during faculty review by ${currentUserName}`
              : undefined
        };
      })
    );
    triggerToast(`🛡️ Resource verification status updated to "${nextStatus}".`);
  };

  // Teacher Resources Download & Faculty Upload Handlers
  const handleDownloadFacultyItem = async (item, kindLabel = "Teacher Resource") => {
    try {
      if (item.fileKey) {
        const storedFile = await getNoteFileBlob(item.fileKey);
        if (!storedFile || !storedFile.blob) {
          triggerToast("⚠️ Resource file binary was not found in browser storage.");
          return;
        }
        triggerBlobDownload(
          storedFile.blob,
          storedFile.fileName || item.fileName || `${item.title}.pdf`
        );
      } else {
        const blob = buildFacultyResourceBlob(item, kindLabel);
        const baseName = item.fileName
          ? item.fileName.replace(/\.[^.]+$/, "") + ".txt"
          : `${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.txt`;
        triggerBlobDownload(blob, baseName);
      }

      setDownloadedFacultyIds((prev) => {
        const next = new Set(prev);
        next.add(String(item.id));
        return next;
      });
      triggerToast(`📥 "${item.fileName || item.title}" saved to My Resources.`);
    } catch (err) {
      triggerToast(`⚠️ Download failed: ${err?.message || "Unable to read file."}`);
    }
  };

  const handleAddFacultyMaterial = async ({
    title,
    category,
    semester,
    subject,
    description,
    file
  }) => {
    if (!canVerify) {
      triggerToast("🔒 Only Faculty members can publish official Teacher Resources.");
      return;
    }
    const id = `fac-mat-${Date.now()}`;
    const fileKey = id;
    await saveNoteFileBlob(fileKey, file);
    const previewPages = await buildPreviewPagesForUpload(file, {
      title: title.trim(),
      subject,
      category,
      description: description.trim(),
      pages: 10,
      facultyName: currentUserName,
      seller: currentUserName,
      sellerCollege: user?.department || "Faculty"
    });

    const newMat = {
      id,
      category: category || "Lecture Notes",
      title: title.trim(),
      semester,
      subject,
      facultyName: currentUserName,
      facultyRole: user?.semester || "Course Faculty",
      uploadDate: new Date().toISOString(),
      fileKey,
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      fileSize: file.size,
      fileSizeLabel: formatFileSize(file.size),
      pages: previewPages.length || 1,
      description: description.trim(),
      previewPages
    };

    setFacultyMaterials((prev) => [newMat, ...prev]);
    triggerToast(`📘 Published "${newMat.title}" (${newMat.category}) to ${semester} · ${subject}!`);
  };

  const handleAddFacultyAssignment = async ({
    title,
    semester,
    subject,
    description,
    assignedDate,
    dueDate,
    submissionInstructions,
    totalMarks,
    file
  }) => {
    if (!canVerify) {
      triggerToast("🔒 Only Faculty members can publish official Assignments.");
      return;
    }
    const id = `tc-asg-${Date.now()}`;
    const fileKey = id;
    await saveNoteFileBlob(fileKey, file);
    const previewPages = await buildPreviewPagesForUpload(file, {
      title: title.trim(),
      subject,
      category: "Assignments",
      description: description.trim(),
      facultyName: currentUserName,
      seller: currentUserName
    });

    const newAsg = {
      id,
      category: "Assignments",
      title: title.trim(),
      semester,
      subject,
      facultyName: currentUserName,
      uploadDate: new Date().toISOString(),
      description: description.trim(),
      assignedDate,
      dueDate,
      submissionInstructions: submissionInstructions.trim(),
      fileKey,
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      fileSize: file.size,
      fileSizeLabel: formatFileSize(file.size),
      totalMarks: Number(totalMarks) || 25,
      previewPages,
      submissions: {}
    };

    setFacultyAssignments((prev) => [newAsg, ...prev]);
    triggerToast(`📝 Assignment "${newAsg.title}" published (Due ${dueDate})!`);
  };

  const handleSubmitAssignment = async (assignmentId, { file, note }) => {
    const studentKey = getStudentUserKey(user);
    const fileKey = `sub-${assignmentId}-${studentKey}-${Date.now()}`;
    await saveNoteFileBlob(fileKey, file);

    setFacultyAssignments((prev) =>
      prev.map((asg) => {
        if (asg.id !== assignmentId) return asg;
        return {
          ...asg,
          submissions: {
            ...(asg.submissions || {}),
            [studentKey]: {
              studentName: currentUserName,
              fileKey,
              fileName: file.name,
              fileSizeLabel: formatFileSize(file.size),
              note,
              submittedAt: new Date().toISOString()
            }
          }
        };
      })
    );
    triggerToast(`✅ Assignment submitted (${file.name})!`);
  };

  // My Resources Personal Reminders
  const handleAddLearningNote = ({ semester, subject, title, content }) => {
    const newItem = {
      id: `ln-${Date.now()}`,
      semester,
      subject,
      title,
      content,
      done: false,
      createdAt: new Date().toISOString()
    };
    setLearningNotes((prev) => [newItem, ...prev]);
    triggerToast(`📌 Study reminder "${title}" saved!`);
  };

  const handleToggleLearningNote = (id) => {
    setLearningNotes((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  const handleDeleteLearningNote = (id) => {
    setLearningNotes((prev) => prev.filter((item) => item.id !== id));
    triggerToast("🗑️ Study reminder deleted.");
  };

  const teacherResourceCount =
    facultyMaterials.length + facultyAssignments.length + additionalResources.length;
  const myResourcesCount =
    purchasedNoteIds.size + downloadedNoteIds.size + downloadedFacultyIds.size + favouriteNoteIds.size;

  return (
    <AppLayout activePath="/notes">
      <div className="portal-module-wrapper">
        {toastMessage && (
          <div className="module-toast" role="status" aria-live="polite">
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="toast-close"
              aria-label="Dismiss notification"
            >
              ✕
            </button>
          </div>
        )}

        {/* Top Header Bar */}
        <header className="notes-top-bar">
          <div className="notes-top-left">
            <div className="notes-top-icon" aria-hidden="true">
              <span>📚</span>
            </div>
            <div>
              <h1 className="notes-top-title">
                {t("notesMarket.title", "UniSphere Notes Workspace")}
              </h1>
              <p className="notes-top-subtitle">
                {t(
                  "notesMarket.subtitle",
                  "Official Teacher Resources, Open Student Marketplace & Personal Study Space"
                )}
              </p>
            </div>
          </div>

          <div className="notes-top-right">
            <button
              ref={uploadTriggerRef}
              type="button"
              onClick={() => setShowUploadModal(true)}
              className="btn-action-primary"
              style={{ padding: "8px 16px", fontSize: "13px" }}
            >
              <Upload size={14} aria-hidden="true" />
              <span>{t("notesMarket.uploadBtn", "Upload to Marketplace")}</span>
            </button>
            <div className="notes-top-user">
              <div className="notes-top-avatar" aria-hidden="true">
                {currentUserInitials}
              </div>
              <span>
                {currentUserName} {canVerify ? "• Faculty" : ""}
              </span>
            </div>
          </div>
        </header>

        {/* MAIN WORKSPACE SECTION NAVIGATION */}
        <nav className="notes-sections-hub" aria-label="Notes Workspace sections">
          <button
            type="button"
            onClick={() => handleSectionChange(SECTION_KEYS.TEACHER_RESOURCES)}
            className={`notes-hub-card ${
              activeSection === SECTION_KEYS.TEACHER_RESOURCES ? "active" : ""
            }`}
            aria-pressed={activeSection === SECTION_KEYS.TEACHER_RESOURCES}
          >
            <div className="hub-card-icon" aria-hidden="true">
              <GraduationCap size={18} />
            </div>
            <div className="hub-card-text">
              <span className="hub-card-title">A. Teacher Resources</span>
              <span className="hub-card-sub">
                Official assignments, lectures &amp; question banks ({teacherResourceCount})
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSectionChange(SECTION_KEYS.MARKETPLACE)}
            className={`notes-hub-card ${
              activeSection === SECTION_KEYS.MARKETPLACE ? "active" : ""
            }`}
            aria-pressed={activeSection === SECTION_KEYS.MARKETPLACE}
          >
            <div className="hub-card-icon" aria-hidden="true">
              <BookOpen size={18} />
            </div>
            <div className="hub-card-text">
              <span className="hub-card-title">B. Student Marketplace</span>
              <span className="hub-card-sub">
                All-semester peer notes, free &amp; paid ({notes.length})
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSectionChange(SECTION_KEYS.MY_RESOURCES)}
            className={`notes-hub-card ${
              activeSection === SECTION_KEYS.MY_RESOURCES ? "active" : ""
            }`}
            aria-pressed={activeSection === SECTION_KEYS.MY_RESOURCES}
          >
            <div className="hub-card-icon" aria-hidden="true">
              <FolderHeart size={18} />
            </div>
            <div className="hub-card-text">
              <span className="hub-card-title">C. My Resources</span>
              <span className="hub-card-sub">
                Uploads, purchases, favourites &amp; deadlines ({myResourcesCount})
              </span>
            </div>
          </button>
        </nav>

        {/* SECTION A: TEACHER RESOURCES */}
        {activeSection === SECTION_KEYS.TEACHER_RESOURCES && (
          <TeacherCornerSection
            user={user}
            isFaculty={canVerify}
            registeredSemester={detectedProfileSemester.semester}
            facultyMaterials={facultyMaterials}
            facultyAssignments={facultyAssignments}
            additionalResources={additionalResources}
            downloadedFacultyIds={downloadedFacultyIds}
            onAddFacultyMaterial={handleAddFacultyMaterial}
            onAddFacultyAssignment={handleAddFacultyAssignment}
            onSubmitAssignment={handleSubmitAssignment}
            onDownloadFacultyItem={handleDownloadFacultyItem}
            onPreviewItem={(item, fallbackKind) =>
              setPreviewItem({
                ...item,
                seller: item.facultyName || "Course Faculty",
                uploadedBy: item.facultyName || "Course Faculty",
                verificationStatus: VERIFICATION_STATUSES.VERIFIED,
                pages: item.pages || 10,
                price: 0,
                badge: fallbackKind || "Teacher Resource"
              })
            }
          />
        )}

        {/* SECTION B: STUDENT MARKETPLACE (UNRESTRICTED ALL SEMESTERS) */}
        {activeSection === SECTION_KEYS.MARKETPLACE && (
          <section className="module-section-box marketplace-section">
            <div className="section-head-bar">
              <div>
                <span className="sub-badge">Open Cross-Semester Peer Exchange</span>
                <h2 className="sub-heading">
                  Student Marketplace ({filteredMarketplaceNotes.length} of {notes.length} Resources)
                </h2>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => setShowSubjectFolders((v) => !v)}
                  className="btn-reset-filters"
                >
                  <BookOpen size={14} aria-hidden="true" />
                  <span>{showSubjectFolders ? "Hide Subject Folders" : "Browse by Subject"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowUploadModal(true)}
                  className="btn-action-primary"
                >
                  <Upload size={14} aria-hidden="true" />
                  <span>Share Study Notes</span>
                </button>
              </div>
            </div>

            {showSubjectFolders && mpSubjectFilter === "All" && (
              <div style={{ marginBottom: "16px" }}>
                <SubjectGrid
                  semester="Marketplace"
                  subjects={marketplaceSubjectFolders}
                  onSelectSubject={(subjName) => setMpSubjectFilter(subjName)}
                />
              </div>
            )}

            {/* Dedicated Marketplace Search, Filters & Sort Controls */}
            <div className="mp-controls-panel" role="search" aria-label="Search student marketplace">
              <div className="mp-search-sort-row">
                <div className="tc-search-input-wrap">
                  <Search size={16} className="search-icon" aria-hidden="true" />
                  <input
                    type="text"
                    className="notes-search-input"
                    aria-label="Search marketplace notes by title, topic, subject or keyword"
                    placeholder="Search marketplace notes by title, topic, subject, or author..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="clear-search-btn"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear marketplace search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <div className="mp-sort-wrap">
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <select
                    className="notes-sort-select"
                    aria-label="Sort marketplace resources"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="latest">Sort: Latest</option>
                    <option value="popular">Sort: Popular</option>
                    <option value="price-asc">Sort: Price (Low → High)</option>
                    <option value="price-desc">Sort: Price (High → Low)</option>
                  </select>
                </div>
              </div>

              <div className="mp-filters-grid">
                <select
                  className="notes-sort-select"
                  aria-label="Filter marketplace by subject"
                  value={mpSubjectFilter}
                  onChange={(e) => setMpSubjectFilter(e.target.value)}
                >
                  <option value="All">Subject: All Subjects</option>
                  {allMarketplaceSubjects.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>

                <select
                  className="notes-sort-select"
                  aria-label="Filter marketplace by optional semester"
                  value={mpSemesterFilter}
                  onChange={(e) => setMpSemesterFilter(e.target.value)}
                >
                  <option value="All">Semester: All Semesters</option>
                  {SEMESTER_LIST.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                  <option value="Not Specified">Semester Not Specified</option>
                </select>

                <select
                  className="notes-sort-select"
                  aria-label="Filter marketplace by category"
                  value={mpCategoryFilter}
                  onChange={(e) => setMpCategoryFilter(e.target.value)}
                >
                  <option value="All">Category: All Categories</option>
                  {MARKETPLACE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <select
                  className="notes-sort-select"
                  aria-label="Filter marketplace by pricing"
                  value={mpPriceFilter}
                  onChange={(e) => setMpPriceFilter(e.target.value)}
                >
                  <option value="all">Price: Free &amp; Paid</option>
                  <option value="free">Free Only (₹0)</option>
                  <option value="paid">Paid Only</option>
                </select>

                <select
                  className="notes-sort-select"
                  aria-label="Filter marketplace by rating"
                  value={mpRatingFilter}
                  onChange={(e) => setMpRatingFilter(e.target.value)}
                >
                  <option value="all">Rating: All Ratings</option>
                  <option value="4">4.0 ★ &amp; above</option>
                  <option value="4.5">4.5 ★ &amp; above</option>
                </select>

                {hasActiveMarketplaceFilters && (
                  <button
                    type="button"
                    className="btn-reset-filters"
                    onClick={resetMarketplaceFilters}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>Clear Filters</span>
                  </button>
                )}
              </div>
            </div>

            <NotesList
              notes={filteredMarketplaceNotes}
              downloadedNoteIds={downloadedNoteIds}
              purchasedNoteIds={effectiveUnlockedNoteIds}
              favouriteNoteIds={favouriteNoteIds}
              canVerify={canVerify}
              hasActiveFilters={hasActiveMarketplaceFilters}
              onPreview={setPreviewItem}
              onDownload={handleDownloadMarketplaceNote}
              onPurchase={handlePurchaseNote}
              onOpenDetails={setDetailsNote}
              onToggleFavourite={handleToggleFavourite}
              onShare={(n) => {
                navigator.clipboard?.writeText?.(
                  `UniSphere Marketplace: ${n.title} (${n.subject})`
                );
                triggerToast(`📋 Reference link copied for "${n.title}"!`);
              }}
              onVerificationChange={handleVerificationChange}
              onResetFilters={resetMarketplaceFilters}
              onUploadClick={() => setShowUploadModal(true)}
            />
          </section>
        )}

        {/* SECTION C: MY RESOURCES DASHBOARD */}
        {activeSection === SECTION_KEYS.MY_RESOURCES && (
          <LearningSpaceSection
            user={user}
            selectedSemester={detectedProfileSemester.semester}
            notes={notes}
            downloadedNoteIds={downloadedNoteIds}
            purchasedNoteIds={purchasedNoteIds}
            purchaseOrders={purchaseOrders}
            favouriteNoteIds={favouriteNoteIds}
            facultyMaterials={facultyMaterials}
            facultyAssignments={facultyAssignments}
            downloadedFacultyIds={downloadedFacultyIds}
            learningNotes={learningNotes}
            onAddLearningNote={handleAddLearningNote}
            onToggleLearningNote={handleToggleLearningNote}
            onDeleteLearningNote={handleDeleteLearningNote}
            onPreviewItem={setPreviewItem}
            onOpenDetails={setDetailsNote}
            onDownloadMarketplaceNote={handleDownloadMarketplaceNote}
            onDownloadFacultyItem={handleDownloadFacultyItem}
            onToggleFavourite={handleToggleFavourite}
            onOpenTeacherResources={() => handleSectionChange(SECTION_KEYS.TEACHER_RESOURCES)}
            onBrowseMarketplace={() => handleSectionChange(SECTION_KEYS.MARKETPLACE)}
          />
        )}

        {/* UPLOAD TO STUDENT MARKETPLACE MODAL */}
        {showUploadModal && (
          <UploadNoteForm
            initialSubject={mpSubjectFilter}
            notes={notes}
            onClose={() => {
              setShowUploadModal(false);
              uploadTriggerRef.current?.focus();
            }}
            onSubmit={handleUploadMarketplaceSubmit}
          />
        )}

        {/* RESOURCE DETAILS & RATINGS/REVIEWS MODAL */}
        {syncedDetailsNote && (
          <ResourceDetailsModal
            note={syncedDetailsNote}
            user={user}
            isPurchased={
              purchasedNoteIds.has(String(syncedDetailsNote.id)) ||
              downloadedNoteIds.has(syncedDetailsNote.id) ||
              downloadedNoteIds.has(String(syncedDetailsNote.id))
            }
            isDownloaded={
              downloadedNoteIds.has(syncedDetailsNote.id) ||
              downloadedNoteIds.has(String(syncedDetailsNote.id))
            }
            isInLocker={
              downloadedNoteIds.has(syncedDetailsNote.id) ||
              downloadedNoteIds.has(String(syncedDetailsNote.id))
            }
            isFavourite={favouriteNoteIds.has(String(syncedDetailsNote.id))}
            onClose={() => setDetailsNote(null)}
            onPreview={(n) => setPreviewItem(n)}
            onPurchase={handlePurchaseNote}
            onDownload={handleDownloadMarketplaceNote}
            onToggleFavourite={handleToggleFavourite}
            onToggleLocker={handleToggleLocker}
            onAddReview={handleAddReview}
          />
        )}

        {/* SAMPLE PREVIEW MODAL */}
        {syncedPreviewItem && (
          <NotePreviewModal
            note={syncedPreviewItem}
            isPurchased={
              purchasedNoteIds.has(String(syncedPreviewItem.id)) ||
              downloadedNoteIds.has(syncedPreviewItem.id) ||
              downloadedNoteIds.has(String(syncedPreviewItem.id))
            }
            isDownloaded={
              downloadedNoteIds.has(syncedPreviewItem.id) ||
              downloadedNoteIds.has(String(syncedPreviewItem.id)) ||
              downloadedFacultyIds.has(String(syncedPreviewItem.id))
            }
            canVerify={
              canVerify &&
              Boolean(notes.some((n) => n.id === syncedPreviewItem.id))
            }
            onClose={() => setPreviewItem(null)}
            onPurchase={
              notes.some((n) => n.id === syncedPreviewItem.id)
                ? handlePurchaseNote
                : undefined
            }
            onDownload={(n) => {
              if (notes.some((item) => item.id === n.id)) {
                handleDownloadMarketplaceNote(n);
              } else {
                handleDownloadFacultyItem(n, n.badge || "Teacher Resource");
              }
            }}
            onVerificationChange={handleVerificationChange}
          />
        )}

        {paymentSession && (
          <PaymentDemoModal
            note={paymentSession.note}
            order={paymentSession.order}
            user={user}
            onStatus={handlePaymentDemoStatus}
            onCancel={closePaymentDemo}
            onConfirmDemo={handleConfirmDemoPurchase}
            onAccessUnlocked={(unlockedNote) => {
              closePaymentDemo();
              setPreviewItem(unlockedNote);
            }}
          />
        )}
      </div>
    </AppLayout>
  );
}
