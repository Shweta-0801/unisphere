import { useLanguage } from "../../context/LanguageContext";
import { REWARD_COST_POINTS, isRewardExpired } from "../../utils/lostFoundService";
import ItemCard from "./ItemCard";

function MyReportsPoints({
  activeSection,
  reports,
  reportsFilter,
  setReportsFilter,
  resolvedCount,
  isReportExpired,
  formatTimeAgo,
  formatDate,
  handleMarkAsFound,
  points,
  reward,
  rewards = [],
  now,
  studentName = "Student",
  onRedeemReward,
  isRedeeming = false,
  redeemError = "",
}) {
  const { td } = useLanguage();

  const filteredReports = reports.filter((item) => {
    if (reportsFilter === "active") {
      return item.status === "active" && !isReportExpired(item);
    }
    if (reportsFilter === "resolved") {
      return item.status === "resolved";
    }
    if (reportsFilter === "expired") {
      return isReportExpired(item) && item.status !== "resolved";
    }
    return true;
  });

  const canRedeem = points >= REWARD_COST_POINTS;
  const activeRewardExpired = reward ? isRewardExpired(reward, now) : false;

  return (
    <>
      {/* =====================================================
          MY REPORTS SECTION (USER-SCOPED VIEW)
          ===================================================== */}
      {activeSection === "my-reports" && (
        <section
          className="lostfound-section lostfound-reports-section"
          aria-labelledby="my-reports-heading"
        >
          <div className="reports-filter-bar">
            <div className="filter-title-group">
              <h2 id="my-reports-heading" className="section-title">
                {studentName}&apos;s {td("Submitted Reports")}
              </h2>
              <span className="section-subtitle">
                {td(
                  "All reports submitted by your account. Active reports remain on the campus map for 3 hours; expired reports remain permanently archived in your history."
                )}
              </span>
            </div>

            <div className="filter-chips-list" role="group" aria-label={td("Filter my reports")}>
              <button
                type="button"
                aria-pressed={reportsFilter === "all"}
                className={`filter-chip ${reportsFilter === "all" ? "active" : ""}`}
                onClick={() => setReportsFilter("all")}
              >
                {td("All Reports")} ({reports.length})
              </button>

              <button
                type="button"
                aria-pressed={reportsFilter === "active"}
                className={`filter-chip ${reportsFilter === "active" ? "active" : ""}`}
                onClick={() => setReportsFilter("active")}
              >
                {td("Active on Map")} (
                {reports.filter((r) => r.status === "active" && !isReportExpired(r)).length})
              </button>

              <button
                type="button"
                aria-pressed={reportsFilter === "resolved"}
                className={`filter-chip ${reportsFilter === "resolved" ? "active" : ""}`}
                onClick={() => setReportsFilter("resolved")}
              >
                {td("Resolved")} ({resolvedCount})
              </button>

              <button
                type="button"
                aria-pressed={reportsFilter === "expired"}
                className={`filter-chip ${reportsFilter === "expired" ? "active" : ""}`}
                onClick={() => setReportsFilter("expired")}
              >
                {td("Expired > 3h")} (
                {reports.filter((r) => isReportExpired(r) && r.status !== "resolved").length})
              </button>
            </div>
          </div>

          <div className="reports-cards-grid">
            {filteredReports.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                expired={isReportExpired(item)}
                formatTimeAgo={formatTimeAgo}
                formatDate={formatDate}
                handleMarkAsFound={handleMarkAsFound}
                canResolve={true}
              />
            ))}

            {filteredReports.length === 0 && (
              <div className="empty-state-box full-width">
                <p>
                  {reports.length === 0
                    ? td("You have not submitted any lost or found reports yet.")
                    : td("No reports match the selected filter category.")}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* =====================================================
          MY POINTS & REWARDS SECTION (USER-SCOPED VIEW)
          ===================================================== */}
      {activeSection === "my-points" && (
        <section
          className="lostfound-section lostfound-points-section"
          aria-labelledby="my-points-heading"
        >
          <div className="lostfound-card points-overview-card">
            <div className="points-header-row">
              <div>
                <span className="points-pre-title">{td("COMMUNITY REWARD BALANCE")}</span>
                <h2 id="my-points-heading" className="points-main-title">
                  {studentName}&apos;s {td("Points Ledger")}
                </h2>
                <p className="points-desc-text">
                  {td(
                    "Earn 100 points for every recovered item once the receiver confirms handover. Redeem 1,000 points to claim a one-day campus outlet discount voucher!"
                  )}
                </p>
              </div>

              <div className="points-badge-display">
                <span className="points-number">{points}</span>
                <span className="points-label">{td("Available Points")}</span>
              </div>
            </div>

            <div className="points-progress-block">
              <div className="progress-labels-row">
                <span className="progress-goal-text">
                  {td("Progress to 1,000-Point Food Voucher")}
                </span>
                <span className="progress-fraction">
                  {points} / {REWARD_COST_POINTS} {td("Points")}
                </span>
              </div>

              <div
                className="progress-track"
                role="progressbar"
                aria-label={td("Progress toward 1,000-point campus food voucher")}
                aria-valuenow={Math.min(REWARD_COST_POINTS, points)}
                aria-valuemin={0}
                aria-valuemax={REWARD_COST_POINTS}
              >
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(100, (points / REWARD_COST_POINTS) * 100)}%`,
                  }}
                ></div>
              </div>

              <div className="progress-helper-text">
                {canRedeem ? (
                  <span className="text-green font-medium">
                    <span aria-hidden="true">✓ </span>
                    {td(
                      "1,000-point threshold reached! You can redeem a 1-day campus outlet discount voucher below."
                    )}
                  </span>
                ) : (
                  <span>
                    {REWARD_COST_POINTS - points}{" "}
                    {td(
                      "more points required to redeem a one-day campus outlet discount voucher."
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="lostfound-card reward-voucher-card">
            <div className="reward-card-header reward-card-header-row">
              <div>
                <h3 className="reward-title">{td("Campus Outlet Discount Voucher")}</h3>
                <span className="reward-sub">
                  {td("1-Day Valid Voucher • Redeemable at 1,000 points")}
                </span>
              </div>

              <button
                type="button"
                className="unisphere-btn unisphere-btn-primary"
                disabled={!canRedeem || isRedeeming}
                aria-busy={isRedeeming}
                aria-disabled={!canRedeem || isRedeeming}
                onClick={onRedeemReward}
              >
                {isRedeeming
                  ? td("Redeeming Voucher...")
                  : canRedeem
                  ? td("Redeem Voucher (1,000 Pts)")
                  : `${td("Need")} ${REWARD_COST_POINTS - points} ${td("More Pts")}`}
              </button>
            </div>

            {redeemError && (
              <div className="form-error-alert" role="alert" aria-live="assertive">
                <span>{td(redeemError)}</span>
              </div>
            )}

            {reward ? (
              <div className="unlocked-voucher-content">
                <div className="voucher-highlight-banner">
                  <span className="voucher-outlet">
                    {td(reward.outlet || "Campus Food Court & Cafe")}
                  </span>
                  <span className="voucher-amount">
                    {td(reward.discount || "25% OFF Meal Voucher")}
                  </span>
                </div>

                <div className="voucher-details-grid">
                  <div className="voucher-detail-col">
                    <span className="detail-name">{td("Voucher Code")}</span>
                    <span className="detail-value voucher-code-text">
                      {reward.voucherCode}
                    </span>
                  </div>

                  <div className="voucher-detail-col">
                    <span className="detail-name">{td("Date Issued")}</span>
                    <span className="detail-value">
                      {formatDate(reward.issuedAt)}
                    </span>
                  </div>

                  <div className="voucher-detail-col">
                    <span className="detail-name">{td("Expiry Date (1-Day Validity)")}</span>
                    <span className="detail-value">
                      {formatDate(reward.expiresAt)}
                    </span>
                  </div>

                  <div className="voucher-detail-col">
                    <span className="detail-name">{td("Status")}</span>
                    {activeRewardExpired ? (
                      <span className="voucher-status-badge status-expired">
                        <span aria-hidden="true">⏱ </span>
                        {td("Reward Expired (>24h)")}
                      </span>
                    ) : (
                      <span className="voucher-status-badge status-valid">
                        <span aria-hidden="true">✓ </span>
                        {td("Active • Valid for 24 Hours")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="voucher-rules-footer">
                  <p>
                    {td(
                      "Present this voucher code at any campus food outlet counter within 24 hours of issuance to redeem your configured discount voucher."
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="locked-voucher-state">
                <div className="locked-shield-icon" aria-hidden="true">
                  <span className="shield-emoji">🎫</span>
                </div>

                <h4 className="locked-title">{td("No Voucher Redeemed Yet")}</h4>
                <p className="locked-desc">
                  {td(
                    "Report and verify returned belongings to earn 1,000 points, then click Redeem Voucher above to generate your official 24-hour campus food voucher."
                  )}
                </p>
              </div>
            )}

            {rewards.length > 1 && (
              <div className="reward-history-list" aria-label={td("Past redeemed vouchers")}>
                <h4 className="reward-history-heading">
                  {td("Your Reward Redemption History")} ({rewards.length})
                </h4>
                <ul className="reward-history-items">
                  {rewards.map((entry) => {
                    const entryExpired = isRewardExpired(entry, now);
                    return (
                      <li key={entry.id} className="reward-history-row">
                        <span className="voucher-code-text">{entry.voucherCode}</span>
                        <span>{formatDate(entry.issuedAt)}</span>
                        <span
                          className={`voucher-status-badge ${
                            entryExpired ? "status-expired" : "status-valid"
                          }`}
                        >
                          {entryExpired ? td("Expired") : td("Active")}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}

export default MyReportsPoints;
