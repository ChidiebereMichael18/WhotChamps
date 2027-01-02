import "dotenv/config";
import cors from "cors";
import express from "express";
import { createServer } from "http";
import mongoose from "mongoose";
import { Server } from "socket.io";
import { connectDB } from "./config/db";
import adminRoutes from "./routes/admin.routes";
import authRoutes from "./routes/auth.routes";
import leaderboardRoutes from "./routes/leaderboard.routes";
import { registerGame } from "./sockets/game.socket";

const origins = (process.env.CLIENT_URL || "http://localhost:3000")
  .split(",")
  .map((s) => s.trim().replace(/\/+$/, ""))
  .filter(Boolean);
const origin = origins.length === 1 ? origins[0] : origins;

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
app.use(cors({ origin }));
app.use(express.json({ limit: "16kb" }));
app.get("/api/health", (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    ok: dbReady,
    db: dbReady ? "connected" : "disconnected",
  });
});
app.use("/api/auth", authRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/ops-vault", adminRoutes);

const server = createServer(app);
const io = new Server(server, { cors: { origin } });
registerGame(io);

const port = Number(process.env.PORT) || 4000;

function shutdown(signal: string) {
  console.log(`${signal} received, shutting down...`);
  io.close(() => {
    server.close(async () => {
      await mongoose.disconnect().catch(() => {});
      process.exit(0);
    });
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

connectDB()
  .then(() => server.listen(port, () => console.log(`API on http://localhost:${port}`)))
  .catch((err) => { console.error(err); process.exit(1); });
