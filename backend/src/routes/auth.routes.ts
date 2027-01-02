import { Router } from "express";
import { login, me, register } from "../controllers/auth.controller";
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
export default router;
