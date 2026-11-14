import { Router } from "express";
import notificationController from "./notification.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth);

router.get("/", notificationController.list);
router.post("/read-all", notificationController.markAllRead);
router.post("/:id/read", notificationController.markRead);
router.delete("/", notificationController.clearAll);
router.delete("/:id", notificationController.clear);

export default router;
