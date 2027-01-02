import { randomBytes, randomInt } from "crypto";
import { Server, Socket } from "socket.io";
import { recordWinById } from "../controllers/leaderboard.controller";
import { Match } from "../models/Match";
import { Player } from "../models/Player";
import {
  lockStakeForPlayers,
  payoutPot,
  refundStakeUsers,
  sanitizeStake,
} from "../services/wallet.service";
import { verifyToken } from "../utils/auth";
import {
  DEFAULT_RULES,
  DIFFICULTIES,
  Difficulty,
  Room,
  Seat,
  chooseBotMove,
  fits,
  market,
  play,
  sanitizeRules,
  start,
  top,
} from "../game/engine";

const AI_NAMES: Record<Difficulty, readonly string[]> = {
  easy: ["Chidi AI", "Tunde AI", "Sade AI", "Kemi AI", "Bola AI"],
  hard: ["Emeka AI", "Ngozi AI", "Femi AI", "Zainab AI", "Dapo AI"],
  impossible: ["Oga Boss AI", "Chief Whot AI", "Madam Ace AI", "King Naija AI", "Grandmaster AI"],
};

function pickBotName(r: Room, difficulty: Difficulty): string {
  const pool = AI_NAMES[difficulty];
  const taken = new Set(r.players.map((p) => p.name.toLowerCase()));
  const available = pool.filter((name) => !taken.has(name.toLowerCase()));
  if (available.length) return available[randomInt(available.length)];
  let n = 1;
  while (taken.has(`challenger ${n} ai`)) n++;
  return `Challenger ${n} AI`;
}

const VALID_ENTER_ACTS = new Set(["quick", "ai", "create", "join"]);
const BOT_DELAY_RANGE: Record<Difficulty, [number, number]> = {
  easy: [1400, 3000],
  hard: [1300, 2900],
  impossible: [1200, 2800],
};

function getBotDelay(difficulty: Difficulty): number {
  const [min, max] = BOT_DELAY_RANGE[difficulty];
  return min + randomInt(max - min + 1);
}
const AI_POINTS: Record<Difficulty, number> = {
  easy: 1,
  hard: 2,
  impossible: 3,
};

function sanitizeDifficulty(raw: unknown): Difficulty {
  return DIFFICULTIES.includes(raw as Difficulty) ? (raw as Difficulty) : "hard";
}

function sanitizeAvatar(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/[^a-z0-9_-]/gi, "").slice(0, 24);
}

const rooms = new Map<string, Room>();
const id = (n: number) => randomBytes(n).toString("hex");

export function getLiveRoomsSnapshot() {
  return [...rooms.values()].map((r) => ({
    code: r.code,
    mode: r.mode || (r.open ? "random" : "multiplayer"),
    started: r.started,
    paused: Boolean(r.paused),
    stake: r.stake || 0,
    pot: r.pot || 0,
    turnSeconds: r.turnSeconds || 30,
    players: r.players.map((p) => ({
      name: p.name,
      cards: p.hand.length,
      bot: p.bot,
      difficulty: p.difficulty ?? null,
      offline: !p.bot && p.connected === false,
      ranked: Boolean(p.userId),
    })),
  }));
}

function newRoomCode(): string {
  let code = id(3).toUpperCase();
  while (rooms.has(code)) code = id(3).toUpperCase();
  return code;
}

function uniqueName(r: Room, raw: unknown): string {
  const base = String(raw ?? "").trim().slice(0, 14) || "Player";
  if (!r.players.some((p) => p.name === base)) return base;
  let n = 2;
  while (true) {
    const suffix = ` ${n}`;
    const candidate = `${base.slice(0, 14 - suffix.length)}${suffix}`;
    if (!r.players.some((p) => p.name === candidate)) return candidate;
    n++;
  }
}

const TURN_SECONDS = 30;
const MATCH_WAIT_SECONDS = 60;
const RECONNECT_GRACE_MS = 20_000;
const LOBBY_GRACE_MS = 120_000; // keep waiting rooms alive 2 min when switching apps to share links

function getTurnSeconds(_r: Room): number {
  return TURN_SECONDS;
}

function randomDifficulty(): Difficulty {
  return DIFFICULTIES[randomInt(DIFFICULTIES.length)];
}

function canPauseRoom(r: Room): boolean {
  return r.started && r.players.filter((p) => !p.bot).length === 1 && r.players.some((p) => p.bot);
}

export function registerGame(io: Server) {
  const send = (r: Room) => r.players.filter((p) => !p.bot).forEach((p) =>
    io.to(p.id).emit("state", {
      code: r.code, me: r.players.indexOf(p), started: r.started, turn: r.turn, need: r.need,
      pick: r.pick, pickCard: r.pickCard ?? null, rules: r.rules ?? DEFAULT_RULES,
      ranked: Boolean(p.userId),
      canPause: canPauseRoom(r),
      paused: Boolean(r.paused),
      stake: r.stake || 0,
      pot: r.pot || 0,
      lastPayout: r.lastPayout ?? 0,
      matchmaking: Boolean(r.open && !r.started && r.matchEndsAt),
      matchEndsAt: !r.started ? r.matchEndsAt ?? null : null,
      turnSeconds: r.turnSeconds ?? getTurnSeconds(r),
      turnEndsAt: r.paused ? null : r.turnEndsAt ?? null,
      pausedRemainingMs: r.paused ? r.pausedRemainingMs ?? null : null,
      log: r.log, winner: r.winner, top: r.pile.length ? top(r) : null,
      deckCount: r.deck.length,
      pileCount: r.pile.length,
      lastPoints: r.lastPoints ?? null,
      players: r.players.map((x) => ({
        name: x.name,
        cards: x.hand.length,
        bot: x.bot,
        offline: !x.bot && x.connected === false,
        avatar: x.avatar || "",
        difficulty: x.difficulty ?? null,
      })),
      hand: p.hand,
      ok: p.hand.map((c) => r.started && r.players[r.turn] === p && fits(r, c)),
    }));

  function finish(r: Room, winner?: Seat) {
    if (!winner) return;
    clearTimeout(r.timer);
    clearTimeout(r.turnTimer);
    r.turnEndsAt = null;

    const potToPay = r.pot || 0;
    const stakeAmt = r.stake || 0;
    const lockedIds = r.lockedUserIds ? [...r.lockedUserIds] : [];
    const matchMode = r.mode || (stakeAmt > 0 ? "stake" : r.players.some((p) => p.bot) ? "ai" : "multiplayer");

    // Reset escrow fields immediately to guarantee single payout
    r.pot = 0;
    r.lockedUserIds = [];

    // Log match history & update gamesPlayed/losses for signed-in users
    Match.create({
      roomCode: r.code,
      mode: matchMode,
      stake: stakeAmt,
      pot: potToPay,
      players: r.players.map((p) => ({ name: p.name, bot: p.bot, userId: p.userId || "" })),
      winnerName: winner.name,
      winnerIsBot: winner.bot,
    }).catch(console.error);

    r.players
      .filter((p) => p.userId && !p.bot)
      .forEach((p) => {
        const inc = p === winner ? { gamesPlayed: 1 } : { gamesPlayed: 1, losses: 1 };
        Player.updateOne({ _id: p.userId }, { $inc: inc }).catch(console.error);
      });

    if (winner.bot) {
      r.lastPoints = 0;
      r.lastPayout = 0;
      // Refund any locked stake if a staked human forfeited to AI takeover
      if (potToPay > 0 && lockedIds.length) {
        refundStakeUsers(lockedIds, stakeAmt, r.code, `Refunded — room ${r.code} ended with AI`).catch(console.error);
      }
      return;
    }

    const humans = r.players.filter((p) => !p.bot).length;
    let points = 3;
    if (humans <= 1) {
      const botDiffs = r.players.filter((p) => p.bot).map((p) => p.difficulty ?? "hard");
      points = botDiffs.length ? Math.max(...botDiffs.map((d) => AI_POINTS[d])) : 1;
    }

    if (winner.userId) {
      r.lastPoints = points;
      recordWinById(winner.userId, points, winner.avatar).catch(console.error);
      if (potToPay > 0) {
        r.lastPayout = potToPay;
        payoutPot(winner.userId, potToPay, r.code).catch(console.error);
      } else {
        r.lastPayout = 0;
      }
    } else {
      r.lastPoints = 0;
      r.lastPayout = 0;
    }
  }

  function armTurnTimer(r: Room, overrideMs?: number) {
    clearTimeout(r.turnTimer);
    if (r.paused) return;
    const active = r.players[r.turn];
    if (!r.started || !active || active.bot) {
      r.turnEndsAt = null;
      return;
    }
    const secs = getTurnSeconds(r);
    const durationMs = overrideMs !== undefined ? Math.max(1000, overrideMs) : secs * 1000;
    r.turnSeconds = secs;
    r.turnEndsAt = Date.now() + durationMs;
    const targetSeat = active;
    r.turnTimer = setTimeout(() => {
      if (!r.started || r.paused || r.players[r.turn] !== targetSeat || targetSeat.bot) return;
      if (market(r, targetSeat)) {
        r.log = `${r.log} (time up)`;
        armTurnTimer(r);
        send(r);
        runBot(r);
      }
    }, durationMs);
  }

  function runBot(r: Room) {
    clearTimeout(r.timer);
    if (r.paused) return;
    const active = r.players[r.turn];
    if (!r.started || !active?.bot) return;
    const extraPause = /General market!/i.test(r.log) ? 900 : 0;
    const delay = getBotDelay(active.difficulty ?? "hard") + extraPause;
    r.timer = setTimeout(() => {
      if (!r.started || r.paused || !r.players[r.turn]?.bot) return;
      const p = r.players[r.turn];
      const move = chooseBotMove(r, p);
      if (!move) market(r, p);
      else finish(r, play(r, p, move.index, move.shape));
      armTurnTimer(r);
      send(r);
      runBot(r);
    }, delay);
  }

  function startWithRandomBot(r: Room) {
    clearTimeout(r.matchTimer);
    r.matchEndsAt = null;
    if (r.started || !r.players.some((p) => !p.bot)) return;
    const diff = randomDifficulty();
    addBot(r, diff);
    r.open = false;
    start(r);
    r.log = `Matched with ${r.players.find((p) => p.bot)?.name} (${diff})! Game don start.`;
    armTurnTimer(r);
    send(r);
    runBot(r);
  }

  function armMatchTimer(r: Room) {
    clearTimeout(r.matchTimer);
    if (!r.open || r.started || r.players.length >= 2) {
      r.matchEndsAt = null;
      return;
    }
    r.matchEndsAt = Date.now() + MATCH_WAIT_SECONDS * 1000;
    r.matchTimer = setTimeout(() => startWithRandomBot(r), MATCH_WAIT_SECONDS * 1000);
  }

  const addBot = (r: Room, difficulty: Difficulty = "hard") => {
    if (r.players.length >= 4) return false;
    r.players.push({
      id: id(8),
      name: pickBotName(r, difficulty),
      bot: true,
      hand: [],
      avatar: difficulty === "impossible" ? "skull" : difficulty === "hard" ? "robot" : "sprout",
      difficulty,
    });
    return true;
  };

  io.on("connection", (socket: Socket) => {
    let room: Room | undefined;
    let seat: Seat | undefined;
    let lastReactAt = 0;
    let actionCount = 0;
    let actionWindowStart = 0;

    socket.on("enter", async (data, reply) => {
      if (room || typeof reply !== "function") return;
      const { act, code, avatar, difficulty, rules, token, stake } = data ?? {};
      if (!VALID_ENTER_ACTS.has(act)) {
        return reply({ error: "Invalid action." });
      }
      const requestedStake = act === "create" ? sanitizeStake(stake) : 0;
      const normalizedCode = String(code ?? "").trim().toUpperCase();
      let r = act === "join" ? rooms.get(normalizedCode)
        : act === "quick" ? [...rooms.values()].find((x) => x.open && !x.started && !(x.stake && x.stake > 0) && x.players.length < 4)
        : undefined;
      if (act === "join") {
        if (!normalizedCode || !r) {
          return reply({ error: "Room not found. Check the room code and try again." });
        }
        if (r.started) {
          return reply({ error: "A game is already in progress in this room." });
        }
        if (r.players.length >= 4) {
          return reply({ error: "This room is full (4/4 players)." });
        }
      }

      let authedUser: { id: string; name: string; avatar: string; coins: number } | null = null;
      const tokenPayload = verifyToken(token);
      if (tokenPayload) {
        try {
          const doc = await Player.findById(tokenPayload.sub).select("name email avatar coins");
          if (doc && doc.email) {
            authedUser = {
              id: doc._id.toString(),
              name: doc.name,
              avatar: doc.avatar || "",
              coins: doc.coins ?? 5000,
            };
          }
        } catch {
          // treat as guest if DB lookup fails
        }
      }

      if (requestedStake > 0) {
        if (!authedUser) {
          return reply({ error: "Sign in to create a staked Whot Coins room." });
        }
        if (authedUser.coins < requestedStake) {
          return reply({ error: `You need at least ${requestedStake} Whot Coins to stake.` });
        }
      }

      if (act === "join" && r && (r.stake || 0) > 0) {
        const roomStake = r.stake || 0;
        if (!authedUser) {
          return reply({ error: `Sign in to join this ${roomStake} Whot Coins staked room.` });
        }
        if (authedUser.coins < roomStake) {
          return reply({ error: `You need at least ${roomStake} Whot Coins to join this room.` });
        }
      }

      if (room) return; // guard against concurrent enter while awaiting DB
      if (!r) {
        r = {
          code: newRoomCode(),
          open: act === "quick",
          started: false,
          players: [],
          deck: [],
          pile: [],
          turn: 0,
          need: null,
          pick: 0,
          pickCard: null,
          rules: sanitizeRules(rules),
          mode: requestedStake > 0 ? "stake" : act === "ai" ? "ai" : act === "quick" ? "random" : "multiplayer",
          stake: requestedStake,
          pot: 0,
          lockedUserIds: [],
          log: requestedStake > 0 ? `Staked room · ${requestedStake} Whot Coins each` : "Waiting for players",
          winner: null,
        };
        rooms.set(r.code, r);
      } else if (act === "join") {
        if (r.started) return reply({ error: "A game is already in progress in this room." });
        if (r.players.length >= 4) return reply({ error: "This room is full (4/4 players)." });
      }
      const rawName = authedUser ? authedUser.name : data?.name;
      const name = uniqueName(r, rawName);
      const chosenAvatar = sanitizeAvatar(avatar) || authedUser?.avatar || "";
      const sessionId = id(12);
      seat = {
        id: socket.id,
        name,
        bot: false,
        hand: [],
        avatar: chosenAvatar,
        userId: authedUser?.id,
        sessionId,
        connected: true,
      };
      room = r;
      r.players.push(seat);
      const matchedQuick = act === "quick" && r.players.length >= 2;
      if (act === "ai") {
        addBot(r, sanitizeDifficulty(difficulty));
        start(r);
        armTurnTimer(r);
      } else if (matchedQuick) {
        clearTimeout(r.matchTimer);
        r.matchEndsAt = null;
        r.open = false;
        start(r);
        r.log = "Opponent found! Game don start.";
        armTurnTimer(r);
      } else if (act === "quick") {
        armMatchTimer(r);
      }
      reply({ sessionId, code: r.code });
      send(r);
      runBot(r);
    });

    socket.on("resume", (data, reply) => {
      if (room || typeof reply !== "function") return;
      const code = String(data?.code ?? "").trim().toUpperCase();
      const sessionId = typeof data?.sessionId === "string" ? data.sessionId.trim() : "";
      const r = rooms.get(code);
      if (!r || !sessionId) return reply({ error: "Session expired." });
      const target = r.players.find((p) => !p.bot && p.sessionId === sessionId);
      if (!target) return reply({ error: "Seat no longer available." });
      clearTimeout(target.reconnectTimer);
      target.reconnectTimer = undefined;
      target.connected = true;
      target.id = socket.id;
      room = r;
      seat = target;
      reply({ sessionId, code: r.code });
      send(r);
    });

    socket.on("action", async (data) => {
      const r = room, p = seat;
      if (!r || !p) return;
      const now = Date.now();
      if (now - actionWindowStart > 1000) {
        actionWindowStart = now;
        actionCount = 0;
      }
      if (++actionCount > 12) return;
      const { act, i, shape, difficulty, rules } = data ?? {};
      let changed = false;
      if (!r.started) {
        if (act === "addbot") {
          if ((r.stake || 0) > 0) {
            r.log = "AI is disabled in staked Whot Coins rooms.";
            send(r);
            return;
          }
          changed = addBot(r, sanitizeDifficulty(difficulty));
        }
        if (act === "match_now" && r.open && r.players.length === 1) {
          startWithRandomBot(r);
          return;
        }
        if (act === "rules") {
          r.rules = sanitizeRules(rules, r.rules ?? DEFAULT_RULES);
          r.log = "Rules updated";
          changed = true;
        }
        if (act === "start" && r.players.length > 1) {
          if ((r.stake || 0) > 0) {
            const lock = await lockStakeForPlayers(r.players, r.stake || 0, r.code);
            if (!lock.ok) {
              r.log = lock.error;
              send(r);
              return;
            }
            r.lockedUserIds = lock.lockedUserIds;
            r.pot = lock.pot;
          }
          changed = start(r);
        }
      } else if (act === "pause" && canPauseRoom(r) && !r.paused) {
        r.paused = true;
        r.pausedRemainingMs = r.turnEndsAt ? Math.max(1000, r.turnEndsAt - Date.now()) : null;
        r.turnEndsAt = null;
        clearTimeout(r.timer);
        clearTimeout(r.turnTimer);
        send(r);
        return;
      } else if (act === "resume" && canPauseRoom(r) && r.paused) {
        r.paused = false;
        const remaining = r.pausedRemainingMs ?? undefined;
        r.pausedRemainingMs = null;
        armTurnTimer(r, remaining);
        send(r);
        runBot(r);
        return;
      } else if (!r.paused && r.players[r.turn] === p) {
        if (act === "play") {
          const prevLen = r.pile.length;
          finish(r, play(r, p, Number(i), shape));
          changed = r.pile.length !== prevLen;
        }
        if (act === "market") changed = market(r, p);
      }
      if (!changed) return;
      armTurnTimer(r);
      send(r);
      runBot(r);
    });

    socket.on("react", (data) => {
      const r = room, p = seat;
      if (!r || !p) return;
      const now = Date.now();
      if (now - lastReactAt < 700) return;
      const raw = typeof data?.text === "string" ? data.text : "";
      const text = raw.replace(/\s+/g, " ").trim().slice(0, 48);
      if (!text) return;
      lastReactAt = now;
      const payload = {
        id: `${now}-${randomBytes(3).toString("hex")}`,
        seat: r.players.indexOf(p),
        name: p.name,
        text,
      };
      r.players.filter((x) => !x.bot).forEach((x) => io.to(x.id).emit("react", payload));
    });

    function cleanupRoomIfEmpty(r: Room) {
      if (!r.players.length || r.players.every((p) => p.bot)) {
        if ((r.pot || 0) > 0 && r.lockedUserIds?.length) {
          const ids = [...r.lockedUserIds];
          const amt = r.stake || 0;
          r.pot = 0;
          r.lockedUserIds = [];
          refundStakeUsers(ids, amt, r.code, `Refunded — room ${r.code} closed`).catch(console.error);
        }
        clearTimeout(r.timer);
        clearTimeout(r.turnTimer);
        clearTimeout(r.matchTimer);
        r.players.forEach((p) => clearTimeout(p.reconnectTimer));
        r.turnEndsAt = null;
        r.matchEndsAt = null;
        rooms.delete(r.code);
        return true;
      }
      return false;
    }

    function dropSeatNow(r: Room, s: Seat) {
      clearTimeout(s.reconnectTimer);
      s.reconnectTimer = undefined;
      if (r.started) {
        s.bot = true;
        s.connected = false;
        s.difficulty = s.difficulty ?? "hard";
        if (!s.name.endsWith(" AI")) {
          s.name = `${s.name.slice(0, 11).trim()} AI`;
        }
      } else {
        r.players = r.players.filter((p) => p !== s);
      }
      if (!cleanupRoomIfEmpty(r)) {
        if (r.players[r.turn] === s) armTurnTimer(r);
        send(r);
        runBot(r);
      }
    }

    socket.on("leave", () => {
      if (!room || !seat) return;
      const r = room, s = seat;
      room = undefined;
      seat = undefined;
      dropSeatNow(r, s);
    });

    socket.on("disconnect", () => {
      if (!room || !seat) return;
      const r = room, s = seat;
      // Ignore stale disconnect if seat already reattached to a newer socket
      if (s.id !== socket.id) return;
      // Keep both active games (20s) and waiting rooms (2 min) alive across app switches
      s.connected = false;
      const graceMs = r.started ? RECONNECT_GRACE_MS : LOBBY_GRACE_MS;
      clearTimeout(s.reconnectTimer);
      s.reconnectTimer = setTimeout(() => {
        if (s.connected === false && !s.bot) {
          dropSeatNow(r, s);
        }
      }, graceMs);
      send(r);
    });
  });
}
