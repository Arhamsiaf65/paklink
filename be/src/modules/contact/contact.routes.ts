import { Router } from "express";
import contactController from "./contact.controller.js";
import repliesController from "./contact.replies.controller.js";
import multer from "multer";
import { scanChatLimiter } from "../../middleware/scannerRateLimit.middleware.js";

const router = Router();
const upload = multer({ 
    storage: multer.memoryStorage(), 
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

router.post("/initiate", scanChatLimiter, contactController.initiateContact);
router.get("/session/:token", contactController.getSession);
router.post("/session/:token/image", upload.single("image"), contactController.uploadImage);
router.post("/session/:token/block", contactController.blockScanner);
// Owner only: quick reply suggestions and translation of the stranger's last message.
router.post("/session/:token/assist", repliesController.assist);

export default router;
