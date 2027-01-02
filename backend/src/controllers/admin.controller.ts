import { NextFunction, Request, Response } from "express";
import { Match } from "../models/Match";
import { Player } from "../models/Player";
import { Transaction } from "../models/Transaction";
import { adjustCoins, isAdminUser } from "../services/wallet.service";
import { getLiveRoomsSnapshot } from "../sockets/game.socket";
import { verifyToken } from "../utils/auth";

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const payload = verifyToken(token);
    if (!payload) return res.status(401).json({ message: "Sign in required." });

    const player = await Player.findById(payload.sub).select("name email role");
    if (!player || !isAdminUser(player)) {
      return res.status(403).json({ message: "Admin access required." });
    }
    next();
  } catch {
    res.status(401).json({ message: "Invalid session." });
  }
}

export async function getOverview(_req: Request, res: Response) {
  try {
    const [totalUsers, coinsAgg, totalMatches, stakedAgg] = await Promise.all([
      Player.countDocuments({ email: { $type: "string", $ne: "" } }),
      Player.aggregate([
        { $match: { email: { $type: "string", $ne: "" } } },
        { $group: { _id: null, total: { $sum: "$coins" } } },
      ]),
      Match.countDocuments(),
      Match.aggregate([
        { $match: { stake: { $gt: 0 } } },
        { $group: { _id: null, count: { $sum: 1 }, volume: { $sum: "$pot" } } },
      ]),
    ]);

    const liveRooms = getLiveRoomsSnapshot();
    res.json({
      totalUsers,
      totalCoins: coinsAgg[0]?.total ?? 0,
      totalMatches,
      stakedMatches: stakedAgg[0]?.count ?? 0,
      totalPotVolume: stakedAgg[0]?.volume ?? 0,
      liveRoomCount: liveRooms.length,
      liveRooms,
    });
  } catch (err) {
    console.error("Admin overview error:", err);
    res.status(500).json({ message: "Could not load overview." });
  }
}

export async function getUsers(req: Request, res: Response) {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const filter: Record<string, unknown> = { email: { $type: "string", $ne: "" } };
    if (q) {
      const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ name: new RegExp(safe, "i") }, { email: new RegExp(safe, "i") }];
    }
    const users = await Player.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .select("name email avatar role coins points wins losses gamesPlayed createdAt");
    res.json(users);
  } catch {
    res.status(500).json({ message: "Could not load users." });
  }
}

export async function adminAdjustCoins(req: Request, res: Response) {
  try {
    const userId = String(req.params.id || "");
    const amount = Number(req.body?.amount);
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "Admin adjustment";
    if (!Number.isFinite(amount) || Math.trunc(amount) === 0 || Math.abs(amount) > 1_000_000) {
      return res.status(400).json({ message: "Enter a valid non-zero amount (up to ±1,000,000)." });
    }
    const result = await adjustCoins({
      userId,
      amount: Math.trunc(amount),
      type: "admin_adjust",
      note,
    });
    if (!result.ok) return res.status(400).json({ message: result.error });
    res.json({ balance: result.balance });
  } catch {
    res.status(500).json({ message: "Could not adjust coins." });
  }
}

export async function getMatches(_req: Request, res: Response) {
  try {
    const matches = await Match.find().sort({ createdAt: -1 }).limit(50);
    res.json(matches);
  } catch {
    res.status(500).json({ message: "Could not load matches." });
  }
}

export async function getTransactions(_req: Request, res: Response) {
  try {
    const txs = await Transaction.find().sort({ createdAt: -1 }).limit(60);
    res.json(txs);
  } catch {
    res.status(500).json({ message: "Could not load transactions." });
  }
}
