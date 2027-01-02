"use client";
import { useEffect, useRef, useState } from "react";
import { buildWinShareImage } from "../lib/shareCard";
import { socket } from "../lib/socket";
import {
  playCardSound,
  playClickSound,
  playDrawSound,
  playLoseSound,
  playShuffleSound,
  playSpecialSound,
  playTickSound,
  playTurnSound,
  playWinSound,
} from "../lib/sound";
import { announceMove, speakCallout } from "../lib/voice";
import {
  DEFAULT_RULES,
  DIFFICULTIES,
  Difficulty,
  ICON,
  RULE_META,
  RuleToggleKey,
  Rules,
  SHAPES,
  State,
} from "../lib/types";
import Avatar from "./Avatar";
import Confetti from "./Confetti";
import WhotCard from "./WhotCard";

const act = (data: object) => socket.emit("action", data);

function getStackLayers(count: number): number {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 4) return 2;
  if (count <= 10) return 3;
  return 4;
}

function getMaxHints(players: State["players"]): number {
  const diffs = players.filter((p) => p.bot && p.difficulty).map((p) => p.difficulty);
  if (diffs.includes("impossible")) return 5;
  if (diffs.includes("hard")) return 3;
  return 2;
}

const QUICK_REACTIONS = ["E don cast!", "No mercy!", "Go market!", "Oya play!", "Last card oh!", "😂", "🔥", "👑"];

type HintTarget = { kind: "card"; index: number } | { kind: "market" } | null;
type Reaction = { id: string; seat: number; name: string; text: string };

export default function Table({ state: s, onLeave }: { state: State; onLeave: () => void }) {
  const [whot, setWhot] = useState<number | null>(null);
  const [botDiff, setBotDiff] = useState<Difficulty>("hard");
  const [copied, setCopied] = useState(false);
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared">("idle");
  const [confettiKey, setConfettiKey] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(() => getMaxHints(s.players));
  const [hintTarget, setHintTarget] = useState<HintTarget>(null);
  const [shakeIdx, setShakeIdx] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [timeLeftMs, setTimeLeftMs] = useState<number | null>(null);
  const [matchLeftSec, setMatchLeftSec] = useState<number | null>(null);
  const [reactions, setReactions] = useState<Record<number, Reaction>>({});
  const [reactOpen, setReactOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [preRulesOpen, setPreRulesOpen] = useState(false);
  const [chatText, setChatText] = useState("");
  const [deckBump, setDeckBump] = useState(false);
  const [tablePunch, setTablePunch] = useState(false);
  const [rotated, setRotated] = useState(false);
  const [gmToast, setGmToast] = useState<string | null>(null);
  const gmTimer = useRef<number | null>(null);
  const noticeTimer = useRef<number | null>(null);
  const reactionTimers = useRef<Map<number, number>>(new Map());
  const lastTickSec = useRef<number | null>(null);
  const prevRef = useRef<State | null>(null);

  const mine = s.started && !s.paused && s.turn === s.me;
  const rules: Rules = s.rules ?? DEFAULT_RULES;
  const maxHints = getMaxHints(s.players);
  const activeRuleLabels = RULE_META.filter((m) => rules[m.key]);
  const meName = s.players[s.me]?.name;
  const iWon = Boolean(s.winner && meName && s.winner === meName);
  const winnerPlayer = s.winner ? s.players.find((p) => p.name === s.winner) : undefined;
  const stackLayers = getStackLayers(s.deckCount);
  const discardLayers = getStackLayers(Math.max(0, s.pileCount - 1));

  function updateRoomRule(next: Rules) {
    playClickSound();
    act({ act: "rules", rules: next });
  }

  function toggleRoomRule(key: RuleToggleKey) {
    updateRoomRule({ ...rules, [key]: !rules[key] });
  }

  // Sound effects, voice callouts, and hint resets triggered on state transitions
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = s;
    if (!prev) return;

    if (!prev.started && s.started) {
      setHintsLeft(getMaxHints(s.players));
      setHintTarget(null);
      setRulesOpen(false);
      setReactOpen(false);
      setNotice(null);
      playShuffleSound();
      speakCallout("Game don start!", { interrupt: true });
      return;
    }

    if (!prev.winner && s.winner) {
      setHintTarget(null);
      const won = s.winner === s.players[s.me]?.name;
      if (won) playWinSound();
      else playLoseSound();
      announceMove(s.log, { winner: s.winner, iWon: won });
      return;
    }

    if (s.log !== prev.log && s.started) {
      // Trigger tactile deck draw bump & attack punch animations
      if (s.deckCount < prev.deckCount) {
        setDeckBump(true);
        window.setTimeout(() => setDeckBump(false), 320);
      }
      if (/Defended!|Pick (two|three)|General market/i.test(s.log)) {
        setTablePunch(true);
        window.setTimeout(() => setTablePunch(false), 360);
      }

      // Detect if any player just dropped to 1 card ("Last card!")
      const lastCardSeat = s.players.find(
        (p, idx) => p.cards === 1 && (prev.players[idx]?.cards ?? 0) > 1,
      );

      if (/picked (\d+) from market/i.test(s.log)) {
        const match = s.log.match(/picked (\d+)/i);
        playDrawSound(match ? Number(match[1]) : 1);
      } else if (/played /i.test(s.log)) {
        playCardSound();
        if (/Hold on/i.test(s.log)) playSpecialSound("hold");
        else if (/Defended!|Pick (two|three)/i.test(s.log)) playSpecialSound("attack");
        else if (/Suspension/i.test(s.log)) playSpecialSound("skip");
        else if (/General market/i.test(s.log)) {
          playSpecialSound("market");
          playDrawSound(Math.max(1, s.players.length - 1));
          const drewMe = (s.players[s.me]?.cards ?? 0) > (prev.players[prev.me]?.cards ?? 0);
          setGmToast(drewMe ? "GO MARKET! You drew +1 card" : "GO MARKET! Everyone drew +1");
          if (gmTimer.current !== null) window.clearTimeout(gmTimer.current);
          gmTimer.current = window.setTimeout(() => setGmToast(null), 2200);
        } else if (/I need /i.test(s.log)) playSpecialSound("whot");
      }

      announceMove(s.log, { lastCardBy: lastCardSeat?.name ?? null });
      // Clear active suggestion after any move happens
      setHintTarget(null);
    }

    const wasMine = prev.started && prev.turn === prev.me;
    if (s.started && s.turn === s.me && !wasMine) {
      playTurnSound();
    }
  }, [s]);

  // Close Whot picker & hint if it's no longer our turn
  useEffect(() => {
    if (!mine) {
      setWhot(null);
      setHintTarget(null);
    }
  }, [mine]);

  useEffect(() => () => {
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    if (gmTimer.current !== null) window.clearTimeout(gmTimer.current);
    reactionTimers.current.forEach((tid) => window.clearTimeout(tid));
  }, []);

  // Silent live reactions & quick chat (no sound played)
  useEffect(() => {
    const onReact = (payload: Reaction) => {
      setReactions((prev) => ({ ...prev, [payload.seat]: payload }));
      const old = reactionTimers.current.get(payload.seat);
      if (old !== undefined) window.clearTimeout(old);
      const tid = window.setTimeout(() => {
        setReactions((prev) => {
          if (prev[payload.seat]?.id !== payload.id) return prev;
          const next = { ...prev };
          delete next[payload.seat];
          return next;
        });
      }, 3200);
      reactionTimers.current.set(payload.seat, tid);
    };
    socket.on("react", onReact);
    return () => {
      socket.off("react", onReact);
    };
  }, []);

  function sendReaction(text: string) {
    const clean = text.trim().slice(0, 48);
    if (!clean) return;
    socket.emit("react", { text: clean });
  }

  // Live server-synced countdown timer (30s for all games; freezes when paused)
  useEffect(() => {
    lastTickSec.current = null;
    if (!s.started) {
      setTimeLeftMs(null);
      return;
    }
    if (s.paused) {
      setTimeLeftMs(s.pausedRemainingMs ?? null);
      return;
    }
    if (!s.turnEndsAt) {
      setTimeLeftMs(null);
      return;
    }
    const endsAt = s.turnEndsAt;
    const update = () => {
      const rem = Math.max(0, endsAt - Date.now());
      setTimeLeftMs(rem);
      const sec = Math.ceil(rem / 1000);
      if (mine && sec >= 1 && sec <= 5 && lastTickSec.current !== sec) {
        lastTickSec.current = sec;
        playTickSound(sec <= 2);
      }
    };
    update();
    const id = window.setInterval(update, 200);
    return () => window.clearInterval(id);
  }, [s.started, s.paused, s.pausedRemainingMs, s.turnEndsAt, mine]);

  // Live countdown while searching for a random online player
  useEffect(() => {
    if (!s.matchmaking || s.started || !s.matchEndsAt) {
      setMatchLeftSec(null);
      return;
    }
    const endsAt = s.matchEndsAt;
    const tick = () => setMatchLeftSec(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [s.matchmaking, s.started, s.matchEndsAt]);

  function flashNotice(msg: string) {
    setNotice(msg);
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 1600);
  }

  function copyCode() {
    playClickSound();
    navigator.clipboard?.writeText(s.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }).catch(() => {});
  }

  async function shareInvite() {
    playClickSound();
    const url = typeof window !== "undefined" ? `${window.location.origin}/?room=${s.code}` : "";
    const text = "⚔️ Challenge me on Whot Champions! Think you can beat me? Tap to play:";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Challenge me on Whot Champions!", text, url });
        return;
      }
    } catch {
      // user cancelled or share unavailable — fallback to clipboard
    }
    navigator.clipboard?.writeText(`${text}\n${url}`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  }

  async function shareResult() {
    playClickSound();
    const origin = typeof window !== "undefined" ? window.location.origin : "https://whotchamps.vercel.app";
    const winnerName = s.winner || "Champion";
    const pts = iWon && s.lastPoints && s.lastPoints > 0 ? s.lastPoints : 0;
    const url = `${origin}/win?name=${encodeURIComponent(winnerName)}${pts ? `&pts=${pts}` : ""}`;
    const ptsText = pts ? ` (+${pts} ${pts === 1 ? "pt" : "pts"})` : "";
    const text = `🏆 Check up! I just won on Whot Champions as ${winnerName}${ptsText}! Think you can beat me?`;
    try {
      const file = await buildWinShareImage({ winner: winnerName, points: pts, siteUrl: origin });
      if (navigator.share) {
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: "Whot Champions", text, url, files: [file] });
        } else {
          await navigator.share({ title: "Whot Champions", text, url });
        }
        setShareState("shared");
        setTimeout(() => setShareState("idle"), 2000);
        return;
      }
    } catch {
      // fallback to clipboard copy
    }
    navigator.clipboard?.writeText(`${text}\n${url}`).then(() => {
      setShareState("copied");
      setTimeout(() => setShareState("idle"), 2000);
    }).catch(() => {});
  }

  function replayConfetti() {
    playWinSound();
    setConfettiKey((k) => k + 1);
    announceMove(s.log, { winner: s.winner, iWon });
  }

  function handleMarket() {
    if (!mine) return;
    setHintTarget(null);
    act({ act: "market" });
  }

  function handleCardClick(i: number) {
    const c = s.hand[i];
    if (!c || !mine) return;
    if (!s.ok[i]) {
      playClickSound();
      setShakeIdx(i);
      setTimeout(() => setShakeIdx((cur) => (cur === i ? null : cur)), 380);
      if (s.pick > 0) {
        flashNotice(
          rules.defend && s.pickCard
            ? `Pick ${s.pick} or defend with a ${s.pickCard}!`
            : `Go market and pick ${s.pick}!`,
        );
      } else {
        flashNotice(s.need ? `Need ${ICON[s.need]} ${s.need} or Whot!` : "That card doesn't match!");
      }
      return;
    }
    setHintTarget(null);
    if (c.n === 20) {
      playClickSound();
      setWhot(i);
    } else {
      act({ act: "play", i });
    }
  }

  function handleHint() {
    if (!mine || hintsLeft <= 0 || hintTarget) return;
    playClickSound();
    const playable = s.hand
      .map((card, index) => ({ card, index }))
      .filter(({ index }) => s.ok[index]);

    setHintsLeft((left) => Math.max(0, left - 1));
    if (!playable.length) {
      setHintTarget({ kind: "market" });
      flashNotice(s.pick > 0 ? `Hint: Go market and pick ${s.pick}!` : "Hint: No match — go market!");
      return;
    }

    // Prefer non-Whot power cards, then regular matches, then Whot 20
    const nonWhot = playable.filter((x) => x.card.n !== 20);
    const power = nonWhot.filter((x) => [1, 2, 5, 8, 14].includes(x.card.n));
    const choice = power[0] ?? nonWhot[0] ?? playable[0];
    setHintTarget({ kind: "card", index: choice.index });
    flashNotice(`Hint: Try ${choice.card.s} ${choice.card.n}!`);
  }

  const totalMs = Math.max(1, (s.turnSeconds ?? 30) * 1000);
  const secondsLeft = timeLeftMs !== null ? Math.ceil(timeLeftMs / 1000) : null;
  const timerPct = timeLeftMs !== null ? Math.max(0, Math.min(100, (timeLeftMs / totalMs) * 100)) : 0;
  const timerUrgent = secondsLeft !== null && secondsLeft <= 5;

  async function toggleRotate() {
    playClickSound();
    const orientation = (typeof screen !== "undefined" ? screen.orientation : undefined) as
      | (ScreenOrientation & { lock?: (o: string) => Promise<void>; unlock?: () => void })
      | undefined;

    if (rotated) {
      setRotated(false);
      try { orientation?.unlock?.(); } catch { /* ignore */ }
      try { if (document.fullscreenElement) await document.exitFullscreen?.(); } catch { /* ignore */ }
      return;
    }

    // Try native fullscreen + landscape lock first (Android Chrome); fall back to CSS rotation (iOS Safari)
    try {
      if (orientation?.lock) {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
        await orientation.lock("landscape");
        setRotated(false);
        return;
      }
    } catch {
      // Fallback to CSS rotation below
    }
    setRotated(true);
  }

  return (
    <div className={`game-wrap ${rotated ? "is-rotated" : ""}`}>
      <Confetti key={confettiKey} active={iWon} />

      {/* Player Seats Bar */}
      <div className="seats-bar">
        {s.players.map((p, i) => {
          const isTurn = s.started && i === s.turn;
          const isMe = i === s.me;
          return (
            <div key={i} className={`seat-pill ${isTurn ? "active" : ""} ${isMe ? "is-me" : ""}`}>
              {reactions[i] && (
                <div key={reactions[i].id} className="reaction-bubble" role="status">
                  {reactions[i].text}
                </div>
              )}
              <Avatar avatar={p.avatar} name={p.name} size={28} />
              <div className="seat-meta">
                <div className="seat-name">
                  {p.name}
                  {isMe && <span className="you-tag">YOU</span>}
                  {p.bot && p.difficulty && (
                    <span className={`bot-tag bot-${p.difficulty}`}>{p.difficulty}</span>
                  )}
                </div>
                <div className="seat-cards">
                  {p.offline ? (
                    <span className="offline-tag">Reconnecting...</span>
                  ) : s.started ? (
                    p.cards === 1 ? (
                      <span className="last-card-tag">LAST CARD!</span>
                    ) : (
                      `${p.cards} cards`
                    )
                  ) : isTurn ? (
                    "Playing"
                  ) : (
                    "Ready"
                  )}
                </div>
              </div>
              {isTurn && <span className="turn-dot" aria-label="Active turn" />}
            </div>
          );
        })}
      </div>

      {/* Big Turn Callout outside the box */}
      {s.started && !s.winner && (
        <div
          className={`turn-banner ${mine ? (s.pick > 0 ? "is-danger" : "is-mine") : "is-waiting"}`}
          aria-live="polite"
        >
          {s.paused
            ? "⏸ PAUSED"
            : mine
              ? s.pick > 0
                ? `PICK ${s.pick}!`
                : "YOUR TURN!"
              : `${s.players[s.turn]?.name ?? "Opponent"}'s turn`}
        </div>
      )}

      {/* Main Oval Table */}
      <div className={`arena-table ${mine ? "your-turn-table" : ""} ${tablePunch ? "table-punch" : ""}`}>
        {gmToast && (
          <div className="gm-toast" role="alert">
            {gmToast}
          </div>
        )}
        {(s.stake || 0) > 0 && (
          <div className="pot-badge">
            🪙 {s.started && (s.pot || 0) > 0 ? `POT: ${s.pot?.toLocaleString()}` : `STAKE: ${s.stake?.toLocaleString()} each`}
          </div>
        )}
        {s.top ? (
          <div className="table-center">
            {/* Market Draw Stack */}
            <div className="pile-slot">
              <button
                type="button"
                className={`market-stack ${mine ? "clickable" : ""} ${deckBump ? "deck-bump" : ""} ${mine && s.pick > 0 ? "danger-pulse" : ""} ${hintTarget?.kind === "market" ? "hint-pulse" : ""}`}
                onClick={handleMarket}
                disabled={!mine}
                aria-label={s.pick > 0 ? `Pick ${s.pick} cards from market` : `Draw from market (${s.deckCount} cards left)`}
              >
                {s.pick > 0 && mine && (
                  <span className="pick-badge">PICK {s.pick}!</span>
                )}
                {hintTarget?.kind === "market" && !(s.pick > 0 && mine) && (
                  <span className="card-hint-pill stack-hint-pill">HINT</span>
                )}
                <div className="stack-visual" style={{ height: 132, width: 92 }}>
                  {stackLayers === 0 ? (
                    <div className="empty-deck">
                      <span>{s.pileCount > 1 ? "↻" : "∅"}</span>
                      <small>{s.pileCount > 1 ? "Reshuffle" : "Empty"}</small>
                    </div>
                  ) : (
                    Array.from({ length: stackLayers }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`card-back ${idx === stackLayers - 1 ? "card-back-top" : ""}`}
                        style={{
                          transform: `translate(${-idx * 2}px, ${-idx * 3.5}px)`,
                          zIndex: idx,
                        }}
                      >
                        {idx === stackLayers - 1 && (
                          <div className="card-back-design">
                            <span>WHOT</span>
                            <small>{s.deckCount}</small>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </button>
              <span className="pile-label">
                {s.pick > 0 ? `Pick ${s.pick} cards` : `Market (${s.deckCount})`}
              </span>
            </div>

            {/* Active Discard Pile */}
            <div className="pile-slot">
              <div className="discard-stack">
                {Array.from({ length: discardLayers }).map((_, idx) => (
                  <div
                    key={idx}
                    className="discard-under"
                    style={{
                      transform: `translate(${(discardLayers - idx) * 2}px, ${(discardLayers - idx) * 2}px) rotate(${(idx % 2 === 0 ? -1 : 1) * (idx + 1) * 2.5}deg)`,
                    }}
                    aria-hidden="true"
                  />
                ))}
                <div key={`${s.pileCount}-${s.top.s}-${s.top.n}`} className="discard-top card-slam">
                  <WhotCard card={s.top} large rules={rules} />
                </div>
              </div>
              <span className="pile-label">
                {s.need ? (
                  <span className="need-chip">Need {ICON[s.need]} {s.need}</span>
                ) : (
                  "Top Card"
                )}
              </span>
            </div>
          </div>
        ) : s.matchmaking ? (
          <div className="waiting-box matchmaking-box">
            <div className="radar-ring" aria-hidden="true">⚔️</div>
            <div className="waiting-label">Random Online Match</div>
            <h2 className="match-title">Finding a worthy opponent...</h2>
            <p className="waiting-sub">
              {matchLeftSec !== null && matchLeftSec > 0
                ? `No one yet? Random AI challenger joins in ${matchLeftSec}s`
                : "Matching you with an AI challenger now..."}
            </p>
            <div className="waiting-actions">
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => { playClickSound(); act({ act: "match_now" }); }}
              >
                ⚡ Play AI now
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => { playClickSound(); onLeave(); }}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="waiting-box">
            <div className="waiting-label">Challenge Link Ready</div>
            <div className="room-code">{s.code}</div>
            <div className="waiting-actions">
              <button type="button" className="btn btn-gold" onClick={shareInvite}>
                {copied ? "Link copied!" : "⚔️ Challenge a friend"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={copyCode}>
                Copy code
              </button>
            </div>
            <p className="waiting-sub">Share the link — friends tap it and land straight in your room.</p>
          </div>
        )}
        {s.started && s.top && (
          <div className={`table-log-pill ${notice ? "is-notice" : ""}`} aria-live="polite">
            {notice ?? s.log}
          </div>
        )}
      </div>

      {/* Compact Action Bar (progress line timer + turn badge + icon buttons) */}
      <div className={`status-bar ${s.started ? "is-compact" : ""} ${mine ? "is-mine" : ""} ${timerUrgent && mine ? "timer-warn-bar" : ""}`}>
        {s.started && secondsLeft !== null && (
          <div
            className="timer-track"
            role="progressbar"
            aria-label={`${secondsLeft} seconds left`}
            aria-valuemin={0}
            aria-valuemax={s.turnSeconds ?? 30}
            aria-valuenow={secondsLeft}
          >
            <div
              className={`timer-fill ${timerUrgent ? "urgent" : ""}`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
        )}
        {!s.started && (
          <span className="status-text" aria-live="polite">{notice ?? s.log}</span>
        )}
        {s.started && (
          <div className="status-icon-actions">
            {s.canPause && (
              <button
                type="button"
                className="table-icon-btn"
                onClick={() => {
                  playClickSound();
                  act({ act: s.paused ? "resume" : "pause" });
                }}
                aria-label={s.paused ? "Resume game" : "Pause game"}
                title={s.paused ? "Resume" : "Pause"}
              >
                {s.paused ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5.5v13l11-6.5L8 5.5Z" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
                    <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
                  </svg>
                )}
              </button>
            )}
            <button
              type="button"
              className="table-icon-btn is-hint"
              disabled={!mine || hintsLeft <= 0 || Boolean(hintTarget)}
              onClick={handleHint}
              aria-label={`Hint (${hintsLeft} left)`}
              title={`Use one of your ${maxHints} hints this match`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.7.5 1 1.2 1 2v.3h6v-.3c0-.8.3-1.5 1-2A7 7 0 0 0 12 2Z" />
              </svg>
              <span className="icon-count">{hintsLeft}</span>
            </button>
            <button
              type="button"
              className={`table-icon-btn ${rotated ? "is-active" : ""}`}
              onClick={toggleRotate}
              aria-label={rotated ? "Exit rotated view" : "Rotate table to landscape"}
              title={rotated ? "Back to portrait" : "Rotate screen"}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16.466 7.5C15.643 4.237 13.952 2 12 2 9.239 2 7 6.477 7 12s2.239 10 5 10c.342 0 .677-.069 1-.2" />
                <path d="m15.194 13.707 3.814 1.86-1.86 3.814" />
                <path d="M19 15.57c-1.804.885-4.274 1.43-7 1.43-5.523 0-10-2.239-10-5s4.477-5 10-5c4.838 0 8.873 1.718 9.8 4" />
              </svg>
            </button>
            <button
              type="button"
              className="table-icon-btn is-leave"
              onClick={() => { playClickSound(); onLeave(); }}
              aria-label="Leave match"
              title="Leave match"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Pre-game Control Bar & Collapsible Live Rules */}
      {!s.started && !s.winner && !s.matchmaking && (
        <div className="pregame-wrap">
          <div className="controls-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={s.players.length < 2}
              onClick={() => { playClickSound(); act({ act: "start" }); }}
            >
              Start game
            </button>
            {s.players.length < 4 && !(s.stake && s.stake > 0) && (
              <div className="add-bot-group">
                <select
                  className="diff-select"
                  value={botDiff}
                  onChange={(e) => setBotDiff(e.target.value as Difficulty)}
                  aria-label="Bot difficulty"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d.id} value={d.id}>{d.label} AI</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={() => { playClickSound(); act({ act: "addbot", difficulty: botDiff }); }}
                >
                  + Add AI
                </button>
              </div>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => { playClickSound(); onLeave(); }}>
              Leave room
            </button>
          </div>

          <div className="rules-box room-rules-box">
            <button
              type="button"
              className="rules-header"
              onClick={() => { playClickSound(); setPreRulesOpen((v) => !v); }}
              aria-expanded={preRulesOpen}
            >
              <span>Room Rules ({activeRuleLabels.length} active · {rules.startCards} cards)</span>
              <span className="rules-caret" aria-hidden="true">{preRulesOpen ? "▲" : "▼"}</span>
            </button>
            {preRulesOpen && (
              <div className="rules-body">
                <div className="rules-grid">
                  {RULE_META.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      className={`rule-chip ${rules[m.key] ? "on" : "off"}`}
                      onClick={() => toggleRoomRule(m.key)}
                      aria-pressed={rules[m.key]}
                    >
                      <span className="rule-code">{m.code}</span>
                      <span className="rule-text">
                        <strong>{m.label}</strong>
                        <small>{m.desc}</small>
                      </span>
                      <span className="rule-state">{rules[m.key] ? "ON" : "OFF"}</span>
                    </button>
                  ))}
                </div>
                {rules.defend && (
                  <div className="start-cards-row">
                    <span className="start-cards-label">1v1 Defend style:</span>
                    <div className="start-cards-btns">
                      <button
                        type="button"
                        className={`count-btn wide-btn ${(rules.defendMode ?? "stack") === "stack" ? "selected" : ""}`}
                        onClick={() => updateRoomRule({ ...rules, defendMode: "stack" })}
                      >
                        Stack (2→4)
                      </button>
                      <button
                        type="button"
                        className={`count-btn wide-btn ${rules.defendMode === "block" ? "selected" : ""}`}
                        onClick={() => updateRoomRule({ ...rules, defendMode: "block" })}
                      >
                        Block (Cancel)
                      </button>
                    </div>
                  </div>
                )}
                <div className="start-cards-row">
                  <span className="start-cards-label">Starting hand:</span>
                  <div className="start-cards-btns">
                    {[4, 5, 6, 7].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        className={`count-btn ${rules.startCards === cnt ? "selected" : ""}`}
                        onClick={() => updateRoomRule({ ...rules, startCards: cnt })}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact Rules & Reactions Toolbar (saves vertical space on mobile) */}
      <section className="table-tools" aria-label="Table rules and reactions">
        <div className="table-tools-row">
          {s.started && (
            <button
              type="button"
              className={`tool-toggle ${rulesOpen ? "open" : ""}`}
              onClick={() => {
                playClickSound();
                setRulesOpen((v) => !v);
                setReactOpen(false);
              }}
              aria-expanded={rulesOpen}
              aria-controls="rules-panel"
            >
              <span>📜 Rules ({activeRuleLabels.length})</span>
              <span className="rules-caret" aria-hidden="true">{rulesOpen ? "▲" : "▼"}</span>
            </button>
          )}
          <button
            type="button"
            className={`tool-toggle ${reactOpen ? "open" : ""}`}
            onClick={() => {
              playClickSound();
              setReactOpen((v) => !v);
              setRulesOpen(false);
            }}
            aria-expanded={reactOpen}
            aria-controls="react-panel"
          >
            <span>💬 Reactions</span>
            <span className="rules-caret" aria-hidden="true">{reactOpen ? "▲" : "▼"}</span>
          </button>
        </div>

        {s.started && rulesOpen && (
          <div id="rules-panel" className="active-rules-strip compact-rules-panel" aria-label="Active house rules">
            {activeRuleLabels.length > 0 ? (
              activeRuleLabels.map((m) => (
                <span key={m.key} className="strip-chip">
                  {m.label}
                  {m.key === "defend" && ` (${rules.defendMode === "block" ? "Block" : "Stack"})`}
                </span>
              ))
            ) : (
              <span className="strip-chip muted">Classic (no specials)</span>
            )}
          </div>
        )}

        {reactOpen && (
          <div id="react-panel" className="react-bar">
            <div className="react-chips">
              {QUICK_REACTIONS.map((label) => (
                <button
                  key={label}
                  type="button"
                  className="react-chip"
                  onClick={() => {
                    sendReaction(label);
                    setReactOpen(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <form
              className="react-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim()) return;
                sendReaction(chatText);
                setChatText("");
                setReactOpen(false);
              }}
            >
              <input
                className="react-input"
                placeholder="Say something..."
                maxLength={48}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                aria-label="Send quick chat message"
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={!chatText.trim()}>
                Send
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Player Hand */}
      {s.hand.length > 0 && (
        <section className="hand-section">
          <div className="hand-head">
            <span>Your Hand</span>
            <span className="hand-count">{s.hand.length} {s.hand.length === 1 ? "card" : "cards"}</span>
          </div>
          <div className="hand-tray">
            {s.hand.map((c, i) => (
              <div key={`${c.s}-${c.n}-${i}`} className="hand-card-slot">
                <WhotCard
                  card={c}
                  rules={rules}
                  canTap={mine}
                  hinted={hintTarget?.kind === "card" && hintTarget.index === i}
                  shaking={shakeIdx === i}
                  onClick={mine ? () => handleCardClick(i) : undefined}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Whot Shape Picker Modal */}
      {mine && whot !== null && (
        <div className="modal-backdrop" onClick={() => setWhot(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>I need...</h3>
            <p className="modal-sub">Choose the shape players must match</p>
            <div className="shape-grid">
              {SHAPES.map((shape) => (
                <button
                  key={shape}
                  type="button"
                  className="shape-btn"
                  onClick={() => {
                    playSpecialSound("whot");
                    act({ act: "play", i: whot, shape });
                    setWhot(null);
                  }}
                >
                  <span className="shape-btn-icon">{ICON[shape]}</span>
                  <span>{shape}</span>
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-ghost" onClick={() => setWhot(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Pause Overlay (AI mode only) */}
      {s.paused && s.started && (
        <div className="modal-backdrop">
          <div className="modal-card pause-card" role="dialog" aria-modal="true" aria-label="Game paused">
            <div className="pause-icon">⏸</div>
            <h3>Game Paused</h3>
            <p className="modal-sub">
              {secondsLeft !== null ? `Clock frozen at ${secondsLeft}s.` : "AI is waiting for you."}
            </p>
            <div className="winner-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => { playClickSound(); act({ act: "resume" }); }}
              >
                ▶ Resume
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => { playClickSound(); onLeave(); }}
              >
                Leave match
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End-of-Round Overlay (Win vs Loss) */}
      {s.winner && (
        <div className="modal-backdrop winner-backdrop">
          {iWon ? (
            <div className="winner-card winner-you" role="dialog" aria-modal="true" aria-label="You won">
              <div className="winner-crown">🏆</div>
              <Avatar avatar={winnerPlayer?.avatar} name={s.winner} size={76} className="winner-avatar" />
              <div className="winner-eyebrow">CHECK UP! YOU WON!</div>
              <h2 className="winner-title">{s.winner} takes the crown!</h2>
              {s.lastPayout && s.lastPayout > 0 ? (
                <div className="points-burst pot-burst">🪙 +{s.lastPayout.toLocaleString()} Whot Coins won!</div>
              ) : null}
              {s.lastPoints !== null && s.lastPoints > 0 && (
                <div className="points-burst">+{s.lastPoints} {s.lastPoints === 1 ? "point" : "points"} on leaderboard</div>
              )}
              {s.ranked === false && (
                <p className="guest-note">Sign in from the lobby to save your wins on the leaderboard.</p>
              )}
              <div className="winner-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => { playClickSound(); act({ act: "start" }); }}
                >
                  Play again
                </button>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={shareResult}
                >
                  {shareState === "copied"
                    ? "Copied!"
                    : shareState === "shared"
                      ? "Shared!"
                      : "📤 Share win"}
                </button>
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={replayConfetti}
                  title="Replay confetti and victory voice"
                >
                  🎉 Celebrate
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => { playClickSound(); onLeave(); }}
                >
                  Back to lobby
                </button>
              </div>
            </div>
          ) : (
            <div className="winner-card winner-loss" role="dialog" aria-modal="true" aria-label="You lost">
              <div className="loss-icon">😔</div>
              <Avatar avatar={winnerPlayer?.avatar} name={s.winner} size={72} className="winner-avatar" />
              <div className="loss-eyebrow">YOU LOST</div>
              <h2 className="winner-title">{s.winner} checked up first</h2>
              {(s.stake || 0) > 0 && (
                <p className="loss-stake">−🪙 {s.stake?.toLocaleString()} Whot Coins stake</p>
              )}
              <p className="loss-sub">Tough round — shake it off and run it back!</p>
              <div className="winner-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => { playClickSound(); act({ act: "start" }); }}
                >
                  🔁 Rematch
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => { playClickSound(); onLeave(); }}
                >
                  Back to lobby
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
