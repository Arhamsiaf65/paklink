import { Router } from "express";
import { getPublicKey, subscribe, unsubscribe } from "./push.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const router = Router();

router.get("/public-key", getPublicKey);
router.post("/subscribe", requireAuth, subscribe);
router.post("/unsubscribe", requireAuth, unsubscribe);

export default router;
