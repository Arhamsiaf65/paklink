import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { getAiHealth } from "./ai.controller.js";

const router = Router();

router.get("/health", requireAuth, getAiHealth);

export default router;
