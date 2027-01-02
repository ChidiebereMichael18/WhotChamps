import { Player } from "../models/Player";
import { Transaction, TxType } from "../models/Transaction";

export const SIGNUP_BONUS_COINS = 5000;
export const DAILY_BONUS_COINS = 500;
export const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const STAKE_OPTIONS = [0, 250, 500, 1000, 2500] as const;

export function sanitizeStake(raw: unknown): number {
  const n = Number(raw);
  return STAKE_OPTIONS.includes(n as (typeof STAKE_OPTIONS)[number]) ? n : 0;
}

export function isAdminUser(doc: { role?: string | null; email?: string | null }): boolean {
  if (doc.role === "admin") return true;
  const email = (doc.email || "").trim().toLowerCase();
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email);
}

/**
 * Atomically adjusts a user's coin balance and appends an immutable ledger transaction.
 * Debits enforce `coins >= |amount|` atomically so balances can never go negative.
 */
export async function adjustCoins(opts: {
  userId: string;
  amount: number;
  type: TxType;
  roomCode?: string;
  note?: string;
}): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  const amt = Math.trunc(opts.amount);
  if (!Number.isFinite(amt) || amt === 0) {
    return { ok: false, error: "Invalid coin amount." };
  }

  const filter = amt < 0 ? { _id: opts.userId, coins: { $gte: Math.abs(amt) } } : { _id: opts.userId };
  const updated = await Player.findOneAndUpdate(
    filter,
    { $inc: { coins: amt } },
    { new: true },
  );

  if (!updated) {
    return { ok: false, error: amt < 0 ? "Insufficient Whot Coins balance." : "User not found." };
  }

  await Transaction.create({
    userId: updated._id,
    userName: updated.name,
    type: opts.type,
    amount: amt,
    balanceAfter: updated.coins,
    roomCode: opts.roomCode || "",
    note: (opts.note || "").slice(0, 120),
  });

  return { ok: true, balance: updated.coins };
}

/**
 * Atomically locks `stake` from every player in a staked room.
 * Automatically refunds already-locked players if any player lacks funds.
 */
export async function lockStakeForPlayers(
  players: { userId?: string; name: string; bot: boolean }[],
  stake: number,
  roomCode: string,
): Promise<{ ok: true; lockedUserIds: string[]; pot: number } | { ok: false; error: string }> {
  if (stake <= 0) return { ok: true, lockedUserIds: [], pot: 0 };
  if (players.some((p) => p.bot || !p.userId)) {
    return { ok: false, error: "Staked matches require signed-in human players only." };
  }

  const locked: string[] = [];
  for (const p of players) {
    const res = await adjustCoins({
      userId: p.userId!,
      amount: -stake,
      type: "stake_lock",
      roomCode,
      note: `Stake locked for room ${roomCode}`,
    });
    if (!res.ok) {
      // Roll back everyone already locked
      for (const uid of locked) {
        await adjustCoins({
          userId: uid,
          amount: stake,
          type: "stake_refund",
          roomCode,
          note: `Stake refunded — ${p.name} could not cover stake`,
        }).catch(console.error);
      }
      return { ok: false, error: `${p.name} doesn't have enough Whot Coins (${stake} needed).` };
    }
    locked.push(p.userId!);
  }

  return { ok: true, lockedUserIds: locked, pot: stake * locked.length };
}

export async function refundStakeUsers(userIds: string[], stake: number, roomCode: string, note: string) {
  if (stake <= 0 || !userIds.length) return;
  for (const uid of userIds) {
    await adjustCoins({
      userId: uid,
      amount: stake,
      type: "stake_refund",
      roomCode,
      note,
    }).catch(console.error);
  }
}

export async function payoutPot(winnerUserId: string, pot: number, roomCode: string) {
  if (!winnerUserId || pot <= 0) return;
  await adjustCoins({
    userId: winnerUserId,
    amount: pot,
    type: "win_payout",
    roomCode,
    note: `Won staked pot in room ${roomCode}`,
  });
}

export async function claimDailyBonus(
  userId: string,
): Promise<{ ok: true; balance: number; nextClaimAt: number } | { ok: false; error: string; nextClaimAt?: number }> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - DAILY_COOLDOWN_MS);

  const updated = await Player.findOneAndUpdate(
    {
      _id: userId,
      email: { $type: "string", $ne: "" },
      $or: [{ lastDailyClaimAt: null }, { lastDailyClaimAt: { $lte: cutoff } }],
    },
    { $inc: { coins: DAILY_BONUS_COINS }, $set: { lastDailyClaimAt: now } },
    { new: true },
  );

  if (!updated) {
    const existing = await Player.findById(userId).select("lastDailyClaimAt");
    const nextAt = existing?.lastDailyClaimAt
      ? existing.lastDailyClaimAt.getTime() + DAILY_COOLDOWN_MS
      : now.getTime() + DAILY_COOLDOWN_MS;
    return {
      ok: false,
      error: "Daily bonus already claimed. Come back later!",
      nextClaimAt: nextAt,
    };
  }

  await Transaction.create({
    userId: updated._id,
    userName: updated.name,
    type: "daily_bonus",
    amount: DAILY_BONUS_COINS,
    balanceAfter: updated.coins,
    note: "Daily Whot Coins bonus",
  });

  return {
    ok: true,
    balance: updated.coins,
    nextClaimAt: now.getTime() + DAILY_COOLDOWN_MS,
  };
}
