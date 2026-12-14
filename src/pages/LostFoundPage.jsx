import { useState, useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import AppLayout from "../components/layout/AppLayout";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {
  getCanonicalUserId,
  getUserInitials,
} from "../utils/userIdentity";
import { REPORT_CATEGORIES } from "../data/chitkaraCampusData";
import {
  REPORTS_STORAGE_KEY,
  MAX_PHOTO_BYTES,
  getLedgerStorageKey,
  loadReports,
  loadUserLedger,
  getUserReports,
  isReportOwnedByUser,
  isReportExpired as checkReportExpired,
  createAndPersistReport,
  resolveReportAndAwardPoints,
  redeemVoucherReward,
} from "../utils/lostFoundService";
import "../components/lostfound/LostFound.css";

import CampusMap from "../components/lostfound/CampusMap";
import MyReportsPoints from "../components/lostfound/MyReportsPoints";
import ReportItemForm from "../components/lostfound/ReportItemForm";

function formatTimeAgo(timestamp, referenceTime) {
  const diff = Math.max(0, Math.floor((referenceTime - timestamp) / (60 * 1000)));
  if (diff < 2) return "Just now";
  if (diff < 60) return `${diff} mins ago`;
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;
  if (hours < 24) {
    return minutes > 0 ? `${hours}h ${minutes}m ago` : `${hours} hours ago`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function LostFoundPortalContent({ currentStudent }) {
  const { t, td, tl } = useLanguage();
  const currentUserId = currentStudent.userId;

  const [now, setNow] = useState(() => Date.now());
  const [activeSection, setActiveSection] = useState("map");

  const [reports, setReports] = useState(() => {
    const loaded = loadReports();
    return loaded.reports;
  });

  const [ledger, setLedger] = useState(() => {
    const loaded = loadUserLedger(currentUserId);
    return loaded.ledger;
  });

  const [storageWarning, setStorageWarning] = useState(() => {
    const repCheck = loadReports();
    if (!repCheck.ok) return repCheck.error;
    if (currentUserId) {
      const ledgerCheck = loadUserLedger(currentUserId);
      if (!ledgerCheck.ok) return ledgerCheck.error;
    }
    return "";
  });

  const [mapFilter, setMapFilter] = useState("all");
  const [selectedMarkerReport, setSelectedMarkerReport] = useState(null);
  const [reportsFilter, setReportsFilter] = useState("all");

  // Form State
  const [formType, setFormType] = useState("lost");
  const [formItemName, setFormItemName] = useState("");
  const [formCategory, setFormCategory] = useState(REPORT_CATEGORIES[0]);
  const [formDescription, setFormDescription] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formLocationDescription, setFormLocationDescription] = useState("");
  const [formLatitude, setFormLatitude] = useState(null);
  const [formLongitude, setFormLongitude] = useState(null);
  const [formPhoto, setFormPhoto] = useState(null);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Receiver Confirmation Workflow State
  const [confirmingItem, setConfirmingItem] = useState(null);
  const [receiverName, setReceiverName] = useState("");
  const [receiverRollNo, setReceiverRollNo] = useState("");
  const [receiverNote, setReceiverNote] = useState("");
  const [receiverAcknowledged, setReceiverAcknowledged] = useState(false);
  const [confirmationError, setConfirmationError] = useState("");
  const [confirmationFieldErrors, setConfirmationFieldErrors] = useState({});
  const [isConfirmingHandover, setIsConfirmingHandover] = useState(false);

  // Reward Redemption State
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState("");

  // Toast State
  const [toast, setToast] = useState(null);

  const toastTimerRef = useRef(null);
  const fileInputRef = useRef(null);
  const submitLockRef = useRef(false);
  const confirmLockRef = useRef(false);
  const redeemLockRef = useRef(false);
  const receiverNameInputRef = useRef(null);
  const lastTriggerElementRef = useRef(null);

  const showToast = (message, variant = "success") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, variant });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Periodic time tick so 3h/24h expirations stay pure and accurate
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  // Synchronize reports and current user's ledger across browser tabs
  useEffect(() => {
    const userLedgerKey = getLedgerStorageKey(currentUserId);
    const handleStorage = (e) => {
      if (e.key === REPORTS_STORAGE_KEY) {
        const refreshed = loadReports();
        if (refreshed.ok) {
          setReports(refreshed.reports);
        }
      }
      if (userLedgerKey && e.key === userLedgerKey) {
        const refreshedLedger = loadUserLedger(currentUserId);
        if (refreshedLedger.ok) {
          setLedger(refreshedLedger.ledger);
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [currentUserId]);

  // Modal focus management and Escape key closing
  useEffect(() => {
    if (!confirmingItem) return undefined;
    const focusTimer = setTimeout(() => {
      receiverNameInputRef.current?.focus();
    }, 10);

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setConfirmingItem(null);
        lastTriggerElementRef.current?.focus?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [confirmingItem]);

  const isReportExpired = (item) => checkReportExpired(item, now);

  const myReports = getUserReports(reports, currentUserId);
  const resolvedCount = myReports.filter((r) => r.status === "resolved").length;
  const activeMapReports = reports.filter((item) => {
    if (item.status === "resolved") return false;
    if (isReportExpired(item)) return false;
    return true;
  });

  const points = ledger.points;
  const userRewards = ledger.rewards || [];
  const activeReward = userRewards.length > 0 ? userRewards[0] : null;

  const closeConfirmModal = () => {
    setConfirmingItem(null);
    setConfirmationError("");
    setConfirmationFieldErrors({});
    lastTriggerElementRef.current?.focus?.();
  };

  // Open Receiver Confirmation Modal (Owner-only check)
  const handleInitiateResolve = (reportId, reportItem) => {
    const target = reportItem || reports.find((item) => item.id === reportId);
    if (!target) return;

    if (!isReportOwnedByUser(target, currentUserId)) {
      showToast(
        td("Only the user who submitted this report can confirm handover and claim points."),
        "error"
      );
      return;
    }

    if (target.status === "resolved") {
      showToast(td("This report has already been resolved."), "error");
      return;
    }

    lastTriggerElementRef.current = document.activeElement;
    setConfirmingItem(target);
    setReceiverName("");
    setReceiverRollNo("");
    setReceiverNote("");
    setReceiverAcknowledged(false);
    setConfirmationError("");
    setConfirmationFieldErrors({});
  };

  // Confirm Receiver & Handover Action -> Persists first, then awards +100 Points once
  const handleConfirmHandover = (e) => {
    e.preventDefault();
    if (!confirmingItem || confirmLockRef.current) return;

    confirmLockRef.current = true;
    setIsConfirmingHandover(true);

    try {
      const actionNow = Date.now();
      setNow(actionNow);

      const result = resolveReportAndAwardPoints({
        reportId: confirmingItem.id,
        currentUserId,
        receiverName,
        receiverRollNo,
        receiverNote,
        receiverAcknowledged,
        reports,
        now: actionNow,
      });

      if (!result.ok) {
        setConfirmationFieldErrors(result.fieldErrors || {});
        setConfirmationError(result.error);
        return;
      }

      setReports(result.reports);
      setLedger(result.ledger);
      setStorageWarning("");

      if (selectedMarkerReport && selectedMarkerReport.id === confirmingItem.id) {
        setSelectedMarkerReport(result.updatedReport);
      }

      if (result.awardedPoints > 0) {
        showToast(
          `✓ ${td("Receiver verified!")} +${result.awardedPoints} ${td("Points awarded to")} ${currentStudent.name}.`
        );
      } else {
        showToast(td("Item marked as resolved."));
      }

      setConfirmingItem(null);
      setConfirmationError("");
      setConfirmationFieldErrors({});
      lastTriggerElementRef.current?.focus?.();
    } finally {
      confirmLockRef.current = false;
      setIsConfirmingHandover(false);
    }
  };

  // Photo Upload Handler with MIME and Size Validation
  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFieldErrors((prev) => ({
        ...prev,
        photo: "Please select a valid image file (PNG, JPG, GIF, or WebP).",
      }));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        photo: "Image file is too large. Please upload a photo smaller than 2MB.",
      }));
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        setFormPhoto(reader.result);
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next.photo;
          return next;
        });
      }
    };
    reader.onerror = () => {
      setFieldErrors((prev) => ({
        ...prev,
        photo: "Could not read the selected image file. Please try another photo.",
      }));
    };
    reader.readAsDataURL(file);
  };

  // Create Report Handler -> Persist before clearing form or showing success
  const handleCreateReport = (e) => {
    e.preventDefault();
    if (submitLockRef.current) return;

    submitLockRef.current = true;
    setIsSubmittingReport(true);

    try {
      const actionNow = Date.now();
      setNow(actionNow);

      const result = createAndPersistReport({
        currentUser: currentStudent,
        userId: currentUserId,
        existingReports: reports,
        formValues: {
          type: formType,
          itemName: formItemName,
          category: formCategory,
          description: formDescription,
          location: formLocation,
          locationName: formLocation,
          locationDescription: formLocationDescription,
          markerNote: formLocationDescription,
          latitude: formLatitude,
          longitude: formLongitude,
          photo: formPhoto,
        },
        now: actionNow,
      });

      if (!result.ok) {
        setFieldErrors(result.fieldErrors || {});
        setFormError(result.error);
        showToast(td(result.error), "error");
        return;
      }

      setReports(result.reports);
      setSelectedMarkerReport(result.report);
      setStorageWarning("");
      setFormItemName("");
      setFormCategory(REPORT_CATEGORIES[0]);
      setFormDescription("");
      setFormLocation("");
      setFormLocationDescription("");
      setFormLatitude(null);
      setFormLongitude(null);
      setFormPhoto(null);
      setFormError("");
      setFieldErrors({});
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setActiveSection("map");
      showToast(
        `✓ ${
          formType === "lost" ? td("Lost report published!") : td("Found report published!")
        } ${
          result.report.latitude !== null
            ? td("Marker active on Chitkara University campus map.")
            : td("Report published to active campus listings.")
        }`
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmittingReport(false);
    }
  };

  // Explicit Voucher Redemption Handler -> Deducts points ONLY after persistence succeeds
  const handleRedeemReward = () => {
    if (redeemLockRef.current) return;

    redeemLockRef.current = true;
    setIsRedeeming(true);
    setRedeemError("");

    try {
      const actionNow = Date.now();
      setNow(actionNow);

      const result = redeemVoucherReward({
        currentUserId,
        now: actionNow,
      });

      if (!result.ok) {
        if (result.ledger) {
          setLedger(result.ledger);
        }
        setRedeemError(result.error);
        showToast(td(result.error), "error");
        return;
      }

      setLedger(result.ledger);
      setRedeemError("");
      setStorageWarning("");
      showToast(
        `🎉 ${td("Reward redeemed!")} ${td("Voucher code:")} ${result.reward.voucherCode}`
      );
    } finally {
      redeemLockRef.current = false;
      setIsRedeeming(false);
    }
  };

  return (
    <div className="lostfound-portal-wrapper">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`lostfound-toast ${
            toast.variant === "error" ? "lostfound-toast-error" : ""
          }`}
          role={toast.variant === "error" ? "alert" : "status"}
          aria-live={toast.variant === "error" ? "assertive" : "polite"}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header Bar */}
      <header className="lostfound-top-bar">
        <div className="lostfound-top-left">
          <div className="lostfound-top-icon" aria-hidden="true">
            <span>📍</span>
          </div>
          <div>
            <h1 className="lostfound-top-title">
              {t("lostFound.title", "Lost & Found Portal")}
            </h1>
            <p className="lostfound-top-subtitle">
              {t(
                "lostFound.subtitle",
                "Campus Belongings Network • Red Pins for Lost, Green for Found"
              )}
            </p>
          </div>
        </div>

        <div className="lostfound-top-right">
          <div className="lostfound-top-user">
            <div className="lostfound-top-avatar" aria-hidden="true">
              {getUserInitials(currentStudent.name)}
            </div>
            <div className="lostfound-user-details">
              <span className="lostfound-user-name">{currentStudent.name}</span>
              <span className="lostfound-user-role">{currentStudent.rollNumber}</span>
            </div>
          </div>
          <div
            className="points-pill-badge"
            aria-label={`${points} ${t("lostFound.pts", "Pts")}`}
          >
            <span className="points-star" aria-hidden="true">⭐</span>
            <span className="points-count">
              {points} {t("lostFound.pts", "Pts")}
            </span>
          </div>
        </div>
      </header>

      <div className="lostfound-container">
        {storageWarning && (
          <div className="form-error-alert" role="alert">
            <span>{td(storageWarning)}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div
          className="lostfound-tabs-nav"
          role="tablist"
          aria-label={td("Lost and Found sections")}
        >
          <button
            id="tab-map"
            type="button"
            role="tab"
            aria-selected={activeSection === "map"}
            aria-controls="panel-map"
            className={`lostfound-tab-btn ${activeSection === "map" ? "active" : ""}`}
            onClick={() => setActiveSection("map")}
          >
            <span aria-hidden="true">🗺️ </span>
            {t("lostFound.campusMapTab", "Campus Map & Listings")}
          </button>

          <button
            id="tab-report"
            type="button"
            role="tab"
            aria-selected={activeSection === "report"}
            aria-controls="panel-report"
            className={`lostfound-tab-btn ${activeSection === "report" ? "active" : ""}`}
            onClick={() => setActiveSection("report")}
          >
            <span aria-hidden="true">➕ </span>
            {t("lostFound.reportItemTab", "Report Item")}
          </button>

          <button
            id="tab-my-reports"
            type="button"
            role="tab"
            aria-selected={activeSection === "my-reports"}
            aria-controls="panel-my-reports"
            className={`lostfound-tab-btn ${activeSection === "my-reports" ? "active" : ""}`}
            onClick={() => setActiveSection("my-reports")}
          >
            <span aria-hidden="true">📋 </span>
            {t("lostFound.myReportsTab", "My Reports")} ({myReports.length})
          </button>

          <button
            id="tab-my-points"
            type="button"
            role="tab"
            aria-selected={activeSection === "my-points"}
            aria-controls="panel-my-points"
            className={`lostfound-tab-btn ${activeSection === "my-points" ? "active" : ""}`}
            onClick={() => setActiveSection("my-points")}
          >
            <span aria-hidden="true">🎁 </span>
            {t("lostFound.myPointsTab", "My Points & Rewards")} ({points}{" "}
            {t("lostFound.pts", "Pts")})
          </button>
        </div>

        {/* Section 1: Campus Map & Listings */}
        {activeSection === "map" && (
          <div id="panel-map" role="tabpanel" aria-labelledby="tab-map">
            <CampusMap
              activeMapReports={activeMapReports}
              mapFilter={mapFilter}
              setMapFilter={setMapFilter}
              selectedMarkerReport={selectedMarkerReport}
              setSelectedMarkerReport={setSelectedMarkerReport}
              handleMarkAsFound={handleInitiateResolve}
              formatTimeAgo={(ts) => formatTimeAgo(ts, now)}
              formatDate={formatDate}
              setActiveSection={setActiveSection}
              currentUserId={currentUserId}
            />
          </div>
        )}

        {/* Section 2: Report Item Form */}
        {activeSection === "report" && (
          <div id="panel-report" role="tabpanel" aria-labelledby="tab-report">
            <ReportItemForm
              formType={formType}
              setFormType={setFormType}
              formItemName={formItemName}
              setFormItemName={setFormItemName}
              formCategory={formCategory}
              setFormCategory={setFormCategory}
              formDescription={formDescription}
              setFormDescription={setFormDescription}
              formLocation={formLocation}
              setFormLocation={setFormLocation}
              formLocationDescription={formLocationDescription}
              setFormLocationDescription={setFormLocationDescription}
              formLatitude={formLatitude}
              formLongitude={formLongitude}
              onCoordinatesChange={(lat, lng) => {
                setFormLatitude(lat);
                setFormLongitude(lng);
              }}
              formPhoto={formPhoto}
              setFormPhoto={setFormPhoto}
              formError={formError}
              setFormError={setFormError}
              fieldErrors={fieldErrors}
              setFieldErrors={setFieldErrors}
              isSubmitting={isSubmittingReport}
              fileInputRef={fileInputRef}
              handlePhotoUpload={handlePhotoUpload}
              handleCreateReport={handleCreateReport}
            />
          </div>
        )}

        {/* Section 3: My Reports (Strictly User-Scoped View) */}
        {activeSection === "my-reports" && (
          <div id="panel-my-reports" role="tabpanel" aria-labelledby="tab-my-reports">
            <MyReportsPoints
              activeSection={activeSection}
              reports={myReports}
              reportsFilter={reportsFilter}
              setReportsFilter={setReportsFilter}
              resolvedCount={resolvedCount}
              isReportExpired={isReportExpired}
              formatTimeAgo={(ts) => formatTimeAgo(ts, now)}
              formatDate={formatDate}
              handleMarkAsFound={handleInitiateResolve}
              points={points}
              reward={activeReward}
              rewards={userRewards}
              now={now}
              studentName={currentStudent.name}
              onRedeemReward={handleRedeemReward}
              isRedeeming={isRedeeming}
              redeemError={redeemError}
            />
          </div>
        )}

        {/* Section 4: My Points & Rewards (Strictly User-Scoped View) */}
        {activeSection === "my-points" && (
          <div id="panel-my-points" role="tabpanel" aria-labelledby="tab-my-points">
            <MyReportsPoints
              activeSection={activeSection}
              reports={myReports}
              reportsFilter={reportsFilter}
              setReportsFilter={setReportsFilter}
              resolvedCount={resolvedCount}
              isReportExpired={isReportExpired}
              formatTimeAgo={(ts) => formatTimeAgo(ts, now)}
              formatDate={formatDate}
              handleMarkAsFound={handleInitiateResolve}
              points={points}
              reward={activeReward}
              rewards={userRewards}
              now={now}
              studentName={currentStudent.name}
              onRedeemReward={handleRedeemReward}
              isRedeeming={isRedeeming}
              redeemError={redeemError}
            />
          </div>
        )}
      </div>

      {/* =======================================================
          RECEIVER CONFIRMATION & VERIFICATION MODAL
          Points are awarded ONLY AFTER receiver confirmation!
          ======================================================= */}
      {confirmingItem && (
        <div
          className="unisphere-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receiver-modal-heading"
          aria-describedby="receiver-modal-subtitle"
          onClick={closeConfirmModal}
        >
          <div className="unisphere-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-top-bar">
              <div className="modal-type-wrap">
                <span className={`status-pill pill-${confirmingItem.type}`}>
                  {confirmingItem.type === "lost"
                    ? td("LOST ITEM RECOVERY")
                    : td("FOUND ITEM RETURN")}
                </span>
                <span className="modal-loc-tag">
                  <span aria-hidden="true">📍 </span>
                  {tl(confirmingItem.location)}
                </span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label={td("Close receiver confirmation dialog")}
                onClick={closeConfirmModal}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div className="receiver-modal-content">
              <h2 id="receiver-modal-heading" className="modal-heading">
                {td("Receiver Confirmation & Verification")}
              </h2>
              <p id="receiver-modal-subtitle" className="modal-subtitle">
                {td(
                  "To prevent false claims and award the +100 Points reward, please record receiver verification details confirming the item was returned."
                )}
              </p>

              {/* User-entered report fields are never passed to external translation APIs */}
              <div className="modal-item-summary">
                <div className="summary-field">
                  <span className="summary-label">{td("Item:")}</span>
                  <span className="summary-val font-semibold">
                    {confirmingItem.itemName}
                  </span>
                </div>
                <div className="summary-field">
                  <span className="summary-label">{td("Description:")}</span>
                  <span className="summary-val">{confirmingItem.description}</span>
                </div>
                <div className="summary-field">
                  <span className="summary-label">{td("Original Reporter:")}</span>
                  <span className="summary-val">{confirmingItem.reportedBy}</span>
                </div>
              </div>

              {confirmationError && (
                <div
                  className="form-error-alert"
                  style={{ marginBottom: "1rem" }}
                  role="alert"
                  aria-live="assertive"
                >
                  <span>{td(confirmationError)}</span>
                </div>
              )}

              <form
                onSubmit={handleConfirmHandover}
                className="receiver-confirmation-form"
                noValidate
              >
                <div className="form-group">
                  <label className="form-label" htmlFor="receiverName">
                    {td("Receiver Full Name")}{" "}
                    <span className="req-star" aria-hidden="true">*</span>
                    <span className="sr-only"> ({td("required")})</span>
                  </label>
                  <input
                    ref={receiverNameInputRef}
                    id="receiverName"
                    type="text"
                    required
                    aria-required="true"
                    aria-invalid={Boolean(confirmationFieldErrors.receiverName)}
                    aria-describedby={
                      confirmationFieldErrors.receiverName
                        ? "receiverName-error"
                        : undefined
                    }
                    placeholder={td("e.g. Rohan Sharma")}
                    className={`form-text-input ${
                      confirmationFieldErrors.receiverName ? "form-input-error" : ""
                    }`}
                    value={receiverName}
                    onChange={(e) => {
                      setReceiverName(e.target.value);
                      if (confirmationFieldErrors.receiverName) {
                        setConfirmationFieldErrors((p) => {
                          const n = { ...p };
                          delete n.receiverName;
                          return n;
                        });
                      }
                    }}
                  />
                  {confirmationFieldErrors.receiverName && (
                    <p id="receiverName-error" className="field-error-text" role="alert">
                      {td(confirmationFieldErrors.receiverName)}
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="receiverRollNo">
                    {td("Receiver Student Roll / ID No")}{" "}
                    <span className="req-star" aria-hidden="true">*</span>
                    <span className="sr-only"> ({td("required")})</span>
                  </label>
                  <input
                    id="receiverRollNo"
                    type="text"
                    required
                    aria-required="true"
                    aria-invalid={Boolean(confirmationFieldErrors.receiverRollNo)}
                    aria-describedby={
                      confirmationFieldErrors.receiverRollNo
                        ? "receiverRollNo-error"
                        : undefined
                    }
                    placeholder={td("e.g. 2024-CSE-089")}
                    className={`form-text-input ${
                      confirmationFieldErrors.receiverRollNo ? "form-input-error" : ""
                    }`}
                    value={receiverRollNo}
                    onChange={(e) => {
                      setReceiverRollNo(e.target.value);
                      if (confirmationFieldErrors.receiverRollNo) {
                        setConfirmationFieldErrors((p) => {
                          const n = { ...p };
                          delete n.receiverRollNo;
                          return n;
                        });
                      }
                    }}
                  />
                  {confirmationFieldErrors.receiverRollNo && (
                    <p id="receiverRollNo-error" className="field-error-text" role="alert">
                      {td(confirmationFieldErrors.receiverRollNo)}
                    </p>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="receiverNote">
                    {td("Handover Location & Remarks (Optional)")}
                  </label>
                  <input
                    id="receiverNote"
                    type="text"
                    placeholder={td("e.g. Handed over at Central Library Desk 14")}
                    className="form-text-input"
                    value={receiverNote}
                    onChange={(e) => setReceiverNote(e.target.value)}
                  />
                </div>

                <div className="form-checkbox-group" style={{ margin: "1rem 0" }}>
                  <label
                    htmlFor="receiverAcknowledge"
                    className="checkbox-label"
                    style={{
                      display: "flex",
                      gap: "0.5rem",
                      alignItems: "flex-start",
                      cursor: "pointer",
                      fontSize: "13px",
                    }}
                  >
                    <input
                      id="receiverAcknowledge"
                      type="checkbox"
                      checked={receiverAcknowledged}
                      aria-required="true"
                      aria-invalid={Boolean(confirmationFieldErrors.receiverAcknowledged)}
                      aria-describedby={
                        confirmationFieldErrors.receiverAcknowledged
                          ? "receiverAcknowledge-error"
                          : undefined
                      }
                      onChange={(e) => {
                        setReceiverAcknowledged(e.target.checked);
                        if (confirmationFieldErrors.receiverAcknowledged) {
                          setConfirmationFieldErrors((p) => {
                            const n = { ...p };
                            delete n.receiverAcknowledged;
                            return n;
                          });
                        }
                      }}
                      style={{ marginTop: "3px" }}
                    />
                    <span>
                      {td(
                        "I confirm that the owner/receiver has verified the item and confirmed its safe return. Award 100 community points to the reporter."
                      )}
                    </span>
                  </label>
                  {confirmationFieldErrors.receiverAcknowledged && (
                    <p
                      id="receiverAcknowledge-error"
                      className="field-error-text"
                      role="alert"
                    >
                      {td(confirmationFieldErrors.receiverAcknowledged)}
                    </p>
                  )}
                </div>

                <div className="modal-buttons-row">
                  <button
                    type="submit"
                    disabled={isConfirmingHandover}
                    aria-busy={isConfirmingHandover}
                    className="unisphere-btn unisphere-btn-success"
                    style={{ flex: 1 }}
                  >
                    {isConfirmingHandover
                      ? td("Verifying Handover...")
                      : td("Confirm Handover & Award 100 Pts")}
                  </button>
                  <button
                    type="button"
                    disabled={isConfirmingHandover}
                    className="unisphere-btn unisphere-btn-outline"
                    onClick={closeConfirmModal}
                  >
                    {td("Cancel")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LostFoundPage({ currentUser }) {
  const { user } = useAuth();
  const activeProfile = currentUser || user;
  const currentUserId = getCanonicalUserId(activeProfile);
  const currentStudent = {
    userId: currentUserId,
    name: currentUser?.name || user?.name || "Student",
    rollNumber: currentUser?.rollNo || user?.rollNo || "2024-CSE-042",
    department:
      currentUser?.department ||
      user?.department ||
      "Computer Science & Engineering",
    semester: currentUser?.semester || user?.semester || "4th Semester",
  };

  return (
    <AppLayout activePath="/lost-found">
      <LostFoundPortalContent
        key={currentUserId || "guest"}
        currentStudent={currentStudent}
      />
    </AppLayout>
  );
}
