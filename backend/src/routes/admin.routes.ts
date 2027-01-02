import { Router } from "express";
import {
  adminAdjustCoins,
  getMatches,
  getOverview,
  getTransactions,
  getUsers,
  requireAdmin,
} from "../controllers/admin.controller";

const router = Router();
router.use(requireAdmin);
router.get("/overview", getOverview);
router.get("/users", getUsers);
router.post("/users/:id/coins", adminAdjustCoins);
router.get("/matches", getMatches);
router.get("/transactions", getTransactions);
export default router;
