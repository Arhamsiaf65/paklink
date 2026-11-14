import { Router } from "express";
import contactController from "./contact.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";
const router = Router();

router.use(requireAuth);

router.get("/", contactController.getContacts);
router.post("/", contactController.addContact);
router.delete("/:id", contactController.deleteContact);
router.post("/send-sms", contactController.sendSms);

export default router;
