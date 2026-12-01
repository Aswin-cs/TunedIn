"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Track } from "@/data/tracks";
import { useMusicPlayer } from "@/context/MusicPlayerContext";
import {
  extractPosterColors,
  buildFallbackPalette,
  PosterPalette,
} from "@/lib/extractPosterColors";
import DragSlider from "@/components/DragSlider";
import styles from "./song.module.css";

interface SongPlayerClientProps {
  initialTrack: Track;
}

export default function SongPlayerClient({ initialTrack }: SongPlayerClientProps) {
  const router = useRouter();
  const { data: session, status } = useSession();

  const {
    currentTrack: globalTrack,
    isPlaying,
    currentTimeSec,
    durationSec,
    progress: progressPercent,
    volume,
    isMuted,
    isShuffle,
    isRepeat,
    playbackSpeed,
    isLiked,
    playTrack,
    togglePlay,
    seekPercent,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
    setPlaybackSpeed,
    toggleLike,
    isPipOpen,
    togglePip,
  } = useMusicPlayer();

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [playerAvatarFailed, setPlayerAvatarFailed] = useState<boolean>(false);
  const [failedPosterUrl, setFailedPosterUrl] = useState<string | null>(null);
  const [scrubPreviewPercent, setScrubPreviewPercent] = useState<number | null>(null);

  // Refs to coordinate initial route track sync vs. next/prev track URL sync without looping
  const syncingToTrackIdRef = useRef<string | null>(null);
  const prevGlobalTrackIdRef = useRef<string>(String(globalTrack.id));

  // If the global player is currently on this track (from / page or direct navigation)
  const isMatchingTrack =
    String(globalTrack.id) === String(initialTrack.id) ||
    Boolean(globalTrack._id && initialTrack._id && globalTrack._id === initialTrack._id);

  const currentTrack = isMatchingTrack ? globalTrack : initialTrack;
  const posterFailed = Boolean(currentTrack.poster_url && failedPosterUrl === currentTrack.poster_url);

  const [posterPalette, setPosterPalette] = useState<PosterPalette>(() =>
    buildFallbackPalette(initialTrack.coverAccent, initialTrack.coverSecondary)
  );

  // Extract dominant colors from the active song's poster image for animated gradient background
  useEffect(() => {
    let active = true;
    extractPosterColors(
      currentTrack.poster_url,
      currentTrack.coverAccent,
      currentTrack.coverSecondary
    ).then((palette) => {
      if (active) {
        setPosterPalette(palette);
      }
    });
    return () => {
      active = false;
    };
  }, [currentTrack.poster_url, currentTrack.coverAccent, currentTrack.coverSecondary]);

  // On mount or route param change: if global player is not playing this track, queue it
  useEffect(() => {
    const targetId = String(initialTrack.id);
    if (!isMatchingTrack) {
      syncingToTrackIdRef.current = targetId;
      playTrack(initialTrack, true);
    } else {
      syncingToTrackIdRef.current = null;
      prevGlobalTrackIdRef.current = String(globalTrack.id);
    }
    // Only re-run when the route's initialTrack changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTrack.id]);

  // When next/prev switches track in global player, sync browser URL
  useEffect(() => {
    const currentGlobalId = String(globalTrack.id);
    const routeId = String(initialTrack.id);

    // Wait until playTrack(initialTrack) finishes updating globalTrack
    if (syncingToTrackIdRef.current !== null) {
      if (currentGlobalId === syncingToTrackIdRef.current || isMatchingTrack) {
        syncingToTrackIdRef.current = null;
        prevGlobalTrackIdRef.current = currentGlobalId;
      }
      return;
    }

    if (
      globalTrack.id &&
      currentGlobalId !== routeId &&
      prevGlobalTrackIdRef.current !== currentGlobalId
    ) {
      prevGlobalTrackIdRef.current = currentGlobalId;
      router.replace(`/song/${globalTrack.id}`);
    } else {
      prevGlobalTrackIdRef.current = currentGlobalId;
    }
  }, [globalTrack.id, initialTrack.id, isMatchingTrack, router]);

  // Format seconds into MM:SS
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = Math.floor(secs % 60);
    return `${mins.toString().padStart(2, "0")}:${remainder.toString().padStart(2, "0")}`;
  };

  const displayedTimeSec =
    scrubPreviewPercent !== null
      ? Math.round(
          (scrubPreviewPercent / 100) * (durationSec || currentTrack.durationSeconds || 180)
        )
      : currentTimeSec;

  const cycleSpeed = () => {
    const speeds = [0.75, 1.0, 1.25, 1.5, 2.0];
    const currentIndex = speeds.indexOf(playbackSpeed);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    setPlaybackSpeed(nextSpeed);
    showToast(`Playback speed set to ${nextSpeed}x`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      showToast("Link copied to clipboard! Share the acoustic master.");
    }
  };

  const currentTheme = currentTrack.theme || {
    name: "Golden Amber & Warm Linen",
    accent: "#ffb86d",
    accentHover: "#e88c2b",
    accentGlow: "rgba(255, 184, 109, 0.35)",
    accentSubtle: "rgba(255, 184, 109, 0.12)",
    ambientTop: "rgba(255, 184, 109, 0.18)",
    ambientBottom: "rgba(255, 220, 189, 0.15)",
    canvas: "#FFFFFF",
    surfaceGlass: "rgba(255, 255, 255, 0.85)",
    cardBg: "rgba(255, 255, 255, 0.92)",
    vinylLabel: "radial-gradient(circle, #ffdcbd 0%, #ffb86d 55%, #d97706 100%)",
    vinylBorder: "rgba(255, 255, 255, 0.90)",
    highlightText: "#C2410C",
    textHigh: "#2A1608",
    textMedium: "#6E5343",
    textMuted: "#9C8172",
  };

  const dynamicThemeStyles = {
    "--theme-accent": currentTheme.accent,
    "--theme-accent-hover": currentTheme.accentHover,
    "--theme-accent-glow": currentTheme.accentGlow,
    "--theme-accent-subtle": currentTheme.accentSubtle,
    "--theme-ambient-top": currentTheme.ambientTop,
    "--theme-ambient-bottom": currentTheme.ambientBottom,
    "--theme-canvas": currentTheme.canvas,
    "--theme-surface-glass": currentTheme.surfaceGlass,
    "--theme-card-bg": currentTheme.cardBg,
    "--theme-vinyl-label": currentTheme.vinylLabel,
    "--theme-vinyl-border": currentTheme.vinylBorder,
    "--theme-highlight-text": currentTheme.highlightText,
    "--theme-text-high": currentTheme.textHigh,
    "--theme-text-medium": currentTheme.textMedium,
    "--theme-text-muted": currentTheme.textMuted,
    "--poster-rgb-1": posterPalette.primaryRgb,
    "--poster-rgb-2": posterPalette.secondaryRgb,
    "--poster-rgb-3": posterPalette.tertiaryRgb,
    "--poster-hex-1": posterPalette.primaryHex,
    "--poster-hex-2": posterPalette.secondaryHex,
    "--poster-hex-3": posterPalette.tertiaryHex,
  } as React.CSSProperties;

  return (
    <div className={styles.pageContainer} style={dynamicThemeStyles}>
      {/* ============================================================== */}
      {/* 1. ATMOSPHERIC POSTER-DERIVED ANIMATED GRADIENT BACKDROP       */}
      {/* ============================================================== */}
      <div
        className={`${styles.ambientBackdrop} ${isPlaying ? styles.ambientBackdropPlaying : ""}`}
        aria-hidden="true"
      >
        <div className={styles.ambientMesh} />
        <div className={styles.ambientGlowPrimary} />
        <div className={styles.ambientGlowSecondary} />
        <div className={styles.ambientGlowTertiary} />
      </div>

      {/* ============================================================== */}
      {/* 2. TOP STICKY HEADER                                           */}
      {/* ============================================================== */}
      <header className={styles.topHeader}>
        <div className={styles.topHeaderLeft}>
          <Link href="/" className={styles.backBtn}>
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span>Back to Studio</span>
          </Link>

          <Link href="/" className={styles.brandLink}>
            <Image
              src="/music-logo-orbit.svg"
              alt="TunedIn Logo"
              width={32}
              height={32}
              className={styles.brandLogo}
              priority
            />
            <span className={styles.brandTitle}>
              Tuned<span className={styles.brandAccent}>In</span>
            </span>
          </Link>
        </div>

        <div className={styles.topHeaderCenter}>
          <div className={styles.themeMoodBadge}>
            <div className={styles.themeMoodDot} />
            <span>MOOD • {currentTheme.name}</span>
          </div>
          <div className={styles.badgeLiveSession}>
            <div className={styles.liveDot} />
            <span>DIRECT STREAM • {currentTrack.rate}</span>
          </div>
        </div>

        <div className={styles.topHeaderRight}>
          <button
            type="button"
            className={`${styles.actionIconBtn} ${isLiked ? styles.actionIconBtnActive : ""}`}
            onClick={() => {
              toggleLike();
              showToast(!isLiked ? "Added to Library favorites" : "Removed from Library favorites");
            }}
            title={isLiked ? "Remove Favorite" : "Save to Favorites"}
            aria-label="Toggle favorite"
          >
            <svg width="18" height="18" fill={isLiked ? currentTheme.accent : "none"} viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </button>

          <button
            type="button"
            className={styles.actionIconBtn}
            onClick={handleShare}
            title="Share track"
            aria-label="Share track"
          >
            <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
          </button>

          <Link href="/profile" className={styles.actionIconBtn} title="My Acoustic Profile" aria-label="My Acoustic Profile">
            {session?.user && ((session.user as { avatar?: string; image?: string | null }).avatar || session.user.image) && !playerAvatarFailed ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={((session.user as { avatar?: string; image?: string | null }).avatar || session.user.image) as string}
                alt="Profile"
                referrerPolicy="no-referrer"
                style={{ width: "22px", height: "22px", borderRadius: "50%", objectFit: "cover" }}
                onError={() => setPlayerAvatarFailed(true)}
              />
            ) : (
              <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            )}
          </Link>
        </div>
      </header>

      {/* Guest Session Notification Banner */}
      {status === "unauthenticated" && (
        <div className={styles.guestNoticeBanner} role="status">
          <div className={styles.guestNoticeContent}>
            <span className={styles.guestNoticeIcon}>⚡</span>
            <span>
              <strong>Guest Session:</strong> You are listening unauthenticated. Sign in with Google to sync queue &amp; high-res presets.
            </span>
          </div>
          <Link href="/login" className={styles.guestNoticeCta}>
            Sign In
          </Link>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. MAIN STAGE CONTENT (2 COLUMNS)                              */}
      {/* ============================================================== */}
      <main className={styles.mainStage}>
        {/* ============================================================ */}
        {/* LEFT COLUMN: TURNTABLE & HERO AUDIO CONTROLS                 */}
        {/* ============================================================ */}
        <section className={styles.playerStageCard}>
          {/* Turntable Platter Deck */}
          <div className={styles.turntableDeck}>
            <div className={styles.platterBase}>
              {/* Rotating Vinyl Record */}
              <div
                className={`${styles.vinylDisc} ${isPlaying ? styles.vinylDiscPlaying : ""}`}
              >
                <div className={styles.vinylSheen} />
                <div className={styles.vinylCenterLabel}>
                  {currentTrack.poster_url && !posterFailed ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={currentTrack.poster_url}
                        alt={currentTrack.title}
                        className={styles.vinylPosterImg}
                        onError={() => setFailedPosterUrl(currentTrack.poster_url ?? null)}
                      />
                      <div className={styles.vinylPosterOverlay} />
                      <div className={styles.vinylSpindleHole} />
                    </>
                  ) : (
                    <div className={styles.labelFallbackContent}>
                      <div className={styles.vinylSpindleHole} />
                      <span className={styles.labelBrand}>TUNEDIN</span>
                      <span className={styles.labelTrack}>{currentTrack.title}</span>
                      <span className={styles.labelRpm}>33⅓ RPM • {currentTrack.format}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Realistic Tonearm */}
            <div className={styles.tonearmAssembly}>
              <div className={styles.tonearmPivot}>
                <div className={styles.tonearmPivotCap} />
              </div>
              <div
                className={`${styles.tonearmRod} ${isPlaying ? styles.tonearmRodPlaying : ""}`}
              >
                <div className={styles.tonearmHead}>
                  <div className={styles.tonearmCartridge} />
                </div>
              </div>
            </div>

            {/* Sound Waveform / Visualizer Overlay Badge */}
            <div className={`${styles.visualizerOverlay} ${isPlaying ? styles.visualizerPlaying : ""}`}>
              <div className={styles.spectrumBar} />
              <div className={styles.spectrumBar} />
              <div className={styles.spectrumBar} />
              <div className={styles.spectrumBar} />
              <div className={styles.spectrumBar} />
              <div className={styles.spectrumBar} />
              <div className={styles.spectrumBar} />
              <div className={styles.spectrumBar} />
              <span className={styles.visualizerLabel}>
                {isPlaying ? "ACTIVE ANALOG VU" : "PAUSED"}
              </span>
            </div>
          </div>

          {/* Track Metadata Header */}
          <div className={styles.trackMetadataSection}>
            <h1 className={styles.songTitle}>{currentTrack.title}</h1>
            <div className={styles.artistRow}>
              <span className={styles.artistName}>{currentTrack.artist}</span>
              <span className={styles.metaDot}>•</span>
              <span className={styles.albumName}>{currentTrack.album}</span>
              <span className={styles.metaDot}>•</span>
              <span className={styles.releaseYear}>{currentTrack.releaseYear}</span>
            </div>
          </div>

          {/* Interactive Progress Timeline / Scrubber */}
          <div className={styles.scrubberContainer}>
            <DragSlider
              value={scrubPreviewPercent ?? progressPercent}
              onChange={(pct) => setScrubPreviewPercent(pct)}
              onChangeEnd={(pct) => {
                setScrubPreviewPercent(null);
                seekPercent(pct);
              }}
              ariaLabel="Audio progress scrubber"
              ariaValueText={`${formatTime(displayedTimeSec)} of ${currentTrack.duration}`}
              trackClassName={styles.scrubberTrack}
              fillClassName={styles.scrubberFill}
              thumbClassName={styles.scrubberThumb}
            />

            <div className={styles.timecodesRow}>
              <span className={styles.timecodeCurrent}>{formatTime(displayedTimeSec)}</span>
              <span>{currentTrack.duration}</span>
            </div>
          </div>

          {/* Primary Transport Controls */}
          <div className={styles.transportSection}>
            <div className={styles.transportMain}>
              <button
                type="button"
                className={`${styles.transportIconBtn} ${isShuffle ? styles.transportIconBtnActive : ""}`}
                onClick={() => {
                  toggleShuffle();
                  showToast(!isShuffle ? "Shuffle enabled" : "Shuffle disabled");
                }}
                title={isShuffle ? "Disable Shuffle" : "Enable Shuffle"}
                aria-label="Shuffle"
              >
                <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H4m0 0l4 4m-4-4l4-4m8 0h4m0 0l-4-4m4 4l-4 4" />
                </svg>
                {isShuffle && <span className={styles.activeIndicatorPip} />}
              </button>

              <button
                type="button"
                className={styles.transportIconBtn}
                onClick={prevTrack}
                title="Previous Track"
                aria-label="Previous Track"
              >
                <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
                </svg>
              </button>

              {/* Master Play / Pause */}
              <button
                type="button"
                className={styles.masterPlayBtn}
                onClick={togglePlay}
                title={isPlaying ? "Pause Track" : "Play Track"}
                aria-label={isPlaying ? "Pause Track" : "Play Track"}
              >
                {isPlaying ? (
                  <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                  </svg>
                ) : (
                  <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                className={styles.transportIconBtn}
                onClick={nextTrack}
                title="Next Track"
                aria-label="Next Track"
              >
                <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                </svg>
              </button>

              <button
                type="button"
                className={`${styles.transportIconBtn} ${isRepeat ? styles.transportIconBtnActive : ""}`}
                onClick={() => {
                  toggleRepeat();
                  showToast(!isRepeat ? "Repeat enabled" : "Repeat disabled");
                }}
                title={isRepeat ? "Disable Repeat" : "Enable Repeat"}
                aria-label="Repeat"
              >
                <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {isRepeat && <span className={styles.activeIndicatorPip} />}
              </button>
            </div>

            {/* Bottom Secondary Utility Controls: Speed, PiP & Volume */}
            <div className={styles.auxControlsRow}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <button
                  type="button"
                  className={styles.speedSelector}
                  onClick={cycleSpeed}
                  title="Change Playback Speed"
                >
                  {playbackSpeed}x SPEED
                </button>

                <button
                  type="button"
                  className={`${styles.speedSelector} ${isPipOpen ? styles.speedSelectorActive : ""}`}
                  onClick={togglePip}
                  title={isPipOpen ? "Close Picture-in-Picture" : "Picture-in-Picture (Auto on tab switch or idle)"}
                >
                  PIP {isPipOpen ? "ON" : "MODE"}
                </button>
              </div>

              <div className={styles.volumeContainer}>
                <button
                  type="button"
                  className={styles.volumeIconBtn}
                  onClick={toggleMute}
                  title={isMuted ? "Unmute" : "Mute"}
                  aria-label="Mute toggle"
                >
                  {isMuted || volume === 0 ? (
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                    </svg>
                  )}
                </button>

                <DragSlider
                  value={isMuted ? 0 : volume}
                  onChange={(pct) => setVolume(Math.round(pct))}
                  ariaLabel="Volume slider"
                  ariaValueText={`${isMuted ? 0 : volume}%`}
                  title={`Volume: ${isMuted ? 0 : volume}%`}
                  step={5}
                  trackClassName={styles.volumeTrack}
                  fillClassName={styles.volumeFill}
                  thumbClassName={styles.volumeThumb}
                />
              </div>
            </div>
          </div>

        </section>
      </main>

      {/* Toast Notification */}
      {toastMessage && (
        <div className={styles.toast} role="status">
          <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke={currentTheme.accent}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
