"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import "./SmartVideoPlayer.css";
import Muted from "../../assets/muted_video_icon.svg";
import Unmuted from "../../assets/unmuted_video_icon.svg";
import Image from "next/image";

const SmartVideoPlayer = ({
  src,
  isActive = true,
  defaultMuted = false, // Default unmute
  defaultVolume = 0.7, // Default 70% volume (range: 0.0 to 1.0)
  loop = false,
  onEnded,
  // Layout & Control Variants
  showBottomBar = true, // Product Detail Page bottom bar (Play/Pause + Line + Speaker)
  showCenterPlayBtn = false, // Checkout Page center circular Play/Pause icon
  showMutePill = false, // Checkout Page bottom-left "Unmute / Mute" pill
  bottomOffset = 8, // Bottom se height/distance (px) taaki swiper dots se clash na ho
  className = "",
  mirrorClassName = "",
  videoClassName = "",
  volumeIconHeight = 19,
  volumeIconWidth = 27,
  isCheckoutPage = false,
}) => {
  const mainVidRef = useRef(null);
  const mirrorVidRef = useRef(null);
  const hideTimerRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(defaultMuted);
  const [progress, setProgress] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(false);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
    }, 2500);
  }, [clearHideTimer]);

  useEffect(() => {
    if (mainVidRef.current) {
      mainVidRef.current.volume = Math.min(1, Math.max(0, defaultVolume));
    }
  }, [defaultVolume, src]);

  // Active slide change hone par Play / Pause + Reset
  useEffect(() => {
    const mainVid = mainVidRef.current;
    const mirrorVid = mirrorVidRef.current;
    if (!mainVid) return;

    if (isActive) {
      mainVid.currentTime = 0;
      if (mirrorVid) mirrorVid.currentTime = 0;
      setProgress(0);
      setControlsVisible(false);

      // Ensure 70% volume & mute state before playing
      mainVid.volume = Math.min(1, Math.max(0, defaultVolume));
      mainVid.muted = isMuted;
      const playPromise = mainVid.play();

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            if (mirrorVid) mirrorVid.play().catch(() => {});
          })
          .catch(() => {
            // Browser blocked unmuted autoplay -> fallback to muted autoplay so video never stalls
            mainVid.muted = true;
            setIsMuted(true);
            mainVid
              .play()
              .then(() => {
                setIsPlaying(true);
                if (mirrorVid) mirrorVid.play().catch(() => {});
              })
              .catch(() => setIsPlaying(false));
          });
      }
    } else {
      clearHideTimer();
      mainVid.pause();
      mainVid.currentTime = 0;
      if (mirrorVid) {
        mirrorVid.pause();
        mirrorVid.currentTime = 0;
      }
      setIsPlaying(false);
      setProgress(0);
      setControlsVisible(false);
    }

    return () => clearHideTimer();
  }, [isActive, src, defaultVolume]);

  // Sync mute attribute & volume
  useEffect(() => {
    if (mainVidRef.current) {
      mainVidRef.current.muted = isMuted;
      if (!isMuted) {
        mainVidRef.current.volume = Math.min(1, Math.max(0, defaultVolume));
      }
    }
  }, [isMuted, defaultVolume]);

  const handleTimeUpdate = () => {
    const vid = mainVidRef.current;
    if (!vid || !vid.duration) return;
    const pct = (vid.currentTime / vid.duration) * 100;
    setProgress(Number.isFinite(pct) ? pct : 0);
  };

  // Center click -> Play/Pause toggle + Show bar (auto-hide after 2.5s if playing)
  const togglePlayPause = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const mainVid = mainVidRef.current;
    const mirrorVid = mirrorVidRef.current;
    if (!mainVid) return;

    if (mainVid.paused) {
      mainVid.volume = Math.min(1, Math.max(0, defaultVolume));
      mainVid
        .play()
        .then(() => {
          setIsPlaying(true);
          if (mirrorVid) mirrorVid.play().catch(() => {});
          setControlsVisible(true);
          scheduleAutoHide();
        })
        .catch(() => {});
    } else {
      mainVid.pause();
      if (mirrorVid) mirrorVid.pause();
      setIsPlaying(false);
      clearHideTimer();
      setControlsVisible(true); // Paused state me bar visible rahega
    }
  };

  const toggleMute = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (mainVidRef.current) {
      mainVidRef.current.muted = nextMuted;
      if (!nextMuted) {
        mainVidRef.current.volume = Math.min(1, Math.max(0, defaultVolume));
      }
    }
    if (isPlaying) {
      setControlsVisible(true);
      scheduleAutoHide();
    }
  };

  const handleSeek = (e) => {
    e.stopPropagation();
    const val = Number(e.target.value);
    setProgress(val);
    const mainVid = mainVidRef.current;
    const mirrorVid = mirrorVidRef.current;
    if (mainVid && mainVid.duration) {
      const targetTime = (val / 100) * mainVid.duration;
      mainVid.currentTime = targetTime;
      if (mirrorVid) mirrorVid.currentTime = targetTime;
    }
    if (isPlaying) {
      setControlsVisible(true);
      scheduleAutoHide();
    }
  };

  const handleVideoEndedInternal = () => {
    if (loop) {
      if (mainVidRef.current) {
        mainVidRef.current.currentTime = 0;
        mainVidRef.current.volume = Math.min(1, Math.max(0, defaultVolume));
        mainVidRef.current.play().catch(() => {});
      }
      if (mirrorVidRef.current) {
        mirrorVidRef.current.currentTime = 0;
        mirrorVidRef.current.play().catch(() => {});
      }
      return;
    }
    setIsPlaying(false);
    setProgress(100);
    onEnded?.();
  };

  // Show bottom bar when paused OR user tapped center while playing
  const shouldShowBottomBar = showBottomBar && (!isPlaying || controlsVisible);

  return (
    <div className={`svp-container ${className}`} onClick={togglePlayPause}>
      {/* Blurred X-Axis Mirror Background */}
      <video
        ref={mirrorVidRef}
        src={src}
        className={`svp-mirror-bg ${mirrorClassName}`}
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
      />

      {/* Full Uncropped Main Video */}
      <video
        ref={mainVidRef}
        src={src}
        className={`svp-main-video ${videoClassName}`}
        muted={isMuted}
        playsInline
        preload="metadata"
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleVideoEndedInternal}
      />

      {/* Variant A: Center Circular Play/Pause Button (Checkout Page) */}
      {showCenterPlayBtn && (!isPlaying || controlsVisible) && (
        <button
          type="button"
          className="svp-center-play-btn"
          onClick={togglePlayPause}
          aria-label={isPlaying ? "Pause video" : "Play video"}
        >
          {isPlaying ? (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="#fff">
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <svg width="24" height="24" viewBox="0 0 24 24" fill="#fff">
              <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11-6.86a1 1 0 0 0 0-1.7l-11-6.86A1 1 0 0 0 8 5.14z" />
            </svg>
          )}
        </button>
      )}

      {/* Variant B: Bottom-Left Mute/Unmute Pill (Checkout Page) */}
      {showMutePill && (
        <button
          type="button"
          className="svp-mute-pill"
          style={{ bottom: `${bottomOffset}px` }}
          onClick={toggleMute}
          aria-label={isMuted ? "Unmute video" : "Mute video"}
        >
          {isMuted ? (
            <>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
              <span>Unmute</span>
            </>
          ) : (
            <>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
              <span>Mute</span>
            </>
          )}
        </button>
      )}

      {/* Variant C: Bottom Control Bar (Play/Pause + Progress Line + Speaker Icon) */}
      {shouldShowBottomBar && (
        <div
          className={`svp-bottom-bar ${isCheckoutPage ? "checkout-page-bar" : ""}`}
          style={{ bottom: `${bottomOffset}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Left Play / Pause Icon */}
          {!showCenterPlayBtn && (
            <button
              type="button"
              className="svp-bar-icon-btn"
              onClick={togglePlayPause}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="#ffffff">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="#ffffff">
                  <path d="M7 4.5v15a1 1 0 0 0 1.54.84l11.5-7.5a1 1 0 0 0 0-1.68l-11.5-7.5A1 1 0 0 0 7 4.5z" />
                </svg>
              )}
            </button>
          )}

          {/* Center Progress / Seek Line */}
          <div className="svp-progress-wrap">
            <input
              type="range"
              min="0"
              max="100"
              step="0.1"
              value={progress}
              onChange={handleSeek}
              aria-label="Video progress"
              className="svp-progress-slider"
              style={{
                background: `linear-gradient(to right, rgba(255, 255, 255, 1) ${progress}%, #636363 ${progress}%)`,
              }}
            />
          </div>

          {/* Right Speaker Mute / Unmute Icon */}
          <button
            type="button"
            className="svp-bar-icon-btn"
            onClick={toggleMute}
            aria-label={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? (
              <Image
                src={Muted}
                alt="Unmute"
                height={volumeIconHeight}
                width={volumeIconWidth}
              />
            ) : (
              <Image
                src={Unmuted}
                alt="Mute"
                height={volumeIconHeight}
                width={volumeIconWidth}
              />
            )}
          </button>
        </div>
      )}
    </div>
  );
};

export default SmartVideoPlayer;
