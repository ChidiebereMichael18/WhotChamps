import { Schema, model } from "mongoose";

const schema = new Schema({
  name: { type: String, required: true, unique: true, trim: true },
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  passwordHash: { type: String, default: "" },
  avatar: { type: String, default: "" },
  points: { type: Number, default: 0 },
  wins: { type: Number, default: 0 },
});

schema.index({ points: -1, wins: -1 });

export const Player = model("Player", schema);
