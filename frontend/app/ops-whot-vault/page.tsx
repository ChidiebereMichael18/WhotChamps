"use client";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import Avatar from "../../components/Avatar";
import Logo from "../../components/Logo";
import { AuthUser, clearToken, fetchMe, getToken, loginAccount } from "../../lib/auth";
import { API } from "../../lib/socket";

type LiveRoom = {
  code: string;
  mode: string;
  started: boolean;
  paused: boolean;
  stake: number;
  pot: number;
  players: { name: string; cards: number; bot: boolean; difficulty: string | null; offline: boolean; ranked: boolean }[];
};

type Overview = {
  totalUsers: number;
  totalCoins: number;
  totalMatches: number;
  stakedMatches: number;
  totalPotVolume: number;
  liveRoomCount: number;
  liveRooms: LiveRoom[];
};

type AdminUser = {
  _id: string;
  name: string;
  email: string;
  avatar: string;
  role: string;
  coins: number;
  points: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  createdAt: string;
};

type AdminMatch = {
  _id: string;
  roomCode: string;
  mode: string;
  stake: number;
  pot: number;
  players: { name: string; bot: boolean }[];
  winnerName: string;
  winnerIsBot: boolean;
  createdAt: string;
};

type AdminTx = {
  _id: string;
  userName: string;
  type: string;
  amount: number;
  balanceAfter: number;
  roomCode: string;
  note: string;
  createdAt: string;
};

type Tab = "rooms" | "users" | "matches" | "transactions";

export default function AdminPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authErr, setAuthErr] = useState("");

  const [tab, setTab] = useState<Tab>("rooms");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [matches, setMatches] = useState<AdminMatch[]>([]);
  const [txs, setTxs] = useState<AdminTx[]>([]);
  const [search, setSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [adjusting, setAdjusting] = useState<{ id: string; name: string } | null>(null);
  const [adjustAmt, setAdjustAmt] = useState("500");
  const [adjustNote, setAdjustNote] = useState("Admin bonus");

  const authHeaders = useCallback(() => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${getToken() || ""}`,
  }), []);

  const loadAll = useCallback(async (q = "") => {
    const hdrs = authHeaders();
    try {
      const [ovRes, uRes, mRes, tRes] = await Promise.all([
        fetch(`${API}/api/ops-vault/overview`, { headers: hdrs }),
        fetch(`${API}/api/ops-vault/users${q ? `?q=${encodeURIComponent(q)}` : ""}`, { headers: hdrs }),
        fetch(`${API}/api/ops-vault/matches`, { headers: hdrs }),
        fetch(`${API}/api/ops-vault/transactions`, { headers: hdrs }),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (uRes.ok) setUsers(await uRes.json());
      if (mRes.ok) setMatches(await mRes.json());
      if (tRes.ok) setTxs(await tRes.json());
      setStatusMsg(ovRes.ok ? "" : "Admin access denied or backend unreachable.");
    } catch {
      setStatusMsg("Could not reach backend server.");
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchMe().then((u) => {
      setUser(u);
      setLoadingAuth(false);
      if (u?.isAdmin) loadAll();
    });
  }, [loadAll]);

  // Auto-refresh live rooms every 10s while on admin dashboard
  useEffect(() => {
    if (!user?.isAdmin) return;
    const id = window.setInterval(() => {
      loadAll(search);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [user, loadAll, search]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthErr("");
    const res = await loginAccount({ email, password });
    if (res.error || !res.user) {
      setAuthErr(res.error || "Sign in failed.");
      return;
    }
    setUser(res.user);
    setPassword("");
    if (res.user.isAdmin) loadAll();
  }

  async function submitAdjust(e: FormEvent) {
    e.preventDefault();
    if (!adjusting) return;
    const amt = Number(adjustAmt);
    const res = await fetch(`${API}/api/ops-vault/users/${adjusting.id}/coins`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ amount: amt, note: adjustNote }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStatusMsg(data.message || "Could not adjust coins.");
      return;
    }
    setStatusMsg(`Updated ${adjusting.name}'s balance to ${data.balance.toLocaleString()} coins.`);
    setAdjusting(null);
    loadAll(search);
  }

  if (loadingAuth) {
    return (
      <main className="app-shell">
        <div className="panel" style={{ textAlign: "center", marginTop: 40 }}>
          Loading Admin Panel...
        </div>
      </main>
    );
  }

  if (!user || !user.isAdmin) {
    return (
      <main className="app-shell admin-auth-shell">
        <div className="panel" style={{ maxWidth: 420, margin: "40px auto" }}>
          <div className="brand-group" style={{ justifyContent: "center", marginBottom: 14 }}>
            <Logo size={46} />
            <h1 className="brand-title" style={{ fontSize: 34 }}>Admin Panel</h1>
          </div>
          {user && !user.isAdmin ? (
            <>
              <p className="auth-error" style={{ textAlign: "center" }}>
                <strong>{user.email}</strong> does not have admin access.
              </p>
              <p className="modal-sub" style={{ textAlign: "center", fontSize: 13 }}>
                Add your email to <code>ADMIN_EMAILS</code> on Render (or set <code>role: &quot;admin&quot;</code> in MongoDB).
              </p>
              <div className="winner-actions">
                <button type="button" className="btn btn-ghost" onClick={() => { clearToken(); setUser(null); }}>
                  Sign out
                </button>
                <Link href="/" className="btn btn-primary" style={{ textDecoration: "none" }}>
                  Back to game
                </Link>
              </div>
            </>
          ) : (
            <form className="auth-form" onSubmit={handleLogin}>
              <label className="field-label" htmlFor="adm-email">Admin Email</label>
              <input id="adm-email" type="email" className="text-input" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <label className="field-label" htmlFor="adm-pass">Password</label>
              <input id="adm-pass" type="password" className="text-input" required value={password} onChange={(e) => setPassword(e.target.value)} />
              {authErr && <p className="auth-error">{authErr}</p>}
              <button type="submit" className="btn btn-primary" style={{ marginTop: 12 }}>
                Sign in to Admin
              </button>
              <Link href="/" className="btn btn-ghost" style={{ marginTop: 8, textAlign: "center", textDecoration: "none" }}>
                Back to game
              </Link>
            </form>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell admin-shell">
      <header className="top-header">
        <div className="brand-group">
          <Logo size={46} />
          <div>
            <h1 className="brand-title" style={{ fontSize: "clamp(26px, 5vw, 40px)" }}>Whot Admin</h1>
          </div>
        </div>
        <div className="audio-controls">
          <button type="button" className="btn btn-gold btn-sm" onClick={() => loadAll(search)}>
            ↻ Refresh
          </button>
          <Link href="/" className="btn btn-ghost btn-sm" style={{ textDecoration: "none" }}>
            ← Game
          </Link>
        </div>
      </header>

      {statusMsg && <div className="admin-banner">{statusMsg}</div>}

      {/* KPI Cards */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <small>Registered Players</small>
          <strong>{overview?.totalUsers ?? "—"}</strong>
        </div>
        <div className="kpi-card">
          <small>Live Rooms</small>
          <strong>{overview?.liveRoomCount ?? 0}</strong>
        </div>
        <div className="kpi-card">
          <small>Total Matches</small>
          <strong>{overview?.totalMatches ?? "—"}</strong>
        </div>
        <div className="kpi-card">
          <small>Coins in Circulation</small>
          <strong>🪙 {(overview?.totalCoins ?? 0).toLocaleString()}</strong>
        </div>
        <div className="kpi-card">
          <small>Staked Pot Volume</small>
          <strong>🪙 {(overview?.totalPotVolume ?? 0).toLocaleString()}</strong>
        </div>
      </section>

      {/* Tabs */}
      <div className="admin-tabs">
        {(["rooms", "users", "matches", "transactions"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            className={`admin-tab ${tab === t ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t === "rooms" ? `Live Rooms (${overview?.liveRoomCount ?? 0})` : t === "users" ? `Users (${users.length})` : t === "matches" ? "Matches" : "Ledger"}
          </button>
        ))}
      </div>

      <section className="panel admin-panel">
        {tab === "rooms" && (
          <div>
            {!overview?.liveRooms.length ? (
              <p className="empty-msg">No active rooms right now.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Mode</th>
                      <th>Status</th>
                      <th>Stake / Pot</th>
                      <th>Players</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.liveRooms.map((r) => (
                      <tr key={r.code}>
                        <td><code>{r.code}</code></td>
                        <td><span className="strip-chip">{r.mode}</span></td>
                        <td>{r.paused ? "Paused" : r.started ? "Playing" : "Waiting"}</td>
                        <td>{r.stake > 0 ? `🪙 ${r.stake} / ${r.pot}` : "Free"}</td>
                        <td>
                          {r.players.map((p, i) => (
                            <span key={i} className="admin-player-pill">
                              {p.name} ({p.cards}){p.bot ? " 🤖" : p.offline ? " ⚠️" : ""}
                            </span>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "users" && (
          <div>
            <form
              className="join-row"
              style={{ marginBottom: 12, marginTop: 0 }}
              onSubmit={(e) => { e.preventDefault(); loadAll(search); }}
            >
              <input
                className="text-input"
                placeholder="Search name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">Search</button>
            </form>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>Email</th>
                    <th>Coins</th>
                    <th>Pts / W-L</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <Avatar avatar={u.avatar} name={u.name} size={28} />
                          <strong>{u.name}</strong>
                          {u.role === "admin" && <span className="admin-tag">ADMIN</span>}
                        </div>
                      </td>
                      <td>{u.email}</td>
                      <td>🪙 {u.coins.toLocaleString()}</td>
                      <td>{u.points} pts · {u.wins}W/{u.losses}L</td>
                      <td>
                        <button
                          type="button"
                          className="mini-btn on"
                          onClick={() => { setAdjusting({ id: u._id, name: u.name }); setAdjustAmt("500"); }}
                        >
                          Adjust
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "matches" && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Room</th>
                  <th>Mode</th>
                  <th>Pot</th>
                  <th>Winner</th>
                  <th>Players</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((m) => (
                  <tr key={m._id}>
                    <td>{new Date(m.createdAt).toLocaleString()}</td>
                    <td><code>{m.roomCode}</code></td>
                    <td><span className="strip-chip">{m.mode}</span></td>
                    <td>{m.pot > 0 ? `🪙 ${m.pot.toLocaleString()}` : "—"}</td>
                    <td><strong>{m.winnerName}</strong></td>
                    <td>{m.players.map((p) => p.name).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "transactions" && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Player</th>
                  <th>Type</th>
                  <th>Amount</th>
                  <th>Balance</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {txs.map((tx) => (
                  <tr key={tx._id}>
                    <td>{new Date(tx.createdAt).toLocaleString()}</td>
                    <td><strong>{tx.userName}</strong></td>
                    <td><span className="strip-chip">{tx.type}</span></td>
                    <td style={{ color: tx.amount >= 0 ? "#059669" : "#b91c1c", fontWeight: 900 }}>
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                    </td>
                    <td>🪙 {tx.balanceAfter.toLocaleString()}</td>
                    <td>{tx.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {adjusting && (
        <div className="modal-backdrop" onClick={() => setAdjusting(null)}>
          <div className="modal-card" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <h3>Adjust Coins</h3>
            <p className="modal-sub">Player: <strong>{adjusting.name}</strong></p>
            <form className="auth-form" onSubmit={submitAdjust}>
              <label className="field-label">Amount (use negative to deduct)</label>
              <input
                type="number"
                className="text-input"
                required
                value={adjustAmt}
                onChange={(e) => setAdjustAmt(e.target.value)}
              />
              <label className="field-label">Note</label>
              <input
                className="text-input"
                maxLength={100}
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
              />
              <div className="auth-submit-row">
                <button type="submit" className="btn btn-primary">Save</button>
                <button type="button" className="btn btn-ghost" onClick={() => setAdjusting(null)}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
