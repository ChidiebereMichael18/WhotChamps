import { Request, Response } from "express";
import { Player } from "../models/Player";
import { hashPassword, signToken, verifyPassword, verifyToken } from "../utils/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanName(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().slice(0, 14) : "";
}

function cleanEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function cleanAvatar(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().replace(/[^a-z0-9_-]/gi, "").slice(0, 24) : "";
}

function publicUser(doc: { name: string; email?: string | null; avatar?: string | null; points?: number; wins?: number }) {
  return {
    name: doc.name,
    email: doc.email ?? "",
    avatar: doc.avatar ?? "",
    points: doc.points ?? 0,
    wins: doc.wins ?? 0,
  };
}

export async function register(req: Request, res: Response) {
  try {
    const name = cleanName(req.body?.name);
    const email = cleanEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const avatar = cleanAvatar(req.body?.avatar);

    if (name.length < 2) {
      return res.status(400).json({ message: "Name must be at least 2 characters." });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const existing = await Player.findOne({ $or: [{ email }, { name }] });
    if (existing) {
      if (existing.email === email) {
        return res.status(409).json({ message: "An account with this email already exists." });
      }
      return res.status(409).json({ message: "That name is already taken. Try another!" });
    }

    const player = await Player.create({
      name,
      email,
      passwordHash: hashPassword(password),
      avatar,
      points: 0,
      wins: 0,
    });

    const token = signToken(player._id.toString());
    res.status(201).json({ token, user: publicUser(player) });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ message: "Could not create account." });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const email = cleanEmail(req.body?.email);
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!EMAIL_RE.test(email) || !password) {
      return res.status(400).json({ message: "Enter your email and password." });
    }

    const player = await Player.findOne({ email });
    if (!player || !verifyPassword(password, player.passwordHash)) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = signToken(player._id.toString());
    res.json({ token, user: publicUser(player) });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Could not sign in." });
  }
}

export async function me(req: Request, res: Response) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const payload = verifyToken(token);
    if (!payload) return res.status(401).json({ message: "Not signed in." });

    const player = await Player.findById(payload.sub);
    if (!player || !player.email) return res.status(401).json({ message: "Account not found." });

    res.json({ user: publicUser(player) });
  } catch {
    res.status(401).json({ message: "Invalid session." });
  }
}
