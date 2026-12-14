import { useLanguage } from "../../context/LanguageContext";
import { hasValidCoordinates } from "../../utils/lostFoundService";

function ItemCard({
  item,
  expired,
  formatTimeAgo,
  formatDate,
  handleMarkAsFound,
  canResolve = true,
}) {
  const { td, tl } = useLanguage();
  const typeLabel = item.type === "found" ? "FOUND" : item.type === "lost" ? "LOST" : "ITEM";

  return (
    <article className="lostfound-card report-item-card">
      {/* IMAGE */}
      <div className="report-card-media">
        {item.photo ? (
          <img
            src={item.photo}
            alt={`${item.type === "lost" ? "Lost" : "Found"} item photo: ${item.itemName}`}
            className="report-card-img"
          />
        ) : (
          <div className="no-photo-placeholder" aria-label={td("No photo provided")}>
            <span>{td("No photo provided")}</span>
          </div>
        )}

        <span className={`status-pill card-type-pill pill-${item.type}`}>
          <span aria-hidden="true">{item.type === "lost" ? "● " : "✓ "}</span>
          {td(typeLabel)}
        </span>
      </div>

      {/* CONTENT */}
      <div className="report-card-body">
        <div className="card-status-line">
          {item.status === "resolved" ? (
            <span className="badge-resolved">
              <span aria-hidden="true">✓ </span>
              {td("Resolved & Returned")}
            </span>
          ) : expired ? (
            <span className="badge-expired">
              <span aria-hidden="true">⏱ </span>
              {td("Expired from Map (>3h)")}
            </span>
          ) : (
            <span className="badge-active">
              <span aria-hidden="true">● </span>
              {td("Active on Campus Map")}
            </span>
          )}

          <span className="card-timestamp">
            {formatTimeAgo(item.createdAt)}
          </span>
        </div>

        {/* User-entered report text is never sent to external translation APIs */}
        <h3 className="report-card-title">{item.itemName}</h3>
        <p className="report-card-desc">{item.description}</p>

        {/* DETAILS */}
        <div className="report-card-meta">
          <div className="meta-item">
            <span className="meta-label">{td("Category:")}</span>
            <span className="meta-val">{td(item.category || "Other")}</span>
          </div>

          <div className="meta-item">
            <span className="meta-label">{td("Location:")}</span>
            <span className="meta-val">{tl(item.locationName || item.location)}</span>
          </div>

          {hasValidCoordinates(item) && (
            <div className="meta-item">
              <span className="meta-label">{td("Coordinates:")}</span>
              <span className="meta-val">
                {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
              </span>
            </div>
          )}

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

        {/* USER-ENTERED LOCATION DESCRIPTION / NOTE */}
        {(item.locationDescription || item.markerNote) && (
          <div className="report-card-note">
            <span>
              <strong>{td("Location Details:")}</strong>{" "}
              {item.locationDescription || item.markerNote}
            </span>
          </div>
        )}

        {/* ACTION */}
        <div className="card-footer-action">
          {item.status !== "resolved" ? (
            canResolve ? (
              <button
                type="button"
                className="unisphere-btn unisphere-btn-success w-full"
                aria-label={`${
                  item.type === "lost"
                    ? td("Confirm Found & Returned (+100 Pts)")
                    : td("Confirm Returned to Owner (+100 Pts)")
                }: ${item.itemName}`}
                onClick={() => handleMarkAsFound(item.id, item)}
              >
                {item.type === "lost"
                  ? td("Confirm Found & Returned (+100 Pts)")
                  : td("Confirm Returned to Owner (+100 Pts)")}
              </button>
            ) : (
              <div className="resolved-confirmation-tag" role="status">
                <span>{td("Owned by another campus member")}</span>
              </div>
            )
          ) : (
            <div className="resolved-confirmation-tag">
              <span aria-hidden="true">✓ </span>
              <span>{td("Item Verified & Handed Over • 100 Pts Awarded")}</span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default ItemCard;
