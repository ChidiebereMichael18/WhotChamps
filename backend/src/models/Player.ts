import { Schema, model } from "mongoose";

const schema = new Schema({
  name: { type: String, required: true, unique: true, trim: true },
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  passwordHash: { type: String, default: "" },
  avatar: { type: String, default: "" },
  role: { type: String, enum: ["user", "admin"], default: "user" },
  coins: { type: Number, default: 5000, min: 0 },
  lastDailyClaimAt: { type: Date, default: null },
  points: { type: Number, default: 0 },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  gamesPlayed: { type: Number, default: 0 },
}, { timestamps: true });

schema.index({ points: -1, wins: -1 });

export const Player = model("Player", schema);
