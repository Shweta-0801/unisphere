import React from "react";
import { useLanguage } from "../../context/LanguageContext";

function ItemCard({
  item,
  expired,
  formatTimeAgo,
  formatDate,
  handleMarkAsFound,
}) {
  const { td } = useLanguage();
  return (
    <div className="lostfound-card report-item-card">
      {/* IMAGE */}
      <div className="report-card-media">
        {item.photo ? (
          <img
            src={item.photo}
            alt={item.itemName}
            className="report-card-img"
          />
        ) : (
          <div className="no-photo-placeholder">
            <span>{td("No photo provided")}</span>
          </div>
        )}

        <span className={`status-pill card-type-pill pill-${item.type}`}>
          {td(item.type ? item.type.toUpperCase() : "ITEM")}
        </span>
      </div>

      {/* CONTENT */}
      <div className="report-card-body">
        <div className="card-status-line">
          {item.status === "resolved" ? (
            <span className="badge-resolved">{td("Resolved & Returned")}</span>
          ) : expired ? (
            <span className="badge-expired">{td("Expired from Map (>3h)")}</span>
          ) : (
            <span className="badge-active">{td("Active on Campus Map")}</span>
          )}

          <span className="card-timestamp">
            {formatTimeAgo(item.createdAt)}
          </span>
        </div>

        <h4 className="report-card-title">{td(item.itemName)}</h4>
        <p className="report-card-desc">{td(item.description)}</p>

        {/* DETAILS */}
        <div className="report-card-meta">
          <div className="meta-item">
            <span className="meta-label">{td("Location:")}</span>
            <span className="meta-val">{td(item.location)}</span>
          </div>

          <div className="meta-item">
            <span className="meta-label">{td("Reported:")}</span>
            <span className="meta-val">{formatDate(item.createdAt)}</span>
          </div>

          <div className="meta-item">
            <span className="meta-label">{td("Points:")}</span>
            <span
              className={`meta-val ${
                item.pointsAwarded ? "text-green font-semibold" : ""
              }`}
            >
              {item.pointsAwarded ? td("+100 points") : td("0 points")}
            </span>
          </div>

          {item.receiverName && (
            <div className="meta-item">
              <span className="meta-label">{td("Receiver:")}</span>
              <span className="meta-val text-green font-medium">
                {item.receiverName} {item.receiverRollNo ? `(${item.receiverRollNo})` : ""}
              </span>
            </div>
          )}
        </div>

        {/* NOTE */}
        {item.markerNote && (
          <div className="report-card-note">
            <span>{td("Note:")} {td(item.markerNote)}</span>
          </div>
        )}

        {/* BUTTON */}
        <div className="card-footer-action">
          {item.status !== "resolved" ? (
            <button
              type="button"
              className="unisphere-btn unisphere-btn-success w-full"
              onClick={() => handleMarkAsFound(item.id, item)}
            >
              {item.type === "lost"
                ? td("Confirm Found & Returned (+100 Pts)")
                : td("Confirm Returned to Owner (+100 Pts)")}
            </button>
          ) : (
            <div className="resolved-confirmation-tag">
              <span>{td("Item Verified & Handed Over • 100 Pts Awarded")}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ItemCard;
