import { Router } from "express";
import { dailyBonus, login, me, myTransactions, register } from "../controllers/auth.controller";
import { createRateLimiter } from "../middleware/rateLimit";

const authLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 20,
  message: "Too many attempts. Please wait a bit and try again.",
});

const router = Router();
router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.get("/me", me);
router.post("/daily", dailyBonus);
router.get("/transactions", myTransactions);
export default router;
