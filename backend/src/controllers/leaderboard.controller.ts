import { Request, Response } from "express";
import { Player } from "../models/Player";

export async function getLeaderboard(_req: Request, res: Response) {
  try {
    const adminEmails = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const filter: Record<string, unknown> = {
      email: adminEmails.length
        ? { $type: "string", $ne: "", $nin: adminEmails }
        : { $type: "string", $ne: "" },
      role: { $ne: "admin" },
      points: { $gt: 0 },
    };

    const players = await Player.find(filter)
      .sort({ points: -1, wins: -1, name: 1 })
      .limit(10)
      .select("-_id name avatar points wins");
    res.json(players);
  } catch {
    res.status(500).json({ message: "Could not load leaderboard" });
  }
}

export async function recordWinById(userId: string, points: number, avatar?: string) {
  if (!userId || !Number.isFinite(points) || points <= 0) return;
  const cleanAvatar = typeof avatar === "string" ? avatar.trim().replace(/[^a-z0-9_-]/gi, "").slice(0, 24) : "";
  const update: { $inc: { points: number; wins: number }; $set?: { avatar: string } } = {
    $inc: { points, wins: 1 },
  };
  if (cleanAvatar) update.$set = { avatar: cleanAvatar };
  await Player.updateOne({ _id: userId, email: { $type: "string", $ne: "" } }, update);
}
