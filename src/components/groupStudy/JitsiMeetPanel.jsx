import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  FlaskConical,
  LayoutGrid,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  PhoneOff,
  PictureInPicture2,
  RefreshCw,
  ShieldAlert,
  Users,
  Video,
  VideoOff
} from "lucide-react";
import { JITSI_DOMAIN, loadJitsiExternalApi } from "../../utils/jitsiLoader";
import DemoMeetingGrid, { DEMO_PARTICIPANTS } from "./DemoMeetingGrid";

/**
 * Embedded Jitsi Meet video conferencing component using the official Jitsi Meet IFrame API.
 * Uses supported methods: constructor, addListener, executeCommand, getParticipantsInfo, and dispose.
 */
export default function JitsiMeetPanel({
  room,
  displayName,
  email,
  autoJoin = true,
  isFloating = false,
  isFloatingCompact = false,
  isSidebarOpen = true,
  activeSidebarTab = "participants",
  isDemoMode = false,
  isPipActive = false,
  apiRefBridge,
  dominantSpeakerId,
  onDominantSpeakerChange,
  onMediaStateChange,
  onToggleDemoMode,
  onToggleSidebarTab,
  onOpenPip,
  onMinimize,
  onExpand,
  onLeaveMeeting,
  onConferenceParticipantsChange
}) {
  const stageRef = useRef(null);
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const onLeaveRef = useRef(onLeaveMeeting);
  const onParticipantsRef = useRef(onConferenceParticipantsChange);
  const onSpeakerRef = useRef(onDominantSpeakerChange);
  const onMediaRef = useRef(onMediaStateChange);

  useEffect(() => {
    onLeaveRef.current = onLeaveMeeting;
    onParticipantsRef.current = onConferenceParticipantsChange;
    onSpeakerRef.current = onDominantSpeakerChange;
    onMediaRef.current = onMediaStateChange;
  }, [onLeaveMeeting, onConferenceParticipantsChange, onDominantSpeakerChange, onMediaStateChange]);

  const [status, setStatus] = useState(autoJoin ? "loading" : "idle"); // "idle" | "loading" | "connected" | "error"
  const [errorMessage, setErrorMessage] = useState("");
  const [deviceWarning, setDeviceWarning] = useState("");
  const [sessionSeed, setSessionSeed] = useState(0);

  // Real Jitsi conference states synced via official listeners (kept strictly separate from Demo Mode)
  const [isAudioMuted, setIsAudioMuted] = useState(true);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isTileViewOn, setIsTileViewOn] = useState(true);
  const [realParticipants, setRealParticipants] = useState([]);
  const [showParticipantStrip, setShowParticipantStrip] = useState(false);

  // Demo Mode local toggle state (independent of Real Jitsi state)
  const [demoLocalMicMuted, setDemoLocalMicMuted] = useState(false);
  const [demoLocalCamMuted, setDemoLocalCamMuted] = useState(false);

  // ResizeObserver keeps Jitsi iframe matched to stage dimensions without recreating iframe
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === "undefined") return undefined;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !containerRef.current) return;
      const iframe = containerRef.current.querySelector("iframe");
      if (iframe) {
        iframe.style.width = "100%";
        iframe.style.height = "100%";
      }
    });

    observer.observe(stageEl);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!autoJoin && sessionSeed === 0) return undefined;

    let cancelled = false;
    let instance = null;
    let fallbackTimer = null;

    const probeMediaPermissions = async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        stream.getTracks().forEach((track) => track.stop());
        if (!cancelled) setDeviceWarning("");
      } catch (err) {
        if (cancelled) return;
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setDeviceWarning(
            "Camera or microphone permission is blocked in your browser. Allow Camera & Mic in the address bar lock icon, then click Retry Camera."
          );
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setDeviceWarning(
            "Camera appears busy in another app or browser tab. Close other video apps and click Retry Camera."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setDeviceWarning(
            "No physical camera was detected on this device. You can continue with audio or use Demo Mode."
          );
        } else {
          // Try video-only probe in case only microphone failed
          try {
            const videoOnlyStream = await navigator.mediaDevices.getUserMedia({ video: true });
            videoOnlyStream.getTracks().forEach((track) => track.stop());
            if (!cancelled) setDeviceWarning("");
          } catch {
            // Keep non-fatal; Jitsi will emit cameraError if webcam capture fails
          }
        }
      }
    };

    const mountJitsi = async () => {
      setStatus("loading");
      setErrorMessage("");
      try {
        await probeMediaPermissions();
        if (cancelled) return;

        const JitsiExternalAPI = await loadJitsiExternalApi();
        if (cancelled || !containerRef.current) return;

        containerRef.current.innerHTML = "";

        const options = {
          roomName: room.jitsiRoomName,
          width: "100%",
          height: "100%",
          parentNode: containerRef.current,
          userInfo: {
            displayName: displayName || "UniSphere Student",
            ...(email ? { email } : {})
          },
          configOverwrite: {
            startWithAudioMuted: true,
            startWithVideoMuted: false,
            startAudioOnly: false,
            disableInitialGUM: false,
            prejoinPageEnabled: false,
            prejoinConfig: { enabled: false },
            disableDeepLinking: true,
            enableWelcomePage: false,
            disableTileView: false,
            pip: {
              enableBrowserPiP: true,
              showToolbarButton: true
            },
            toolbarButtons: [
              "microphone",
              "camera",
              "desktop",
              "raisehand",
              "tileview",
              "fullscreen",
              "hangup"
            ]
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            MOBILE_APP_PROMO: false,
            TILE_VIEW_MAX_COLUMNS: 4,
            FILM_STRIP_MAX_HEIGHT: 120,
            DEFAULT_REMOTE_DISPLAY_NAME: "UniSphere Student"
          }
        };

        instance = new JitsiExternalAPI(JITSI_DOMAIN, options);
        apiRef.current = instance;
        if (apiRefBridge) apiRefBridge.current = instance;

        // Ensure iframe explicitly allows camera, mic, screen share, and PiP without shrinking
        const iframeEl = containerRef.current.querySelector("iframe");
        if (iframeEl) {
          iframeEl.setAttribute(
            "allow",
            "camera *; microphone *; display-capture *; autoplay *; clipboard-write *; picture-in-picture *"
          );
          iframeEl.style.width = "100%";
          iframeEl.style.height = "100%";
          iframeEl.style.border = "0";
          iframeEl.style.display = "block";
          iframeEl.addEventListener(
            "load",
            () => {
              if (cancelled) return;
              if (fallbackTimer) {
                clearTimeout(fallbackTimer);
                fallbackTimer = null;
              }
              setStatus((prev) => (prev === "loading" ? "connected" : prev));
            },
            { once: true }
          );
        }

        const syncParticipantRoster = () => {
          if (!instance || cancelled) return;
          try {
            const info = instance.getParticipantsInfo?.();
            if (Array.isArray(info)) {
              setRealParticipants(info);
              onParticipantsRef.current?.(info);
            }
          } catch {
            // Ignore if iframe not ready yet
          }
        };

        instance.addListener("videoConferenceJoined", (joinedInfo) => {
          if (cancelled) return;
          if (fallbackTimer) {
            clearTimeout(fallbackTimer);
            fallbackTimer = null;
          }
          setStatus("connected");
          try {
            instance.executeCommand("setTileView", true);
            setIsTileViewOn(true);
          } catch {
            // Ignore if tileview toggle unavailable
          }

          // Sync real video/audio mute state from Jitsi so toolbar reflects actual camera state
          Promise.resolve(instance.isVideoMuted?.())
            .then((muted) => {
              if (!cancelled && typeof muted === "boolean") {
                setIsVideoMuted(muted);
                onMediaRef.current?.({ isVideoMuted: muted });
                if (!muted) setDeviceWarning("");
              }
            })
            .catch(() => {});

          Promise.resolve(instance.isAudioMuted?.())
            .then((muted) => {
              if (!cancelled && typeof muted === "boolean") {
                setIsAudioMuted(muted);
                onMediaRef.current?.({ isAudioMuted: muted });
              }
            })
            .catch(() => {});

          if (joinedInfo?.id) {
            onSpeakerRef.current?.(joinedInfo.id);
          }
          syncParticipantRoster();
        });

        instance.addListener("cameraError", (evt) => {
          if (cancelled) return;
          const detail = evt?.message || evt?.type || "Camera permission or hardware error.";
          setIsVideoMuted(true);
          onMediaRef.current?.({ isVideoMuted: true });
          setDeviceWarning(
            `Camera unavailable (${detail}). Check browser camera permission or close apps using your webcam, then click Retry Camera.`
          );
        });

        instance.addListener("micError", (evt) => {
          if (cancelled) return;
          const detail = evt?.message || evt?.type || "Microphone error.";
          setIsAudioMuted(true);
          onMediaRef.current?.({ isAudioMuted: true });
          setDeviceWarning((prev) =>
            prev || `Microphone issue (${detail}). Allow microphone access or check your input device.`
          );
        });

        instance.addListener("participantJoined", () => {
          syncParticipantRoster();
        });

        instance.addListener("participantLeft", () => {
          syncParticipantRoster();
        });

        instance.addListener("dominantSpeakerChanged", (evt) => {
          if (!cancelled && evt?.id) {
            onSpeakerRef.current?.(evt.id);
          }
        });

        instance.addListener("audioMuteStatusChanged", (evt) => {
          if (!cancelled) {
            const nextMuted = Boolean(evt?.muted);
            setIsAudioMuted(nextMuted);
            onMediaRef.current?.({ isAudioMuted: nextMuted });
          }
        });

        instance.addListener("videoMuteStatusChanged", (evt) => {
          if (!cancelled) {
            const nextMuted = Boolean(evt?.muted);
            setIsVideoMuted(nextMuted);
            onMediaRef.current?.({ isVideoMuted: nextMuted });
            if (!nextMuted) setDeviceWarning("");
          }
        });

        instance.addListener("screenSharingStatusChanged", (evt) => {
          if (!cancelled) {
            const sharing = Boolean(evt?.on);
            setIsScreenSharing(sharing);
            onMediaRef.current?.({ isScreenSharing: sharing });
          }
        });

        instance.addListener("videoConferenceLeft", () => {
          if (!cancelled) {
            onLeaveRef.current?.();
          }
        });

        instance.addListener("readyToClose", () => {
          if (!cancelled) {
            onLeaveRef.current?.();
          }
        });

        instance.addListener("errorOccurred", (evt) => {
          if (cancelled) return;
          const msg = evt?.error?.message || evt?.error?.name || "";
          if (evt?.error?.isFatal) {
            setStatus("error");
            setErrorMessage(msg || "A Jitsi connection error occurred.");
          }
        });

        // Reveal the mounted Jitsi iframe even if browser suppresses synthetic iframe load callback
        fallbackTimer = setTimeout(() => {
          if (!cancelled) {
            setStatus((prev) => (prev === "loading" ? "connected" : prev));
          }
        }, 2500);
      } catch (err) {
        if (!cancelled) {
          setStatus("error");
          setErrorMessage(
            err?.message || "Unable to connect to Jitsi Meet video service."
          );
        }
      }
    };

    mountJitsi();

    return () => {
      cancelled = true;
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch {
          // Ignore disposal errors on teardown
        }
        apiRef.current = null;
        if (apiRefBridge) apiRefBridge.current = null;
      }
    };
  }, [room.id, room.jitsiRoomName, displayName, email, autoJoin, sessionSeed, apiRefBridge]);

  const executeJitsiCommand = (command, ...args) => {
    if (!apiRef.current) return;
    try {
      apiRef.current.executeCommand(command, ...args);
    } catch {
      // Ignore if iframe is disconnected
    }
  };

  const handleMicToggle = () => {
    if (isDemoMode) {
      const next = !demoLocalMicMuted;
      setDemoLocalMicMuted(next);
      onMediaRef.current?.({ isAudioMuted: next });
      return;
    }
    executeJitsiCommand("toggleAudio");
  };

  const handleCamToggle = () => {
    if (isDemoMode) {
      const next = !demoLocalCamMuted;
      setDemoLocalCamMuted(next);
      onMediaRef.current?.({ isVideoMuted: next });
      return;
    }
    if (isVideoMuted) {
      setDeviceWarning("");
    }
    executeJitsiCommand("toggleVideo");
  };

  const handleRetryCamera = async () => {
    setDeviceWarning("");
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        setDeviceWarning(
          err?.name === "NotAllowedError"
            ? "Camera access is still blocked in browser site settings."
            : err?.message || "Camera device is unavailable."
        );
        return;
      }
    }
    if (isVideoMuted) {
      executeJitsiCommand("toggleVideo");
    } else {
      handleRetryConnect();
    }
  };

  const handleTileViewToggle = () => {
    const next = !isTileViewOn;
    setIsTileViewOn(next);
    executeJitsiCommand("setTileView", next);
  };

  const handleHangup = () => {
    executeJitsiCommand("hangup");
    if (apiRef.current) {
      try {
        apiRef.current.dispose();
      } catch {
        // Ignore
      }
      apiRef.current = null;
      if (apiRefBridge) apiRefBridge.current = null;
    }
    onLeaveMeeting?.();
  };

  const handleRetryConnect = () => {
    setErrorMessage("");
    setStatus("loading");
    setSessionSeed((s) => s + 1);
  };

  const handleChatToggle = () => {
    if (onToggleSidebarTab) {
      onToggleSidebarTab("chat");
    } else {
      executeJitsiCommand("toggleChat");
    }
  };

  const handleParticipantsToggle = () => {
    if (onToggleSidebarTab) {
      onToggleSidebarTab("participants");
    } else {
      executeJitsiCommand("toggleParticipantsPane", true);
    }
  };

  const effectiveMicMuted = isDemoMode ? demoLocalMicMuted : isAudioMuted;
  const effectiveCamMuted = isDemoMode ? demoLocalCamMuted : isVideoMuted;
  const controlsReady = isDemoMode || status === "connected";

  // Build visible real participant roster tiles (if joined via Jitsi API)
  const visibleRealTiles =
    realParticipants.length > 0
      ? realParticipants
      : status === "connected"
      ? [{ participantId: "local-self", displayName: displayName || "You" }]
      : [];

  useEffect(() => {
    const canShowStrip = !isFloating && !isDemoMode && status === "connected";
    if (!canShowStrip) {
      setShowParticipantStrip(false);
      return undefined;
    }

    setShowParticipantStrip(true);
    const hideTimer = window.setTimeout(() => setShowParticipantStrip(false), 5000);
    return () => window.clearTimeout(hideTimer);
  }, [isFloating, isDemoMode, realParticipants.length, status]);

  return (
    <section
      className={`jitsi-fullscreen-panel ${isFloating ? "is-floating-mode" : ""} ${
        isFloating && isFloatingCompact ? "is-floating-compact" : ""
      }`}
      aria-label="Live Video Study Conference"
    >
      {/* Private room honest limitation notice */}
      {!isFloating && !isDemoMode && room.visibility === "private" && (
        <div className="jitsi-security-note" role="note">
          <ShieldAlert size={13} aria-hidden="true" />
          <span>
            Prototype Notice: Public <code>meet.jit.si</code> rooms do not enforce backend JWT
            authorization. Host approvals &amp; room codes apply locally in this browser.
          </span>
        </div>
      )}

      {/* Camera / Microphone permission or hardware diagnostic warning */}
      {!isFloating && !isDemoMode && deviceWarning && (
        <div className="jitsi-device-warning" role="alert">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>{deviceWarning}</span>
          <div className="jitsi-device-actions">
            <button type="button" onClick={handleRetryCamera} className="btn-retry-cam">
              Retry Camera
            </button>
            <button
              type="button"
              onClick={() => setDeviceWarning("")}
              className="btn-dismiss-cam"
              aria-label="Dismiss camera warning"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Stage Viewport (always keeps Jitsi iframe mounted underneath Demo overlay) */}
      <div ref={stageRef} className="jitsi-stage-fill">
        {isDemoMode && (
          <DemoMeetingGrid
            roomTitle={room.title}
            isFloating={isFloating}
            isLocalMicMuted={demoLocalMicMuted}
            isLocalCamMuted={demoLocalCamMuted}
            onExitDemo={onToggleDemoMode}
          />
        )}

        {!isDemoMode && status === "loading" && (
          <div className="jitsi-overlay-state">
            <div className="jitsi-spinner" aria-hidden="true" />
            <p className="jitsi-state-title">Joining Jitsi Meet Conference...</p>
            <p className="jitsi-state-sub">
              Allow camera and microphone permissions in your browser when prompted.
            </p>
          </div>
        )}

        {!isDemoMode && status === "error" && (
          <div className="jitsi-overlay-state jitsi-error-state" role="alert">
            <AlertTriangle size={34} aria-hidden="true" />
            <p className="jitsi-state-title">Could Not Load Live Jitsi Video</p>
            <p className="jitsi-state-sub">
              {errorMessage ||
                "The external Jitsi Meet IFrame script could not be reached from your browser."}
            </p>
            <div className="jitsi-error-actions">
              <button type="button" onClick={handleRetryConnect} className="btn-retry-jitsi">
                <RefreshCw size={14} aria-hidden="true" />
                <span>Retry Jitsi</span>
              </button>
              {onToggleDemoMode && (
                <button type="button" onClick={onToggleDemoMode} className="btn-demo-fallback">
                  <FlaskConical size={14} aria-hidden="true" />
                  <span>Open Demo Mode (4 Participants)</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Real Jitsi IFrame Container — kept mounted across Demo toggle & Floating switches */}
        <div
          ref={containerRef}
          className={`jitsi-iframe-mount ${isDemoMode ? "is-hidden-behind-demo" : ""}`}
          data-jitsi-room={room.jitsiRoomName}
        />

        {/* Visible Real Participant Tiles Overlay Strip (so connected Jitsi attendees + active speaker are always clearly visible) */}
        {!isFloating && !isDemoMode && showParticipantStrip && visibleRealTiles.length > 0 && (
          <div className="real-participants-strip" aria-label="Visible live Jitsi participants">
            {visibleRealTiles.map((p, idx) => {
              const pName = p.displayName || p.formattedDisplayName || `Student ${idx + 1}`;
              const pInitials = pName
                .split(/\s+/)
                .filter(Boolean)
                .map((x) => x[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              const isSpeaker = p.participantId === dominantSpeakerId;
              const isSelf = idx === 0;
              return (
                <div
                  key={p.participantId || idx}
                  className={`real-tile-chip ${isSpeaker ? "is-speaking" : ""}`}
                >
                  <span className="real-tile-avatar">{pInitials || "ST"}</span>
                  <span className="real-tile-name">{pName}</span>
                  {isSelf && effectiveCamMuted && (
                    <VideoOff size={11} className="tile-muted-icon" title="Camera Off" />
                  )}
                  {isSelf && effectiveMicMuted && (
                    <MicOff size={11} className="tile-muted-icon" title="Mic Muted" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Consistent Bottom Controls Bar (Full-Screen & Floating Mini Modes) */}
      <div
        className={`meeting-bottom-dock ${isFloating ? "is-floating-dock" : ""}`}
        role="toolbar"
        aria-label="Live meeting controls"
      >
        <button
          type="button"
          onClick={handleMicToggle}
          disabled={!controlsReady}
          className={`meet-ctrl-btn ${effectiveMicMuted ? "is-muted" : "is-active"}`}
          aria-pressed={!effectiveMicMuted}
          aria-label={effectiveMicMuted ? "Unmute Microphone" : "Mute Microphone"}
          title={effectiveMicMuted ? "Unmute Microphone" : "Mute Microphone"}
        >
          {effectiveMicMuted ? (
            <MicOff size={16} aria-hidden="true" />
          ) : (
            <Mic size={16} aria-hidden="true" />
          )}
          {!isFloating && (
            <span className="meet-ctrl-label">{effectiveMicMuted ? "Mic Off" : "Mic On"}</span>
          )}
        </button>

        <button
          type="button"
          onClick={handleCamToggle}
          disabled={!controlsReady}
          className={`meet-ctrl-btn ${effectiveCamMuted ? "is-muted" : "is-active"}`}
          aria-pressed={!effectiveCamMuted}
          aria-label={effectiveCamMuted ? "Turn Camera On" : "Turn Camera Off"}
          title={effectiveCamMuted ? "Turn Camera On" : "Turn Camera Off"}
        >
          {effectiveCamMuted ? (
            <VideoOff size={16} aria-hidden="true" />
          ) : (
            <Video size={16} aria-hidden="true" />
          )}
          {!isFloating && (
            <span className="meet-ctrl-label">{effectiveCamMuted ? "Cam Off" : "Cam On"}</span>
          )}
        </button>

        {!isFloating && (
          <button
            type="button"
            onClick={() => executeJitsiCommand("toggleShareScreen")}
            disabled={status !== "connected" || isDemoMode}
            className={`meet-ctrl-btn ${isScreenSharing ? "is-sharing" : ""}`}
            aria-pressed={isScreenSharing}
            aria-label={isScreenSharing ? "Stop Screen Sharing" : "Share Screen"}
            title="Share Screen"
          >
            <MonitorUp size={16} aria-hidden="true" />
            <span className="meet-ctrl-label">{isScreenSharing ? "Sharing" : "Share Screen"}</span>
          </button>
        )}

        {!isFloating && <span className="meet-dock-divider" aria-hidden="true" />}

        {!isFloating && (
          <button
            type="button"
            onClick={handleChatToggle}
            className={`meet-ctrl-btn ${
              isSidebarOpen && activeSidebarTab === "chat" ? "is-panel-active" : ""
            }`}
            aria-pressed={isSidebarOpen && activeSidebarTab === "chat"}
            aria-label="Toggle Group Chat"
            title="Group Chat"
          >
            <MessageSquare size={16} aria-hidden="true" />
            <span className="meet-ctrl-label">Chat</span>
          </button>
        )}

        {!isFloating && (
          <button
            type="button"
            onClick={handleParticipantsToggle}
            className={`meet-ctrl-btn ${
              isSidebarOpen && activeSidebarTab === "participants" ? "is-panel-active" : ""
            }`}
            aria-pressed={isSidebarOpen && activeSidebarTab === "participants"}
            aria-label="Toggle Participants List"
            title="Participants"
          >
            <Users size={16} aria-hidden="true" />
            <span className="meet-ctrl-label">Participants</span>
          </button>
        )}

        {isFloating && onOpenPip && (
          <button
            type="button"
            onClick={onOpenPip}
            className={`meet-ctrl-btn ${isPipActive ? "is-panel-active" : ""}`}
            aria-pressed={isPipActive}
            aria-label="Open Picture-in-Picture Floating Window"
            title="Picture-in-Picture (Always-on-Top Window)"
          >
            <PictureInPicture2 size={15} aria-hidden="true" />
          </button>
        )}

        {isFloating && onExpand && (
          <button
            type="button"
            onClick={onExpand}
            className="meet-ctrl-btn is-expand-btn"
            aria-label="Restore Full Meeting"
            title="Restore Full Meeting"
          >
            <Maximize2 size={15} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={handleHangup}
          className="meet-ctrl-btn meet-ctrl-leave"
          aria-label="Leave Meeting"
          title="Leave Meeting (Caller Only)"
        >
          <PhoneOff size={16} aria-hidden="true" />
          {!isFloating && <span className="meet-ctrl-label">Leave</span>}
        </button>
      </div>
    </section>
  );
}
