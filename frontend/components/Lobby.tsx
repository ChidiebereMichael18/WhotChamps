"use client";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { PLAYER_AVATARS } from "../lib/avatars";
import {
  AuthUser,
  claimDailyCoins,
  clearToken,
  fetchMe,
  getToken,
  loginAccount,
  registerAccount,
} from "../lib/auth";
import { clearActiveSession, saveActiveSession } from "../lib/session";
import { API, socket } from "../lib/socket";
import { playClickSound } from "../lib/sound";
import {
  DEFAULT_RULES,
  DIFFICULTIES,
  Difficulty,
  Leader,
  RULE_META,
  RuleToggleKey,
  Rules,
  STAKE_OPTIONS,
} from "../lib/types";
import Avatar, { AvatarArtwork } from "./Avatar";

const AVATAR_KEY = "whot_avatar";
const NAME_KEY = "whot_name";
const DIFF_KEY = "whot_difficulty";
const RULES_KEY = "whot_rules";
const MEDALS = ["🥇", "🥈", "🥉"];

export default function Lobby() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [avatar, setAvatar] = useState(PLAYER_AVATARS[0].id);
  const [difficulty, setDifficulty] = useState<Difficulty>("hard");
  const [rules, setRules] = useState<Rules>(DEFAULT_RULES);
  const [showRules, setShowRules] = useState(false);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [busy, setBusy] = useState(false);
  const [invitedCode, setInvitedCode] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [stake, setStake] = useState<number>(0);
  const [dailyMsg, setDailyMsg] = useState<string>("");
  const [dailyBusy, setDailyBusy] = useState(false);

  // Simple auth state (Name + Email + Password)
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  function loadLeaderboard() {
    fetch(`${API}/api/leaderboard`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setLeaders)
      .catch(() => {});
  }

  useEffect(() => {
    try {
      const savedName = localStorage.getItem(NAME_KEY);
      const savedAvatar = localStorage.getItem(AVATAR_KEY);
      const savedDiff = localStorage.getItem(DIFF_KEY) as Difficulty | null;
      const savedRules = localStorage.getItem(RULES_KEY);
      if (savedName) setName(savedName);
      if (savedAvatar && PLAYER_AVATARS.some((a) => a.id === savedAvatar)) setAvatar(savedAvatar);
      if (savedDiff && DIFFICULTIES.some((d) => d.id === savedDiff)) setDifficulty(savedDiff);
      if (savedRules) {
        const parsed = JSON.parse(savedRules) as Partial<Rules>;
        setRules({ ...DEFAULT_RULES, ...parsed });
      }
    } catch {
      // ignore storage failures
    }
    loadLeaderboard();
    // Auto-fill room code when arriving via invite link (?room=ABC123)
    try {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get("room")?.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      if (roomParam) {
        setCode(roomParam);
        setInvitedCode(roomParam);
      }
    } catch {
      // ignore URL errors
    }
    fetchMe().then((u) => {
      if (u) {
        setUser(u);
        setName(u.name);
        if (u.avatar && PLAYER_AVATARS.some((a) => a.id === u.avatar)) setAvatar(u.avatar);
      }
    });
  }, []);

  function saveRules(next: Rules) {
    setRules(next);
    try {
      localStorage.setItem(RULES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function toggleRule(key: RuleToggleKey) {
    playClickSound();
    saveRules({ ...rules, [key]: !rules[key] });
  }

  function setStartCards(count: number) {
    playClickSound();
    saveRules({ ...rules, startCards: count });
  }

  function pickAvatar(id: string) {
    playClickSound();
    setAvatar(id);
    try {
      localStorage.setItem(AVATAR_KEY, id);
    } catch {
      // ignore
    }
  }

  function pickDifficulty(id: Difficulty) {
    playClickSound();
    setDifficulty(id);
    try {
      localStorage.setItem(DIFF_KEY, id);
    } catch {
      // ignore
    }
  }

  function openAuth(mode: "login" | "register") {
    playClickSound();
    setAuthMode(mode);
    setAuthError("");
    setAuthName(name.trim());
    setAuthOpen(true);
  }

  async function submitAuth(e: FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    const res =
      authMode === "register"
        ? await registerAccount({ name: authName, email: authEmail, password: authPassword, avatar })
        : await loginAccount({ email: authEmail, password: authPassword });
    setAuthBusy(false);
    if (res.error || !res.user) {
      setAuthError(res.error || "Something went wrong.");
      return;
    }
    setUser(res.user);
    setName(res.user.name);
    if (res.user.avatar && PLAYER_AVATARS.some((a) => a.id === res.user!.avatar)) {
      setAvatar(res.user.avatar);
    }
    setAuthPassword("");
    setAuthOpen(false);
    loadLeaderboard();
  }

  function signOut() {
    playClickSound();
    clearToken();
    setUser(null);
    setStake(0);
  }

  async function handleDaily() {
    playClickSound();
    setDailyBusy(true);
    setDailyMsg("");
    const res = await claimDailyCoins();
    setDailyBusy(false);
    if (res.error) {
      setDailyMsg(res.error);
      return;
    }
    if (typeof res.coins === "number") {
      setUser((prev) => (prev ? { ...prev, coins: res.coins!, lastDailyClaimAt: Date.now() } : prev));
      setDailyMsg("+500 coins claimed!");
      setTimeout(() => setDailyMsg(""), 2500);
    }
  }

  function enter(act: "quick" | "ai" | "create" | "join") {
    playClickSound();
    clearActiveSession();
    setJoinError(null);
    setBusy(true);
    const finalName = user ? user.name : name;
    try {
      localStorage.setItem(NAME_KEY, finalName.trim());
      localStorage.setItem(AVATAR_KEY, avatar);
      localStorage.setItem(DIFF_KEY, difficulty);
      localStorage.setItem(RULES_KEY, JSON.stringify(rules));
    } catch {
      // ignore
    }
    if (!socket.connected) socket.connect();
    socket.emit(
      "enter",
      {
        act,
        name: finalName,
        code,
        avatar,
        difficulty,
        rules,
        stake: act === "create" ? stake : 0,
        token: getToken() || undefined,
      },
      (res: { error?: string; sessionId?: string; code?: string }) => {
        setBusy(false);
        if (res?.error) {
          setJoinError(res.error);
          socket.disconnect();
        } else {
          if (res?.sessionId && res?.code) {
            saveActiveSession({ code: res.code, sessionId: res.sessionId });
          }
          if (invitedCode) {
            try {
              const url = new URL(window.location.href);
              url.searchParams.delete("room");
              window.history.replaceState({}, "", url.pathname + url.search);
            } catch {
              // ignore
            }
            setInvitedCode(null);
          }
        }
      },
    );
  }

  const activeCount = RULE_META.filter((m) => rules[m.key]).length;
  const dailyReady =
    !user?.lastDailyClaimAt || Date.now() - user.lastDailyClaimAt >= 24 * 60 * 60 * 1000;

  return (
    <div className="lobby-grid">
      <section className="panel">
        <div className="section-head">
          <h2>Player Setup</h2>
          <Avatar avatar={avatar} name={user?.name || name || "Player"} size={48} />
        </div>

        <label className="field-label" htmlFor="player-name">
          {user ? "Signed in as" : "Your name (guest)"}
        </label>
        <input
          id="player-name"
          className="text-input"
          placeholder="Enter your champion name"
          maxLength={14}
          value={user ? user.name : name}
          disabled={Boolean(user)}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="field-label">Pick your avatar</div>
        <div className="avatar-picker" role="radiogroup" aria-label="Choose avatar">
          {PLAYER_AVATARS.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`avatar-option ${avatar === a.id ? "selected" : ""}`}
              onClick={() => pickAvatar(a.id)}
              aria-label={a.label}
              aria-checked={avatar === a.id}
              role="radio"
              title={a.label}
            >
              <AvatarArtwork id={a.id} size={42} />
            </button>
          ))}
        </div>

        <div className="field-label">AI Difficulty</div>
        <div className="diff-grid" role="radiogroup" aria-label="AI difficulty">
          {DIFFICULTIES.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`diff-btn diff-${d.id} ${difficulty === d.id ? "selected" : ""}`}
              onClick={() => pickDifficulty(d.id)}
              aria-checked={difficulty === d.id}
              role="radio"
            >
              <span className="diff-title">{d.label}</span>
              <span className="diff-desc">{d.desc}</span>
              <span className="diff-pts">{d.points}</span>
            </button>
          ))}
        </div>

        {/* House Rules Panel */}
        <div className="rules-box">
          <button
            type="button"
            className="rules-header"
            onClick={() => { playClickSound(); setShowRules((v) => !v); }}
            aria-expanded={showRules}
          >
            <span>House Rules ({activeCount} active · {rules.startCards} cards)</span>
            <span className="rules-caret">{showRules ? "▲" : "▼"}</span>
          </button>

          {showRules && (
            <div className="rules-body">
              <div className="rules-grid">
                {RULE_META.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    className={`rule-chip ${rules[m.key] ? "on" : "off"}`}
                    onClick={() => toggleRule(m.key)}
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
                      onClick={() => { playClickSound(); saveRules({ ...rules, defendMode: "stack" }); }}
                    >
                      Stack (2→4)
                    </button>
                    <button
                      type="button"
                      className={`count-btn wide-btn ${rules.defendMode === "block" ? "selected" : ""}`}
                      onClick={() => { playClickSound(); saveRules({ ...rules, defendMode: "block" }); }}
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
                      onClick={() => setStartCards(cnt)}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Whot Coins Stake Selector (for Create room) */}
        <div className="stake-box">
          <div className="stake-head">
            <span className="field-label" style={{ margin: 0 }}>Room Stake (Whot Coins)</span>
            {user ? (
              <span className="coin-pill">🪙 {user.coins.toLocaleString()}</span>
            ) : (
              <small className="stake-hint">Sign in to stake</small>
            )}
          </div>
          <div className="stake-opts" role="radiogroup" aria-label="Room coin stake">
            {STAKE_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                className={`stake-btn ${stake === amt ? "selected" : ""}`}
                disabled={amt > 0 && (!user || user.coins < amt)}
                onClick={() => { playClickSound(); setStake(amt); }}
              >
                {amt === 0 ? "Free" : `🪙 ${amt}`}
              </button>
            ))}
          </div>
        </div>

        <div className="actions-grid">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => enter("ai")}>
            Play AI ({difficulty})
          </button>
          <button type="button" className="btn btn-accent" disabled={busy} onClick={() => enter("quick")}>
            Random online
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => enter("create")}>
            {stake > 0 ? `Stake 🪙 ${stake}` : "Create room"}
          </button>
        </div>

        {invitedCode && (
          <div className="invite-banner">
            <span>⚔️ Challenge from a friend! Room <strong>{invitedCode}</strong></span>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => enter("join")}>
              Accept
            </button>
          </div>
        )}

        <div className="join-row">
          <input
            className="text-input code-input"
            placeholder="Room code"
            maxLength={6}
            value={code}
            onChange={(e) => { setCode(e.target.value.toUpperCase()); if (joinError) setJoinError(null); }}
          />
          <button
            type="button"
            className={`btn ${invitedCode ? "btn-gold" : ""}`}
            disabled={busy || !code.trim()}
            onClick={() => enter("join")}
          >
            Join room
          </button>
        </div>
        {joinError && (
          <p className="auth-error" role="alert">
            {joinError}
          </p>
        )}
      </section>

      <section className="panel leaderboard-panel">
        <div className="section-head">
          <h2>Leaderboard</h2>
          <span className="badge">Top 10</span>
        </div>

        {/* Account / Rank Banner */}
        {user ? (
          <div className="auth-card signed-in">
            <Avatar avatar={user.avatar || avatar} name={user.name} size={38} />
            <div className="auth-card-info">
              <strong>
                {user.name}
                {user.isAdmin && <span className="admin-tag">ADMIN</span>}
              </strong>
              <small>
                🪙 {user.coins.toLocaleString()} · {user.points} {user.points === 1 ? "pt" : "pts"} · {user.wins}W
              </small>
              <div className="wallet-row">
                <button
                  type="button"
                  className={`mini-btn ${dailyReady ? "on" : ""}`}
                  disabled={dailyBusy || !dailyReady}
                  onClick={handleDaily}
                  title={dailyReady ? "Claim +500 free Whot Coins" : "Come back in 24h"}
                >
                  {dailyBusy ? "..." : dailyReady ? "+500 Daily" : "Claimed ✓"}
                </button>
                {user.isAdmin && (
                  <Link href="/ops-whot-vault" className="mini-btn" style={{ textDecoration: "none" }}>
                    🛡️ Admin
                  </Link>
                )}
                <button type="button" className="mini-btn" onClick={signOut}>
                  Sign out
                </button>
              </div>
              {dailyMsg && <small className="daily-msg">{dailyMsg}</small>}
            </div>
          </div>
        ) : (
          <div className="auth-card guest">
            <span className="auth-card-text">Sign in to appear on the leaderboard</span>
            <div className="auth-card-btns">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth("login")}>
                Sign in
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => openAuth("register")}>
                Sign up
              </button>
            </div>
          </div>
        )}

        {leaders.length === 0 ? (
          <p className="empty-msg">No ranked champion yet. Sign up and win a game to take #1!</p>
        ) : (
          <ol className="leader-list">
            {leaders.map((l, idx) => (
              <li key={l.name} className={`leader-item ${idx < 3 ? `top-${idx + 1}` : ""}`}>
                <span className="leader-rank">{MEDALS[idx] ?? idx + 1}</span>
                <Avatar avatar={l.avatar} name={l.name} size={42} />
                <div className="leader-info">
                  <span className="leader-name">{l.name}</span>
                  <span className="leader-wins">{l.wins} {l.wins === 1 ? "win" : "wins"}</span>
                </div>
                <span className="leader-points">{l.points} {l.points === 1 ? "pt" : "pts"}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Simple Sign In / Sign Up Modal (Name, Email, Password only) */}
      {authOpen && (
        <div className="modal-backdrop" onClick={() => setAuthOpen(false)}>
          <div className="modal-card auth-modal" role="dialog" aria-modal="true" aria-label={authMode === "login" ? "Sign in" : "Create account"} onClick={(e) => e.stopPropagation()}>
            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "login"}
                className={`auth-tab ${authMode === "login" ? "active" : ""}`}
                onClick={() => { setAuthMode("login"); setAuthError(""); }}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === "register"}
                className={`auth-tab ${authMode === "register" ? "active" : ""}`}
                onClick={() => { setAuthMode("register"); setAuthError(""); }}
              >
                Create account
              </button>
            </div>

            <form className="auth-form" onSubmit={submitAuth}>
              {authMode === "register" && (
                <div>
                  <label className="field-label" htmlFor="auth-name">Name</label>
                  <input
                    id="auth-name"
                    className="text-input"
                    placeholder="Your display name"
                    maxLength={14}
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                  />
                </div>
              )}

              <div>
                <label className="field-label" htmlFor="auth-email">Email</label>
                <input
                  id="auth-email"
                  type="email"
                  className="text-input"
                  placeholder="you@example.com"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="field-label" htmlFor="auth-password">Password</label>
                <input
                  id="auth-password"
                  type="password"
                  className="text-input"
                  placeholder={authMode === "register" ? "At least 6 characters" : "Your password"}
                  minLength={authMode === "register" ? 6 : 1}
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </div>

              {authError && <p className="auth-error">{authError}</p>}

              <div className="auth-submit-row">
                <button type="submit" className="btn btn-primary" disabled={authBusy}>
                  {authBusy ? "Please wait..." : authMode === "register" ? "Create account" : "Sign in"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setAuthOpen(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
