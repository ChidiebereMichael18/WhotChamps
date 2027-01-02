import { Schema, model } from "mongoose";

export type TxType =
  | "signup_bonus"
  | "daily_bonus"
  | "stake_lock"
  | "stake_refund"
  | "win_payout"
  | "admin_adjust";

const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "Player", required: true, index: true },
  userName: { type: String, required: true },
  type: {
    type: String,
    enum: ["signup_bonus", "daily_bonus", "stake_lock", "stake_refund", "win_payout", "admin_adjust"],
    required: true,
  },
  amount: { type: Number, required: true },
  balanceAfter: { type: Number, required: true },
  roomCode: { type: String, default: "" },
  note: { type: String, default: "" },
}, { timestamps: true });

schema.index({ createdAt: -1 });

export const Transaction = model("Transaction", schema);
