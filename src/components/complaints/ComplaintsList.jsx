import { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';

export function ComplaintsList({
  complaints = [],
  canChangeStatus = false,
  canDeleteComplaint,
  onStatusChange,
  onDeleteComplaint,
  onNewComplaintClick
}) {
  const { td } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);

  const statusOptions = ['ALL', 'Submitted', 'Pending', 'In Progress', 'Resolved'];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (selectedComplaint) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [selectedComplaint]);

  const filtered = complaints.filter((item) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      (item.subject || '').toLowerCase().includes(q) ||
      (item.location || '').toLowerCase().includes(q) ||
      (item.id || '').toLowerCase().includes(q) ||
      (item.reportedBy || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getNextStatus = (current) => {
    switch (current) {
      case 'Submitted':
        return 'Pending';
      case 'Pending':
        return 'In Progress';
      case 'In Progress':
        return 'Resolved';
      case 'Resolved':
        return 'Pending';
      default:
        return 'Pending';
    }
  };

  const isOutsideDialog = (e, dialog) => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <div className="complaints-list-wrapper">
      {/* Filter and Search Bar */}
      <search className="controls-card">
        <div className="search-box">
          <span className="search-icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            aria-label={td('Search complaints')}
            className="search-input"
            placeholder={td('Search by subject, venue, ticket ID...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="status-tabs" role="group" aria-label={td('Filter by status')}>
          {statusOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={statusFilter === opt}
              className={`status-tab ${statusFilter === opt ? 'status-tab--active' : ''}`}
              onClick={() => setStatusFilter(opt)}
            >
              {td(opt)}
            </button>
          ))}
        </div>
      </search>

      {/* Tickets List */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true">📭</div>
          <h3 className="empty-state-title">{td('No Complaints Found')}</h3>
          <p className="empty-state-description">
            {searchQuery || statusFilter !== 'ALL'
              ? td('Try changing your search keywords or filter tab.')
              : td('You have not registered any grievances yet.')}
          </p>
          {onNewComplaintClick && (
            <button
              type="button"
              className="empty-state-action"
              onClick={onNewComplaintClick}
            >
              + {td('File New Complaint')}
            </button>
          )}
        </div>
      ) : (
        <div className="cards-grid">
          {filtered.map((item) => {
            const statusClass = (item.status || 'submitted').toLowerCase().replace(/\s+/g, '-');
            const allowDelete = Boolean(
              onDeleteComplaint && (canDeleteComplaint ? canDeleteComplaint(item) : false)
            );
            const allowStatusEdit = Boolean(canChangeStatus && onStatusChange);

            return (
              <div key={item.id} className="ticket-card">
                <div>
                  <div className="ticket-header">
                    <div className={`ticket-cat-badge complaint-category-color--${item.categoryId || 'default'}`}>
                      <span aria-hidden="true">{item.categoryIcon || '📌'}</span>
                      <span>{td(item.categoryName || 'General')}</span>
                    </div>

                    {allowStatusEdit ? (
                      <button
                        type="button"
                        className={`status-badge-btn status-badge-btn--${statusClass}`}
                        title="Click to cycle status: Submitted -> Pending -> In Progress -> Resolved"
                        aria-label={`Change status from ${item.status} to ${getNextStatus(item.status)}`}
                        onClick={() => onStatusChange(item.id, getNextStatus(item.status))}
                      >
                        {td(item.status)} ↻
                      </button>
                    ) : (
                      <span className={`status-badge-pill status-badge-btn--${statusClass}`}>
                        {td(item.status)}
                      </span>
                    )}
                  </div>

                  <h4 className="ticket-subject">{td(item.subject)}</h4>
                  <p className="ticket-desc">{td(item.description)}</p>
                </div>

                <div>
                  <div className="ticket-meta">
                    <span>📍 {td(item.location)}</span>
                    <span>📅 {item.date}</span>
                    <span>⚡ {td(item.priority || 'Medium')}</span>
                    {item.reportedBy && <span>👤 {item.reportedBy}</span>}
                    {(item.attachmentName || item.attachmentUrl) && <span>📎 {td('Attachment')}</span>}
                  </div>

                  <div className="ticket-actions">
                    <button
                      type="button"
                      className="view-details-btn"
                      onClick={() => setSelectedComplaint(item)}
                    >
                      {td('View Details')} &rarr;
                    </button>
                    {allowDelete && (
                      <button
                        type="button"
                        className="delete-btn"
                        onClick={() => onDeleteComplaint(item.id)}
                      >
                        {td('Delete')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Ticket Details Modal using native <dialog> */}
      <dialog
        ref={dialogRef}
        className="complaint-native-dialog"
        aria-labelledby="complaint-dialog-title"
        onClose={() => setSelectedComplaint(null)}
        onPointerDown={(e) => {
          if (dialogRef.current) {
            pressedOutsideRef.current = isOutsideDialog(e, dialogRef.current);
          }
        }}
        onPointerUp={(e) => {
          if (dialogRef.current && pressedOutsideRef.current && isOutsideDialog(e, dialogRef.current)) {
            setSelectedComplaint(null);
          }
          pressedOutsideRef.current = false;
        }}
      >
        {selectedComplaint && (
          <div className="modal-body modal-body--dialog">
            <div className="complaint-modal-header">
              <div>
                <span className="complaint-modal-ticket-id">
                  {td('TICKET')} #{selectedComplaint.id}
                </span>
                <h1 id="complaint-dialog-title" className="complaint-modal-title">
                  {td(selectedComplaint.subject)}
                </h1>
              </div>
              <button
                type="button"
                aria-label={td('Close dialog')}
                className="complaint-modal-close"
                onClick={() => setSelectedComplaint(null)}
              >
                ✕
              </button>
            </div>

            <div className="complaint-modal-details">
              <div className="complaint-modal-detail-row">
                <strong>{td('Department:')}</strong> {td(selectedComplaint.categoryName)} ({selectedComplaint.categoryIcon})
              </div>
              {selectedComplaint.reportedBy && (
                <div className="complaint-modal-detail-row">
                  <strong>{td('Reported By:')}</strong> {selectedComplaint.reportedBy}
                  {selectedComplaint.ownerRollNo ? ` (${selectedComplaint.ownerRollNo})` : ''}
                </div>
              )}
              <div className="complaint-modal-detail-row">
                <strong>{td('Location:')}</strong> {td(selectedComplaint.location)}
              </div>
              <div className="complaint-modal-detail-row">
                <strong>{td('Date Reported:')}</strong> {selectedComplaint.date}
              </div>
              <div className="complaint-modal-detail-row">
                <strong>{td('Priority:')}</strong> {td(selectedComplaint.priority || 'Medium')}
              </div>
              <div className="complaint-modal-detail-row complaint-modal-detail-row--last">
                <strong>{td('Current Status:')}</strong>{' '}
                <span
                  className={`complaint-modal-status complaint-modal-status--${(
                    selectedComplaint.status || 'submitted'
                  )
                    .toLowerCase()
                    .replace(/\s+/g, '-')}`}
                >
                  {td(selectedComplaint.status)}
                </span>
              </div>
            </div>

            <div className="complaint-modal-section">
              <h2 className="complaint-modal-section-title">{td('Description:')}</h2>
              <p className="complaint-modal-description">
                {td(selectedComplaint.description)}
              </p>
            </div>

            {selectedComplaint.attachmentUrl && selectedComplaint.attachmentUrl.startsWith('data:image') && (
              <div className="complaint-modal-section">
                <h2 className="complaint-modal-section-title">{td('Attached Photo:')}</h2>
                <img
                  src={selectedComplaint.attachmentUrl}
                  alt={selectedComplaint.attachmentName || 'Complaint attachment'}
                  className="complaint-modal-image"
                />
              </div>
            )}

            {selectedComplaint.attachmentName && !selectedComplaint.attachmentUrl?.startsWith('data:image') && (
              <div className="complaint-modal-section">
                <h2 className="complaint-modal-section-title">{td('Attachment:')}</h2>
                <p className="complaint-modal-description">📎 {selectedComplaint.attachmentName}</p>
              </div>
            )}

            <div className="complaint-modal-actions">
              {canChangeStatus && onStatusChange && (
                <button
                  type="button"
                  className="unisphere-btn unisphere-btn-secondary"
                  style={{ marginRight: 'auto', fontSize: '0.8rem', padding: '6px 12px' }}
                  onClick={() => {
                    const next = getNextStatus(selectedComplaint.status);
                    const updatedOk = onStatusChange(selectedComplaint.id, next);
                    if (updatedOk) {
                      setSelectedComplaint((prev) => (prev ? { ...prev, status: next } : null));
                    }
                  }}
                >
                  {td('Mark as')} {td(getNextStatus(selectedComplaint.status))}
                </button>
              )}
              <button
                type="button"
                className="complaint-modal-close-btn"
                onClick={() => setSelectedComplaint(null)}
              >
                {td('Close')}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

export const ComplaintList = ComplaintsList;
export default ComplaintsList;
