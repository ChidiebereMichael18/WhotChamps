"use client";
import { useEffect, useRef, useState } from "react";
import { socket } from "../lib/socket";
import {
  playCardSound,
  playClickSound,
  playDrawSound,
  playLoseSound,
  playShuffleSound,
  playSpecialSound,
  playTurnSound,
  playWinSound,
} from "../lib/sound";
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

export default function Table({ state: s, onLeave }: { state: State; onLeave: () => void }) {
  const [whot, setWhot] = useState<number | null>(null);
  const [botDiff, setBotDiff] = useState<Difficulty>("hard");
  const [copied, setCopied] = useState(false);
  const prevRef = useRef<State | null>(null);

  const mine = s.started && s.turn === s.me;
  const rules: Rules = s.rules ?? DEFAULT_RULES;
  const meName = s.players[s.me]?.name;
  const iWon = Boolean(s.winner && meName && s.winner === meName);
  const winnerPlayer = s.winner ? s.players.find((p) => p.name === s.winner) : undefined;
  const stackLayers = getStackLayers(s.deckCount);
  const discardLayers = getStackLayers(Math.max(0, s.pileCount - 1));
  const canDefendNow = Boolean(mine && s.pick > 0 && rules.defend && s.ok.some(Boolean));

  function updateRoomRule(next: Rules) {
    playClickSound();
    act({ act: "rules", rules: next });
  }

  function toggleRoomRule(key: RuleToggleKey) {
    updateRoomRule({ ...rules, [key]: !rules[key] });
  }

  // Sound effects triggered cleanly on state transitions
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = s;
    if (!prev) return;

    if (!prev.started && s.started) {
      playShuffleSound();
      return;
    }

    if (!prev.winner && s.winner) {
      if (s.winner === s.players[s.me]?.name) playWinSound();
      else playLoseSound();
      return;
    }

    if (s.log !== prev.log && s.started) {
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
        } else if (/I need /i.test(s.log)) playSpecialSound("whot");
      }
    }

    const wasMine = prev.started && prev.turn === prev.me;
    if (s.started && s.turn === s.me && !wasMine) {
      playTurnSound();
    }
  }, [s]);

  // Close Whot picker if it's no longer our turn
  useEffect(() => {
    if (!mine) setWhot(null);
  }, [mine]);

  function copyCode() {
    playClickSound();
    navigator.clipboard?.writeText(s.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }).catch(() => {});
  }

  function handleMarket() {
    if (!mine) return;
    act({ act: "market" });
  }

  function handleCardClick(i: number) {
    const c = s.hand[i];
    if (!c || !s.ok[i]) return;
    if (c.n === 20) {
      playClickSound();
      setWhot(i);
    } else {
      act({ act: "play", i });
    }
  }

  const canPlayAny = s.ok.some(Boolean);

  return (
    <div className="game-wrap">
      <Confetti active={Boolean(s.winner)} />

      {/* Player Seats Bar */}
      <div className="seats-bar">
        {s.players.map((p, i) => {
          const isTurn = s.started && i === s.turn;
          const isMe = i === s.me;
          return (
            <div key={i} className={`seat-pill ${isTurn ? "active" : ""} ${isMe ? "is-me" : ""}`}>
              <Avatar avatar={p.avatar} name={p.name} size={36} />
              <div className="seat-meta">
                <div className="seat-name">
                  {p.name}
                  {isMe && <span className="you-tag">YOU</span>}
                  {p.bot && p.difficulty && (
                    <span className={`bot-tag bot-${p.difficulty}`}>{p.difficulty}</span>
                  )}
                </div>
                <div className="seat-cards">
                  {s.started ? `${p.cards} ${p.cards === 1 ? "card" : "cards"}` : isTurn ? "Playing" : "Ready"}
                </div>
              </div>
              {isTurn && <span className="turn-dot" aria-label="Active turn" />}
            </div>
          );
        })}
      </div>

      {/* Main Oval Table */}
      <div className={`arena-table ${mine ? "your-turn-table" : ""}`}>
        {s.top ? (
          <div className="table-center">
            {/* Market Draw Stack */}
            <div className="pile-slot">
              <button
                type="button"
                className={`market-stack ${mine ? "clickable" : ""} ${mine && s.pick > 0 ? "danger-pulse" : ""} ${mine && !canPlayAny && s.pick === 0 ? "hint-pulse" : ""}`}
                onClick={handleMarket}
                disabled={!mine}
                aria-label={s.pick > 0 ? `Pick ${s.pick} cards from market` : `Draw from market (${s.deckCount} cards left)`}
              >
                {s.pick > 0 && mine && (
                  <span className="pick-badge">PICK {s.pick}!</span>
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
                <div className="discard-top">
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
        ) : (
          <div className="waiting-box">
            <div className="waiting-label">Room Code</div>
            <div className="room-code">{s.code}</div>
            <button type="button" className="btn btn-gold" onClick={copyCode}>
              {copied ? "Copied!" : "Copy code"}
            </button>
            <p className="waiting-sub">Share with friends (2–4 players) or add an AI challenger below.</p>
          </div>
        )}
      </div>

      {/* Status Banner */}
      <div className={`status-bar ${mine ? "is-mine" : ""}`} aria-live="polite">
        <span className="status-text">{s.log}</span>
        <div className="status-actions">
          {mine && (
            <span className="turn-pill">
              {s.pick > 0
                ? canDefendNow
                  ? `Defend w/ ${s.pickCard} or Pick ${s.pick}!`
                  : `Must pick ${s.pick}!`
                : canPlayAny
                  ? "Your turn!"
                  : "No match — tap Market!"}
            </span>
          )}
          {s.started && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { playClickSound(); onLeave(); }}>
              Leave
            </button>
          )}
        </div>
      </div>

      {/* Active Rules Summary Strip */}
      {s.started && (
        <div className="active-rules-strip" aria-label="Active house rules">
          <span className="strip-label">Rules:</span>
          {RULE_META.filter((m) => rules[m.key]).map((m) => (
            <span key={m.key} className="strip-chip">{m.label}</span>
          ))}
          {RULE_META.every((m) => !rules[m.key]) && (
            <span className="strip-chip muted">Classic (no specials)</span>
          )}
        </div>
      )}

      {/* Pre-game Control Bar & Live Rules */}
      {!s.started && !s.winner && (
        <div className="pregame-wrap">
          <div className="rules-box room-rules-box">
            <div className="rules-header static">
              <span>Room Rules ({rules.startCards} starting cards)</span>
            </div>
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
          </div>

          <div className="controls-row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={s.players.length < 2}
              onClick={() => { playClickSound(); act({ act: "start" }); }}
            >
              Start game
            </button>
            {s.players.length < 4 && (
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
        </div>
      )}

      {/* Player Hand */}
      {s.hand.length > 0 && (
        <section className="hand-section">
          <div className="hand-head">
            <span>Your Hand</span>
            <span className="hand-count">{s.hand.length} {s.hand.length === 1 ? "card" : "cards"}</span>
          </div>
          <div className="hand-tray">
            {s.hand.map((c, i) => (
              <WhotCard
                key={`${c.s}-${c.n}-${i}`}
                card={c}
                rules={rules}
                disabled={!s.ok[i]}
                onClick={() => handleCardClick(i)}
              />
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

      {/* Victory Celebration Overlay */}
      {s.winner && (
        <div className="modal-backdrop winner-backdrop">
          <div className={`winner-card ${iWon ? "winner-you" : "winner-other"}`}>
            <div className="winner-crown">{iWon ? "🏆" : "🎲"}</div>
            <Avatar avatar={winnerPlayer?.avatar} name={s.winner} size={76} className="winner-avatar" />
            <div className="winner-eyebrow">{iWon ? "CHECK UP! YOU WON!" : "ROUND OVER"}</div>
            <h2 className="winner-title">{s.winner} takes the crown!</h2>
            {iWon && s.lastPoints !== null && s.lastPoints > 0 && (
              <div className="points-burst">+{s.lastPoints} {s.lastPoints === 1 ? "point" : "points"} on leaderboard</div>
            )}
            {iWon && s.ranked === false && (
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
                className="btn btn-ghost"
                onClick={() => { playClickSound(); onLeave(); }}
              >
                Back to lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
