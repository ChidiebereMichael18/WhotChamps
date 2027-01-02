"use client";
import { ChangeEvent, useEffect, useRef, useState } from "react";
import Logo from "../components/Logo";
import HowToPlay from "../components/HowToPlay";
import Lobby from "../components/Lobby";
import Table from "../components/Table";
import { clearActiveSession, getActiveSession } from "../lib/session";
import { socket } from "../lib/socket";
import {
  MUSIC_TRACKS,
  MusicTrackId,
  getCustomTrackTitle,
  getMusicVolume,
  getSavedTrack,
  hasCustomTrack,
  isMusicMuted,
  isMuted,
  loadCustomSong,
  onTrackChange,
  playClickSound,
  setMusicMuted,
  setMusicTrack,
  setMusicVolume,
  setMuted,
  startMusic,
} from "../lib/sound";
import { isVoiceMuted, setVoiceMuted, speakCallout } from "../lib/voice";
import { State } from "../lib/types";

export default function Home() {
  const [state, setState] = useState<State | null>(null);
  const [muted, setMutedState] = useState(false);
  const [musicMuted, setMusicMutedState] = useState(false);
  const [voiceMuted, setVoiceMutedState] = useState(false);
  const [track, setTrackState] = useState<MusicTrackId>("tlex");
  const [volume, setVolumeState] = useState(0.32);
  const [customName, setCustomName] = useState("");
  const [musicMenuOpen, setMusicMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const savedTrack = getSavedTrack();
    setMutedState(isMuted());
    setMusicMutedState(isMusicMuted());
    setVoiceMutedState(isVoiceMuted());
    setTrackState(savedTrack);
    setVolumeState(getMusicVolume());
    if (hasCustomTrack()) setCustomName(getCustomTrackTitle());
    onTrackChange((id) => setTrackState(id));

    // Start real Naija background music on first user gesture (browser autoplay rule)
    const unlock = () => {
      if (!isMusicMuted()) startMusic(savedTrack);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });

    const tryResume = () => {
      const saved = getActiveSession();
      if (!saved) return;
      if (!socket.connected) {
        socket.connect();
        return;
      }
      socket.emit("resume", saved, (res: { error?: string }) => {
        if (res?.error) {
          clearActiveSession();
          setState(null);
        }
      });
    };

    const onConnect = () => {
      const saved = getActiveSession();
      if (!saved) return;
      socket.emit("resume", saved, (res: { error?: string }) => {
        if (res?.error) {
          clearActiveSession();
          setState(null);
        }
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        tryResume();
      }
    };

    const lost = () => {
      // Only return to lobby immediately if the user has no active session to resume
      if (!getActiveSession()) setState(null);
    };

    tryResume();

    socket.on("connect", onConnect);
    socket.on("state", setState);
    socket.on("disconnect", lost);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      onTrackChange(null);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", onVisibility);
      socket.off("connect", onConnect);
      socket.off("state", setState);
      socket.off("disconnect", lost);
    };
  }, []);

  // Hide the floating "Built by MIKE" badge while in a room or active match
  useEffect(() => {
    document.body.classList.toggle("in-game", Boolean(state));
    return () => {
      document.body.classList.remove("in-game");
    };
  }, [state]);

  // Close music popover when clicking outside
  useEffect(() => {
    if (!musicMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMusicMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [musicMenuOpen]);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
    if (!next) playClickSound();
  }

  function toggleVoice() {
    const next = !voiceMuted;
    setVoiceMuted(next);
    setVoiceMutedState(next);
    if (!next) speakCallout("Voice on!", { interrupt: true });
  }

  function toggleMusicOnOff() {
    const next = !musicMuted;
    setMusicMuted(next);
    setMusicMutedState(next);
    playClickSound();
  }

  function chooseTrack(id: MusicTrackId) {
    playClickSound();
    setTrackState(id);
    setMusicMutedState(false);
    setMusicTrack(id);
  }

  function nextTrack() {
    const idx = MUSIC_TRACKS.findIndex((t) => t.id === track);
    const next = MUSIC_TRACKS[(idx + 1) % MUSIC_TRACKS.length];
    chooseTrack(next.id);
  }

  function handleVolume(val: number) {
    setVolumeState(val);
    setMusicVolume(val);
  }

  function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const title = loadCustomSong(file);
    setCustomName(title);
    setTrackState("custom");
    setMusicMutedState(false);
    e.target.value = "";
  }

  function handleLeave() {
    clearActiveSession();
    if (socket.connected) socket.emit("leave");
    socket.disconnect();
    setState(null);
  }

  const activeTitle =
    track === "custom"
      ? customName || "Your Song"
      : (MUSIC_TRACKS.find((t) => t.id === track) ?? MUSIC_TRACKS[0]).title;

  return (
    <main className="app-shell">
      <header className="top-header">
        <div className="brand-group">
          <Logo size={54} />
          <div>
            <h1 className="brand-title">Whot Champions</h1>
          </div>
        </div>
        <div className="audio-controls" ref={menuRef}>
          <div className="music-menu-wrap">
            <button
              type="button"
              className={`sound-toggle ${musicMuted ? "is-off" : ""}`}
              onClick={() => { playClickSound(); setMusicMenuOpen((v) => !v); }}
              aria-label="Open Naija music selector"
              aria-expanded={musicMenuOpen}
              title={`Music: ${musicMuted ? "Off" : activeTitle}`}
            >
              <span aria-hidden="true">{musicMuted ? "🎵" : "🎶"}</span>
              {musicMuted && <span className="slash-line" aria-hidden="true" />}
            </button>

            {musicMenuOpen && (
              <div className="music-popover" role="dialog" aria-label="Naija Radio">
                <div className="music-pop-head">
                  <span>Naija Radio</span>
                  <div className="music-pop-actions">
                    <button type="button" className="mini-btn" onClick={nextTrack} title="Next track">
                      ⏭
                    </button>
                    <button
                      type="button"
                      className={`mini-btn ${musicMuted ? "" : "on"}`}
                      onClick={toggleMusicOnOff}
                    >
                      {musicMuted ? "Play" : "Pause"}
                    </button>
                  </div>
                </div>

                <label className="vol-row">
                  <span>Vol</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.02"
                    value={volume}
                    onChange={(e) => handleVolume(Number(e.target.value))}
                    aria-label="Music volume"
                  />
                  <span>{Math.round(volume * 100)}%</span>
                </label>

                <div className="track-list">
                  {MUSIC_TRACKS.map((t) => {
                    const active = !musicMuted && track === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`track-item ${active ? "active" : ""}`}
                        onClick={() => chooseTrack(t.id)}
                      >
                        <span className="track-info">
                          <strong>{t.title}</strong>
                          <small>{t.artist}</small>
                        </span>
                        <span className="track-badge">{active ? "▶" : "♪"}</span>
                      </button>
                    );
                  })}

                  {customName && (
                    <button
                      type="button"
                      className={`track-item ${!musicMuted && track === "custom" ? "active" : ""}`}
                      onClick={() => chooseTrack("custom")}
                    >
                      <span className="track-info">
                        <strong>{customName}</strong>
                        <small>Your local song</small>
                      </span>
                      <span className="track-badge">{!musicMuted && track === "custom" ? "▶" : "♪"}</span>
                    </button>
                  )}
                </div>

                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/*"
                  hidden
                  onChange={handleUpload}
                />
                <button
                  type="button"
                  className="add-song-btn"
                  onClick={() => fileRef.current?.click()}
                >
                  + Play your own MP3
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className={`sound-toggle ${voiceMuted ? "is-off" : ""}`}
            onClick={toggleVoice}
            aria-label={voiceMuted ? "Turn on voice announcer" : "Turn off voice announcer"}
            title={voiceMuted ? "Voice: Off" : "Voice: On"}
          >
            <span aria-hidden="true">🗣️</span>
            {voiceMuted && <span className="slash-line" aria-hidden="true" />}
          </button>

          <button
            type="button"
            className={`sound-toggle ${muted ? "is-off" : ""}`}
            onClick={toggleMute}
            aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
            title={muted ? "SFX: Off" : "SFX: On"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
          <button
            type="button"
            className="sound-toggle"
            onClick={() => { playClickSound(); setHelpOpen(true); }}
            aria-label="Game rules"
            title="Rules"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="8" y1="13" x2="16" y2="13" />
              <line x1="8" y1="17" x2="13" y2="17" />
            </svg>
          </button>
        </div>
      </header>

      {helpOpen && <HowToPlay rules={state?.rules} onClose={() => setHelpOpen(false)} />}

      {state ? <Table state={state} onLeave={handleLeave} /> : (
        <>
          <Lobby />
          <footer className="seo-footer">
            Whot Champions — Free online Nigerian Whot card game with multiplayer rooms, Easy/Hard/Impossible AI, custom house rules, Naija Radio, and ranked leaderboards.
          </footer>
        </>
      )}
    </main>
  );
}
