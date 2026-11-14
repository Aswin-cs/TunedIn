"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession, signOut } from "next-auth/react";
import { Track } from "@/data/tracks";
import { ISong } from "@/models/song.model";
import { mapSongToTrack } from "@/lib/songAdapter";
import { useMusicPlayer } from "@/context/MusicPlayerContext";
import StudioLoadingScreen from "@/components/StudioLoadingScreen";
import DragSlider from "@/components/DragSlider";
import styles from "./page.module.css";

interface SessionUserCustom {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  avatar?: string;
  username?: string;
}

interface UploadUserObject {
  username?: string;
  name?: string;
}

export default function HomePage() {
  const { data: session, status } = useSession();

  const {
    currentTrack,
    isPlaying,
    currentTimeSec,
    durationSec,
    progress,
    volume,
    isMuted,
    isShuffle,
    isRepeat,
    isLiked,
    isPipOpen,
    togglePip,
    playTrack,
    togglePlay,
    seekPercent,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
    toggleLike,
    setQueue,
  } = useMusicPlayer();

  // Songs fetched from MongoDB (song.model.ts)
  const [dbSongs, setDbSongs] = useState<Track[]>([]);
  const [isLoadingSongs, setIsLoadingSongs] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [navAvatarFailed, setNavAvatarFailed] = useState<boolean>(false);
  const [activeChip, setActiveChip] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeNav, setActiveNav] = useState<string>("home");
  const [scrubPreviewPercent, setScrubPreviewPercent] = useState<number | null>(null);

  // 1. Fetch songs and their details from /api/songs (models/song.model.ts)
  useEffect(() => {
    let isMounted = true;

    async function fetchSongs() {
      try {
        setIsLoadingSongs(true);
        const res = await fetch("/api/songs");
        if (!res.ok) {
          throw new Error(`Failed to fetch songs: status ${res.status}`);
        }
        const data = await res.json();
        if (data.success && Array.isArray(data.songs) && isMounted) {
          const mappedTracks: Track[] = data.songs.map((s: ISong) =>
            mapSongToTrack(s)
          );
          setDbSongs(mappedTracks);
        }
      } catch (err) {
        console.error("Error fetching songs from MongoDB:", err);
        if (isMounted) {
          setDbError(err instanceof Error ? err.message : "Error fetching songs");
        }
      } finally {
        if (isMounted) {
          setIsLoadingSongs(false);
        }
      }
    }

    fetchSongs();

    return () => {
      isMounted = false;
    };
  }, []);

  // Real MongoDB songs for the studio tracklist and shelves
  const displayTracks = useMemo(() => {
    return dbSongs;
  }, [dbSongs]);

  // Keep global player queue synced with real database tracks
  useEffect(() => {
    if (dbSongs.length > 0) {
      setQueue(dbSongs);
      if (
        currentTrack.id === "standby" ||
        !dbSongs.some(
          (s) =>
            String(s.id) === String(currentTrack.id) ||
            (s._id && s._id === currentTrack._id)
        )
      ) {
        playTrack(dbSongs[0], false);
      }
    }
  }, [dbSongs, setQueue, currentTrack.id, currentTrack._id, playTrack]);

  // Extract all unique genres for filter chips
  const dynamicChips = useMemo(() => {
    const genresSet = new Set<string>(["All"]);
    dbSongs.forEach((t) => {
      if (t.genre) {
        t.genre.split(/[•,]/).forEach((g) => {
          const clean = g.trim();
          if (clean) genresSet.add(clean);
        });
      }
    });
    return Array.from(genresSet).slice(0, 10);
  }, [dbSongs]);

  // Filtered tracks based on search query and active genre chip
  const filteredTracks = useMemo(() => {
    return displayTracks.filter((track) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        track.title.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q) ||
        track.album.toLowerCase().includes(q);

      const matchesChip =
        activeChip === "All" ||
        track.genre.toLowerCase().includes(activeChip.toLowerCase());

      return matchesSearch && matchesChip;
    });
  }, [displayTracks, searchQuery, activeChip]);

  // Track select handler
  const handleTrackSelect = (track: Track) => {
    playTrack(track, true);
  };

  const handleNextTrack = () => {
    if (filteredTracks.length > 1) {
      const currentIndex = filteredTracks.findIndex((t) => t.id === currentTrack.id);
      let nextIndex = (currentIndex + 1) % filteredTracks.length;
      if (isShuffle) {
        nextIndex = Math.floor(Math.random() * filteredTracks.length);
      }
      playTrack(filteredTracks[nextIndex], true);
    } else {
      nextTrack();
    }
  };

  const handlePrevTrack = () => {
    if (filteredTracks.length > 1) {
      const currentIndex = filteredTracks.findIndex((t) => t.id === currentTrack.id);
      const prevIndex = (currentIndex - 1 + filteredTracks.length) % filteredTracks.length;
      playTrack(filteredTracks[prevIndex], true);
    } else {
      prevTrack();
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const displayedTimeSec =
    scrubPreviewPercent !== null
      ? Math.round(
          (scrubPreviewPercent / 100) * (durationSec || currentTrack.durationSeconds || 180)
        )
      : currentTimeSec;

  if (isLoadingSongs) {
    return <StudioLoadingScreen />;
  }

  return (
    <div className={styles.appContainer}>
      <div className={styles.studioLayout}>
        {/* ============================================================== */}
        {/* 1. LEFT COLUMN: PRIMARY NAVIGATION & LIBRARY HUB               */}
        {/* ============================================================== */}
        <aside className={styles.leftSidebar}>
          {/* Brand Header */}
          <Link href="/" className={styles.brandHeader}>
            <div className={styles.brandIcon}>
              <Image
                src="/music-logo-orbit.svg"
                alt="TunedIn Logo"
                width={38}
                height={38}
                className={styles.brandLogoImage}
                priority
              />
            </div>
            <div className={styles.brandTitles}>
              <span className={styles.brandName}>
                Tuned<span className={styles.brandTitleAccent}>In</span>
              </span>
              <span className={styles.brandTagline}>Studio Wave</span>
            </div>
          </Link>

          {/* Primary Nav Menu */}
          <nav className={styles.navSection}>
            <span className={styles.navLabel}>Menu</span>
            <button
              type="button"
              className={`${styles.navItem} ${activeNav === "home" ? styles.navItemActive : ""}`}
              onClick={() => setActiveNav("home")}
            >
              <svg className={styles.navIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <span>Home Studio</span>
            </button>

            <button
              type="button"
              className={`${styles.navItem} ${activeNav === "explore" ? styles.navItemActive : ""}`}
              onClick={() => setActiveNav("explore")}
            >
              <svg className={styles.navIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span>Explore Masters</span>
            </button>

            <button
              type="button"
              className={`${styles.navItem} ${activeNav === "radio" ? styles.navItemActive : ""}`}
              onClick={() => setActiveNav("radio")}
            >
              <svg className={styles.navIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
              </svg>
              <span>Acoustic Radio</span>
            </button>
          </nav>

          {/* Library Section */}
          <div className={styles.navSection}>
            <span className={styles.navLabel}>Library &amp; Collections</span>
            <div className={styles.libraryDivider} />
            <div className={styles.playlistList}>
              <button
                type="button"
                className={`${styles.playlistItem} ${styles.playlistItemActive}`}
                onClick={() => setActiveChip("All")}
              >
                <span>Live Studio Masters</span>
                <span className={styles.playlistCount}>{dbSongs.length} tracks</span>
              </button>
            </div>
          </div>

          {/* Telemetry Footer Badge */}
          <div className={styles.sidebarFooter}>
            <div className={styles.telemetryCard}>
              <div className={styles.telemetryDot} />
              <div className={styles.telemetryText}>
                <span className={styles.telemetryTitle}>DAC DIRECT STREAM</span>
                <span className={styles.telemetrySub}>192kHz • 24-bit • Lossless</span>
              </div>
            </div>
          </div>
        </aside>

        {/* ============================================================== */}
        {/* 2. CENTER CANVAS: DYNAMIC STUDIO / STAGE (FLUID)                */}
        {/* ============================================================== */}
        <main className={styles.centerCanvas}>
          {/* Top Bar with Search & Login Link */}
          <div className={styles.stageTopBar}>
            <div className={styles.searchContainer}>
              <svg className={styles.searchIcon} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search master recordings, artists, or acoustic albums..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className={styles.topBarActions}>
              {/* Database sync status badge */}
              <div className={styles.dbBadge} title="Real-time MongoDB Song Feed">
                <span className={styles.dbDot} />
                <span>
                  {isLoadingSongs
                    ? "Syncing DB..."
                    : dbError
                    ? "Sync Error"
                    : `${dbSongs.length} Cloud Masters Active`}
                </span>
              </div>

              {status === "authenticated" && session?.user ? (
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <Link href="/profile" className={styles.profileBadgeLink} title="Curator Profile">
                    <div className={styles.avatarMini}>
                      {(() => {
                        const userObj = session.user as SessionUserCustom;
                        const avatarSrc = userObj.avatar || userObj.image;
                        if (avatarSrc && !navAvatarFailed) {
                          return (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={avatarSrc}
                              alt="Profile"
                              className={styles.avatarMiniImg}
                              referrerPolicy="no-referrer"
                              onError={() => setNavAvatarFailed(true)}
                            />
                          );
                        }
                        if (userObj.username) {
                          return userObj.username.slice(0, 2).toUpperCase();
                        }
                        if (userObj.name) {
                          return userObj.name.slice(0, 2).toUpperCase();
                        }
                        return "TI";
                      })()}
                    </div>
                    <span className={styles.profileNameMini}>
                      @{((session.user as SessionUserCustom).username || session.user.name || "Curator")}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className={styles.profileBadgeLink}
                    title="Sign Out"
                    style={{ cursor: "pointer", border: "none" }}
                  >
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : status === "unauthenticated" ? (
                <Link href="/login" className={styles.authButton}>
                  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                  </svg>
                  <span>Sign In</span>
                </Link>
              ) : null}
            </div>
          </div>

          {/* Unauthenticated / Guest Notification Banner */}
          {status === "unauthenticated" && (
            <div className={styles.guestNoticeRibbon} role="status">
              <div className={styles.guestNoticeContent}>
                <span className={styles.guestNoticeIcon}>⚡</span>
                <div className={styles.guestNoticeText}>
                  <strong>Guest Mode:</strong> You are listening to direct cloud recordings. Sign in to curate your studio queue, upload master stems, and sync lossless presets.
                </div>
              </div>
              <Link href="/login" className={styles.guestNoticeCta}>
                Sign In
              </Link>
            </div>
          )}

          {/* Dynamic Genre & Format Filter Chips */}
          <div className={styles.chipsRow}>
            {dynamicChips.map((chip) => (
              <button
                key={chip}
                type="button"
                className={`${styles.chip} ${activeChip === chip ? styles.chipActive : ""}`}
                onClick={() => setActiveChip(chip)}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Hero Featured Showcase Banner (Highlights currently selected or top DB master) */}
          <div className={styles.heroBanner}>
            <div className={styles.heroContent}>
              <div className={styles.heroBadge}>
                <span>FEATURED MASTERWORK</span>
                <span>•</span>
                <span>{currentTrack.rate}</span>
                {currentTrack.verified && (
                  <>
                    <span>•</span>
                    <span style={{ color: "#34D399" }}>VERIFIED MASTER</span>
                  </>
                )}
              </div>
              <h1 className={styles.heroTitle}>{currentTrack.title}</h1>
              <p className={styles.heroDescription}>
                {currentTrack.album} • {currentTrack.artist}. {currentTrack.telemetry?.linerNotes || "Engineered for deep auditory depth and tactile warmth."}
              </p>
              <div className={styles.heroActions}>
                <button
                  type="button"
                  className={styles.heroPlayBtn}
                  onClick={() => (isPlaying ? togglePlay() : handleTrackSelect(currentTrack))}
                >
                  {isPlaying ? (
                    <>
                      <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                      </svg>
                      <span>Playing Master</span>
                    </>
                  ) : (
                    <>
                      <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      <span>Play Master</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className={styles.heroSecondaryBtn}
                  onClick={toggleLike}
                  title="Save to favorites"
                >
                  <svg width="18" height="18" fill={isLiked ? "#E88C2B" : "none"} viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                </button>

                <Link
                  href={`/song/${currentTrack.id}`}
                  className={styles.heroSecondaryBtn}
                  title="Open Dedicated Song Player"
                  style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                >
                  <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </Link>
              </div>
            </div>

            <div className={styles.heroArtWrap}>
              {currentTrack.poster_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={currentTrack.poster_url}
                  alt={currentTrack.title}
                  className={styles.heroPosterImg}
                />
              ) : (
                <div className={styles.vinylDisc}>
                  <div className={styles.vinylCenter}>TUNEDIN</div>
                </div>
              )}
            </div>
          </div>

          {/* Curated Media Shelves (Showcases fetched songs) */}
          <section className={styles.shelfSection}>
            <div className={styles.shelfHeader}>
              <h2 className={styles.shelfTitle}>Cloud Studio Shelves</h2>
              <span className={styles.playlistCount}>
                {displayTracks.length} recordings curated
              </span>
            </div>

            {displayTracks.length === 0 ? (
              <div style={{ padding: "2rem", textAlign: "center", color: "#8C7370" }}>
                <span>No recordings uploaded yet. Add tracks to your studio to get started.</span>
              </div>
            ) : (
              <div className={styles.cardsGrid}>
                {displayTracks.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className={styles.mediaCard}
                    onClick={() => handleTrackSelect(item)}
                  >
                    <div className={styles.cardArtContainer}>
                      {item.poster_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={item.poster_url}
                          alt={item.title}
                          className={styles.cardPosterImage}
                        />
                      ) : (
                        <div className={styles.cardArtPlaceholder}>
                          <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
                          </svg>
                          <span>{item.format}</span>
                        </div>
                      )}
                      <button
                        type="button"
                        className={styles.floatingPlayBtn}
                        aria-label={`Play ${item.title}`}
                      >
                        <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </button>
                    </div>
                    <h3 className={styles.cardTitle}>{item.title}</h3>
                    <p className={styles.cardArtist}>{item.artist}</p>
                    <span className={styles.cardFormat}>
                      {item.format} • {item.rate}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Master Studio Tracklist / Table */}
          <section className={styles.shelfSection}>
            <div className={styles.shelfHeader}>
              <h2 className={styles.shelfTitle}>Studio Tracklist</h2>
              <span className={styles.playlistCount}>
                {filteredTracks.length} tracks available
              </span>
            </div>

            {filteredTracks.length === 0 ? (
              <div style={{ padding: "2rem", textAlign: "center", color: "#8C7370" }}>
                <span>No recordings found matching &ldquo;{searchQuery}&rdquo;.</span>
              </div>
            ) : (
              <table className={styles.tracklistTable}>
                <thead>
                  <tr className={styles.tableHeaderRow}>
                    <th style={{ width: 48, textAlign: "center" }}>#</th>
                    <th>TITLE &amp; ARTIST</th>
                    <th>ALBUM</th>
                    <th>DATE ADDED</th>
                    <th style={{ textAlign: "right" }}>DURATION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTracks.map((track, index) => {
                    const isActive = currentTrack.id === track.id;
                    return (
                      <tr
                        key={track.id}
                        className={`${styles.trackRow} ${isActive ? styles.trackRowActive : ""}`}
                        onClick={() => handleTrackSelect(track)}
                      >
                        <td>
                          {isActive && isPlaying ? (
                            <div className={styles.playingAnim}>
                              <div className={styles.playingBar} />
                              <div className={styles.playingBar} />
                              <div className={styles.playingBar} />
                            </div>
                          ) : (
                            <span className={styles.trackIndex}>{index + 1}</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            {track.poster_url ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={track.poster_url}
                                alt={track.title}
                                className={styles.trackCoverThumb}
                              />
                            ) : (
                              <div className={styles.trackCoverPlaceholder}>
                                <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
                                </svg>
                              </div>
                            )}

                            <div className={styles.trackTitleCell}>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <Link
                                  href={`/song/${track.id}`}
                                  className={styles.trackTitleText}
                                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                                  title="Open dedicated song player"
                                >
                                  {track.title}
                                </Link>

                                {track.verified && (
                                  <span className={`${styles.verifiedPill} ${styles.verifiedPillTrue}`} title="Verified Master">
                                    ✓ Verified
                                  </span>
                                )}

                                <Link
                                  href={`/song/${track.id}`}
                                  className={styles.openSongLink}
                                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                                  title="Open Song View"
                                >
                                  <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                  </svg>
                                </Link>
                              </div>
                              <span className={styles.trackArtistText}>{track.artist}</span>
                            </div>
                          </div>
                        </td>
                        <td>{track.album}</td>
                        <td>{track.dateAdded}</td>
                        <td style={{ textAlign: "right" }}>
                          <span className={styles.trackDuration}>{track.duration}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </main>

        {/* ============================================================== */}
        {/* 3. RIGHT COLUMN: CONTEXTUAL STUDIO INSPECTOR (DETAILS & AI OBS) */}
        {/* ============================================================== */}
        <aside className={styles.rightInspector}>
          <div className={styles.inspectorHeader}>
            <div className={styles.inspectorHeadingGroup}>
              <span
                className={`${styles.inspectorLiveDot} ${
                  isPlaying ? styles.inspectorLiveDotActive : ""
                }`}
              />
              <span className={styles.inspectorHeading}>Acoustic Telemetry</span>
            </div>
            <span className={styles.inspectorFormatPill}>{currentTrack.format}</span>
          </div>

          {/* Artwork Display */}
          <div className={styles.inspectorArt}>
            {currentTrack.poster_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={currentTrack.poster_url}
                alt={currentTrack.title}
                className={styles.inspectorCoverImg}
              />
            ) : (
              <div className={styles.inspectorArtOverlay}>
                <svg width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="#E88C2B">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
              </div>
            )}
            <Link
              href={`/song/${currentTrack.id}`}
              className={styles.inspectorArtAction}
              title="Open Dedicated Song Player"
            >
              <span>Open Player</span>
              <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </Link>
          </div>

          <div className={styles.inspectorTrackBlock}>
            <div className={styles.inspectorTrackMeta}>
              <h3 className={styles.inspectorTrackTitle}>{currentTrack.title}</h3>
              <p className={styles.inspectorArtist}>
                {currentTrack.artist}
                {currentTrack.album ? ` • ${currentTrack.album}` : ""}
              </p>
            </div>
            <div className={styles.inspectorTrackActions}>
              <button
                type="button"
                className={styles.inspectorIconBtn}
                onClick={toggleLike}
                aria-label="Toggle favorite"
                title={isLiked ? "Remove from favorites" : "Save to favorites"}
              >
                <svg width="16" height="16" fill={isLiked ? "#E88C2B" : "none"} viewBox="0 0 24 24" stroke={isLiked ? "#E88C2B" : "currentColor"}>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </button>
            </div>
          </div>

          {/* Telemetry Hardware & Song Details Specs Card */}
          <div className={styles.specsCard}>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Sample Rate</span>
              <span className={styles.specValue}>{currentTrack.rate}</span>
            </div>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Audio Codec</span>
              <span className={styles.specValue}>{currentTrack.format}</span>
            </div>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Verification</span>
              <span
                className={styles.specValue}
                style={{
                  color: currentTrack.verified ? "#059669" : "#D97706",
                  textTransform: "capitalize",
                }}
              >
                {currentTrack.verified ? "✓ Verified Master" : (currentTrack.verificationStatus || "Pending")}
              </span>
            </div>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Curator</span>
              <span className={styles.specValue}>
                {typeof currentTrack.uploadUser === "object" &&
                currentTrack.uploadUser &&
                "username" in (currentTrack.uploadUser as UploadUserObject)
                  ? `@${(currentTrack.uploadUser as UploadUserObject).username}`
                  : "@Curator"}
              </span>
            </div>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Plays</span>
              <span className={styles.specValue}>{currentTrack.plays || 0} plays</span>
            </div>
            <div className={styles.specRow}>
              <span className={styles.specLabel}>Genre</span>
              <div className={styles.inspectorGenreTags}>
                {currentTrack.genre
                  .split("•")
                  .map((g) => g.trim())
                  .filter(Boolean)
                  .map((g) => (
                    <span key={g} className={styles.inspectorGenreTag}>
                      {g}
                    </span>
                  ))}
              </div>
            </div>
          </div>

          {/* AI Observation Card if present on ISong */}
          {currentTrack.aiObservation && typeof currentTrack.aiObservation === "object" && (
            <div className={styles.aiObservationCard}>
              <div className={styles.aiObsHeader}>
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>AI Master Observation</span>
              </div>
              <div className={styles.aiObsGrid}>
                {Object.entries(currentTrack.aiObservation).map(([key, val]) => (
                  <div key={key} className={styles.aiObsRow}>
                    <span className={styles.aiObsKey}>{key}</span>
                    <span className={styles.aiObsVal}>{String(val)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Liner Notes & Synchronized Lyrics */}
          <div className={styles.inspectorNotesSection}>
            <span className={styles.inspectorSectionLabel}>Liner Notes &amp; Acoustic Details</span>
            <div className={styles.lyricsSnippet}>
              &ldquo;{currentTrack.telemetry?.linerNotes ||
                "Recorded with pristine analog warmth. Preserves natural acoustic reflections without artificial limiter compression."}&rdquo;
            </div>
          </div>
        </aside>
      </div>

      {/* ============================================================== */}
      {/* 4. FIXED PERSISTENT BOTTOM DOCK (PLAYER CONTROL: 84px)          */}
      {/* ============================================================== */}
      <footer className={styles.bottomDock}>
        {/* Left: Track Info & Favorite Heart */}
        <div className={styles.dockLeft}>
          <Link
            href={`/song/${currentTrack.id}`}
            className={styles.dockThumbnail}
            title="Open dedicated song player"
          >
            {currentTrack.poster_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={currentTrack.poster_url}
                alt={currentTrack.title}
                className={styles.dockCoverThumb}
              />
            ) : (
              <svg width="22" height="22" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
              </svg>
            )}
          </Link>
          <div className={styles.dockTrackInfo}>
            <Link
              href={`/song/${currentTrack.id}`}
              className={styles.dockTrackTitle}
              title="Open dedicated song player"
            >
              {currentTrack.title}
            </Link>
            <span className={styles.dockArtist}>{currentTrack.artist}</span>
          </div>
          <button
            type="button"
            className={`${styles.likeBtn} ${isLiked ? styles.likeBtnActive : ""}`}
            onClick={toggleLike}
            aria-label="Toggle favorite"
          >
            <svg width="18" height="18" fill={isLiked ? "#E88C2B" : "none"} viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </button>
        </div>

        {/* Center: Transport Controls & Audio Scrubber */}
        <div className={styles.dockCenter}>
          <div className={styles.transportRow}>
            {/* Shuffle */}
            <button
              type="button"
              className={`${styles.dockIconBtn} ${isShuffle ? styles.dockIconBtnActive : ""}`}
              onClick={toggleShuffle}
              title="Shuffle"
            >
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H4m0 0l4 4m-4-4l4-4m8 0h4m0 0l-4-4m4 4l-4 4" />
              </svg>
            </button>

            {/* Previous */}
            <button
              type="button"
              className={styles.dockIconBtn}
              onClick={handlePrevTrack}
              title="Previous"
            >
              <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
              </svg>
            </button>

            {/* Master Play / Pause */}
            <button
              type="button"
              className={styles.playPauseCircle}
              onClick={togglePlay}
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                </svg>
              ) : (
                <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            {/* Next */}
            <button
              type="button"
              className={styles.dockIconBtn}
              onClick={handleNextTrack}
              title="Next"
            >
              <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
              </svg>
            </button>

            {/* Repeat */}
            <button
              type="button"
              className={`${styles.dockIconBtn} ${isRepeat ? styles.dockIconBtnActive : ""}`}
              onClick={toggleRepeat}
              title="Repeat"
            >
              <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          </div>

          {/* Interactive Progress Rail */}
          <div className={styles.scrubberRow}>
            <span className={styles.timecode}>{formatSeconds(displayedTimeSec)}</span>
            <DragSlider
              value={scrubPreviewPercent ?? progress}
              onChange={(pct) => setScrubPreviewPercent(pct)}
              onChangeEnd={(pct) => {
                setScrubPreviewPercent(null);
                seekPercent(pct);
              }}
              ariaLabel="Track progress"
              ariaValueText={`${formatSeconds(displayedTimeSec)} of ${currentTrack.duration}`}
              trackClassName={styles.scrubberTrack}
              fillClassName={styles.scrubberProgress}
              thumbClassName={styles.scrubberThumb}
            />
            <span className={styles.timecode}>{currentTrack.duration}</span>
          </div>
        </div>

        {/* Right: Volume & Aux Tools */}
        <div className={styles.dockRight}>
          <button
            type="button"
            className={styles.dockIconBtn}
            onClick={toggleMute}
            title={isMuted || volume === 0 ? "Unmute" : "Mute"}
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
            ariaLabel="Volume adjuster"
            ariaValueText={`${isMuted ? 0 : volume}%`}
            title={`Volume: ${isMuted ? 0 : volume}%`}
            step={5}
            trackClassName={styles.volumeTrack}
            fillClassName={styles.volumeProgress}
            thumbClassName={styles.volumeThumb}
          />

          {/* Picture-in-Picture Mode Toggle */}
          <button
            type="button"
            className={`${styles.dockIconBtn} ${isPipOpen ? styles.dockIconBtnActive : ""}`}
            onClick={togglePip}
            title={isPipOpen ? "Close Picture-in-Picture" : "Picture-in-Picture (Auto on tab switch or idle)"}
            aria-label="Picture-in-Picture"
          >
            <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2v-6m-4 2h6m0 0l-4-4m4 4l-4 4" />
            </svg>
          </button>

          {/* Fullscreen Expand to dedicated song page */}
          <Link
            href={`/song/${currentTrack.id}`}
            className={styles.dockIconBtn}
            title="Open Dedicated Song Player"
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
          >
            <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </Link>
        </div>
      </footer>
    </div>
  );
}
