import { useEffect } from "react";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Crown,
  Globe,
  Info,
  KeyRound,
  Lock,
  Send,
  ShieldAlert,
  Users,
  Video,
  X
} from "lucide-react";
import {
  buildInviteLinkForRoom,
  computeRoomScheduleStatus,
  evaluateRoomAccess,
  isRoomFull,
  isUserHostOfRoom,
  isUserMemberOfRoom
} from "../../utils/groupStudyStore";

/**
 * Clean, structured modal displaying complete room details grouped into:
 * 1. Room Information
 * 2. Host & Participants
 * 3. Schedule
 * 4. Room Access Details
 * 5. Primary Action (Join / Continue / Start / Cancel / Request Approval)
 */
export default function RoomDetailsModal({
  room,
  user,
  identity,
  nowMs,
  activeMeetingRoomId,
  copiedRoomId,
  onClose,
  onCopyInvite,
  onEnterRoom,
  onExpandMeeting,
  onSubmitJoinRequest,
  onCancelRoom
}) {
  useEffect(() => {
    if (!room) return undefined;
    const handleKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [room, onClose]);

  if (!room) return null;

  const scheduleInfo = computeRoomScheduleStatus(room, nowMs);
  const access = evaluateRoomAccess(room, user, nowMs);
  const isHost = isUserHostOfRoom(room, user);
  const isJoined = isUserMemberOfRoom(room, identity?.userId);
  const isFull = isRoomFull(room);
  const isCurrentlyOpen = activeMeetingRoomId === room.id;
  const isCopied = copiedRoomId === room.id;
  const participants = Array.isArray(room.activeStudents) ? room.activeStudents : [];
  const inviteLink = buildInviteLinkForRoom(room.code);

  const primaryDisabled =
    !isCurrentlyOpen &&
    (scheduleInfo.isUpcoming ||
      scheduleInfo.isEnded ||
      (!isJoined && !isHost && isFull) ||
      (!access.allowed && access.reasonCode !== "NEEDS_APPROVAL"));

  return (
    <div className="group-modal-overlay" onClick={onClose} role="presentation">
      <div
        className="group-modal-box room-details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-details-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="group-modal-header">
          <div>
            <div className="rdm-badge-row">
              <span className="group-subject-tag">{room.subject}</span>
              <span className={`visibility-pill ${room.visibility}`}>
                {room.visibility === "private" ? (
                  <>
                    <Lock size={10} aria-hidden="true" /> Private
                  </>
                ) : (
                  <>
                    <Globe size={10} aria-hidden="true" /> Public
                  </>
                )}
              </span>
              <span
                className={`group-status-pill ${
                  scheduleInfo.isEnded
                    ? "status-ended"
                    : scheduleInfo.isUpcoming
                    ? "status-upcoming"
                    : "status-live"
                }`}
              >
                {room.cancelled ? "Cancelled" : scheduleInfo.state}
              </span>
            </div>
            <h3 id="room-details-modal-title">{room.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="group-modal-close"
            aria-label="Close room details"
          >
            <X size={18} />
          </button>
        </div>

        {/* 1. Room Information */}
        <div className="rdm-sections-stack">
          <section className="rdm-section-card" aria-label="Room information">
            <h4 className="rdm-section-heading">
              <Info size={14} aria-hidden="true" />
              <span>Room Information</span>
            </h4>
            <div className="rdm-kv-grid">
              <div>
                <span className="rdm-kv-label">Subject</span>
                <p className="rdm-kv-val">{room.subject}</p>
              </div>
              <div>
                <span className="rdm-kv-label">Topic</span>
                <p className="rdm-kv-val">{room.topic}</p>
              </div>
              {room.semester && (
                <div>
                  <span className="rdm-kv-label">Semester</span>
                  <p className="rdm-kv-val">{room.semester}</p>
                </div>
              )}
              <div>
                <span className="rdm-kv-label">Capacity</span>
                <p className="rdm-kv-val">
                  {participants.length} / {room.maxMembers} participants
                </p>
              </div>
            </div>
            {room.description && <p className="rdm-desc">{room.description}</p>}
          </section>

          {/* 2. Host & Participants */}
          <section className="rdm-section-card" aria-label="Host and participants">
            <h4 className="rdm-section-heading">
              <Users size={14} aria-hidden="true" />
              <span>Host &amp; Participants ({participants.length})</span>
            </h4>
            <div className="rdm-host-row">
              <span className="rdm-host-chip">
                <Crown size={12} aria-hidden="true" />
                <span>Host: {room.host}</span>
              </span>
              {room.visibility === "private" && !scheduleInfo.isEnded && (
                <span className={`host-dot-label ${room.hostPresent ? "present" : "absent"}`}>
                  {room.hostPresent ? "Host Live" : "Waiting for Host"}
                </span>
              )}
            </div>
            {participants.length > 0 ? (
              <div className="rdm-participants-pills">
                {participants.map((p) => (
                  <span key={p.id || p.userId} className="rdm-member-pill">
                    <span className="rdm-member-avatar" aria-hidden="true">
                      {p.initials || "ST"}
                    </span>
                    <span>{p.name}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="rdm-muted-line">No active participants listed yet.</p>
            )}
          </section>

          {/* 3. Schedule */}
          <section className="rdm-section-card" aria-label="Schedule">
            <h4 className="rdm-section-heading">
              <Calendar size={14} aria-hidden="true" />
              <span>Schedule</span>
            </h4>
            <div className="rdm-schedule-row">
              <span className="rdm-kv-val">{scheduleInfo.scheduledSummary}</span>
              {scheduleInfo.countdownText && (
                <span className="room-countdown-chip">
                  <Clock size={11} aria-hidden="true" />
                  <span>{scheduleInfo.countdownText}</span>
                </span>
              )}
            </div>
          </section>

          {/* 4. Room Access Details */}
          <section className="rdm-section-card" aria-label="Room access details">
            <h4 className="rdm-section-heading">
              <KeyRound size={14} aria-hidden="true" />
              <span>Room Access Details</span>
            </h4>
            <div className="rdm-access-row">
              <div>
                <span className="rdm-kv-label">Room Code</span>
                <p className="rdm-code-text">{room.code}</p>
              </div>
              <button
                type="button"
                onClick={() => onCopyInvite?.(room)}
                className="btn-rdm-copy"
              >
                {isCopied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                <span>{isCopied ? "Invite Copied" : "Copy Invite Link"}</span>
              </button>
            </div>
            <p className="rdm-invite-url" title={inviteLink}>
              {inviteLink}
            </p>
            {room.visibility === "private" && (
              <div className="rdm-private-note">
                <ShieldAlert size={13} aria-hidden="true" />
                <span>
                  Private rooms require the host to start first and approve new participants (stored
                  locally in browser storage for this frontend prototype).
                </span>
              </div>
            )}
          </section>
        </div>

        {/* Footer Actions */}
        <div className="group-modal-actions">
          <button type="button" onClick={onClose} className="btn-modal-cancel">
            Close
          </button>

          {isHost && scheduleInfo.isUpcoming && onCancelRoom && (
            <button
              type="button"
              onClick={() => {
                onCancelRoom(room.id);
                onClose?.();
              }}
              className="btn-group-cancel"
            >
              Cancel Room
            </button>
          )}

          {access.reasonCode === "NEEDS_APPROVAL" && access.canRequest && (
            <button
              type="button"
              onClick={() => onSubmitJoinRequest?.(room.id)}
              className="btn-modal-submit"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <Send size={14} aria-hidden="true" />
              <span>Request Host Approval</span>
            </button>
          )}

          {!scheduleInfo.isEnded && access.reasonCode !== "NEEDS_APPROVAL" && (
            <button
              type="button"
              disabled={primaryDisabled}
              onClick={() => {
                onClose?.();
                if (isCurrentlyOpen) {
                  onExpandMeeting?.();
                } else {
                  onEnterRoom?.(room);
                }
              }}
              className="btn-modal-submit"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <Video size={14} aria-hidden="true" />
              <span>
                {isCurrentlyOpen
                  ? "Continue Meeting"
                  : scheduleInfo.isUpcoming
                  ? "Starts Later"
                  : isJoined
                  ? "Continue"
                  : isHost && !room.hostPresent
                  ? "Start Meeting"
                  : "Join Room"}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
