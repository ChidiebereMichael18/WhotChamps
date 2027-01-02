import { Schema, model } from "mongoose";

const schema = new Schema({
  roomCode: { type: String, required: true },
  mode: { type: String, enum: ["ai", "multiplayer", "random", "stake"], required: true },
  stake: { type: Number, default: 0 },
  pot: { type: Number, default: 0 },
  players: [
    {
      name: { type: String, required: true },
      bot: { type: Boolean, default: false },
      userId: { type: String, default: "" },
    },
  ],
  winnerName: { type: String, required: true },
  winnerIsBot: { type: Boolean, default: false },
}, { timestamps: true });

schema.index({ createdAt: -1 });

export const Match = model("Match", schema);
