import { useEffect, useState } from "react";
import { Crown, FlaskConical, Mic, MicOff, Video, VideoOff, X } from "lucide-react";

export const DEMO_PARTICIPANTS = [
  {
    id: "demo-aditi",
    name: "Aditi Sharma",
    initials: "AS",
    role: "Host",
    micOn: true,
    camOn: true,
    accent: "#6B1E2D",
    statusText: "Presenting SQL & BCNF Notes"
  },
  {
    id: "demo-shweta",
    name: "Shweta Verma",
    initials: "SV",
    role: "Student",
    micOn: false,
    camOn: true,
    accent: "#059669",
    statusText: "Following Lecture Deck"
  },
  {
    id: "demo-gungun",
    name: "Gungun Patel",
    initials: "GP",
    role: "Student",
    micOn: true,
    camOn: false,
    accent: "#D97706",
    statusText: "Camera Off · Audio Active"
  },
  {
    id: "demo-aanvi",
    name: "Aanvi Rao",
    initials: "AR",
    role: "Student",
    micOn: false,
    camOn: false,
    accent: "#2563EB",
    statusText: "Camera Off · Muted"
  }
];

export default function DemoMeetingGrid({
  roomTitle,
  isFloating = false,
  isLocalMicMuted = true,
  isLocalCamMuted = false,
  onExitDemo
}) {
  const [speakerIndex, setSpeakerIndex] = useState(0);

  // Subtle realistic active-speaker cycling across mic-enabled demo participants
  useEffect(() => {
    const speakingIndices = [0, 2];
    let step = 0;
    const timer = setInterval(() => {
      step = (step + 1) % speakingIndices.length;
      setSpeakerIndex(speakingIndices[step]);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const visibleParticipants = isFloating ? DEMO_PARTICIPANTS.slice(0, 4) : DEMO_PARTICIPANTS;

  return (
    <div className={`demo-grid-container ${isFloating ? "is-floating" : ""}`} aria-label="Demo Mode Participant Tiles">
      {!isFloating && (
        <div className="demo-mode-banner" role="status">
          <div className="demo-banner-left">
            <FlaskConical size={15} aria-hidden="true" />
            <span>
              <strong>DEMO MODE — Simulated Evaluation View:</strong> Showing{" "}
              {DEMO_PARTICIPANTS.length} sample participants (not connected to real Jitsi attendees)
              for &quot;{roomTitle}&quot;.
            </span>
          </div>
          {onExitDemo && (
            <button type="button" onClick={onExitDemo} className="btn-exit-demo">
              <X size={13} aria-hidden="true" />
              <span>Exit Demo Mode</span>
            </button>
          )}
        </div>
      )}

      <div className={`demo-tiles-grid ${isFloating ? "is-compact-grid" : ""}`}>
        {visibleParticipants.map((person, idx) => {
          const isHostTile = idx === 0;
          // Mirror user's local mic/cam toolbar toggles onto the primary Demo Host tile for evaluation
          const effectiveMicOn = isHostTile ? !isLocalMicMuted : person.micOn;
          const effectiveCamOn = isHostTile ? !isLocalCamMuted : person.camOn;
          const isSpeaking = idx === speakerIndex && effectiveMicOn;

          return (
            <article
              key={person.id}
              className={`demo-video-tile ${isSpeaking ? "is-active-speaker" : ""} ${
                effectiveCamOn ? "cam-on" : "cam-off"
              }`}
            >
              {/* Simulated Video Stream Visual OR Camera-Off Avatar */}
              {effectiveCamOn ? (
                <div
                  className="demo-simulated-feed"
                  style={{
                    background: `radial-gradient(circle at 30% 25%, ${person.accent}66, #1C1917 78%)`
                  }}
                >
                  <div className="demo-feed-avatar-glow" style={{ backgroundColor: person.accent }}>
                    {person.initials}
                  </div>
                  {!isFloating && (
                    <span className="demo-feed-caption">{person.statusText}</span>
                  )}
                </div>
              ) : (
                <div className="demo-cam-off-stage">
                  <div className="demo-initials-avatar" style={{ backgroundColor: person.accent }}>
                    {person.initials}
                  </div>
                  {!isFloating && (
                    <span className="demo-cam-off-hint">
                      <VideoOff size={12} aria-hidden="true" /> Camera Off
                    </span>
                  )}
                </div>
              )}

              {/* Top Left Badges: DEMO tag + Host tag */}
              <div className="demo-tile-top-badges">
                <span className="demo-badge-tag">DEMO</span>
                {person.role === "Host" ? (
                  <span className="demo-role-badge host">
                    <Crown size={10} aria-hidden="true" /> Host
                  </span>
                ) : (
                  <span className="demo-role-badge student">Student</span>
                )}
              </div>

              {/* Bottom Overlay: Name + Mic / Cam indicators */}
              <div className="demo-tile-footer">
                <span className="demo-tile-name">{person.name}</span>
                <div className="demo-tile-media-icons">
                  <span
                    className={`demo-media-dot ${effectiveMicOn ? "on" : "muted"}`}
                    title={effectiveMicOn ? "Mic On" : "Mic Muted"}
                  >
                    {effectiveMicOn ? <Mic size={11} /> : <MicOff size={11} />}
                  </span>
                  {!isFloating && (
                    <span
                      className={`demo-media-dot ${effectiveCamOn ? "on" : "muted"}`}
                      title={effectiveCamOn ? "Camera On" : "Camera Off"}
                    >
                      {effectiveCamOn ? <Video size={11} /> : <VideoOff size={11} />}
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
