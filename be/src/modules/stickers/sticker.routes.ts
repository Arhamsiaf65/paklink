import { Router } from "express";
import stickerController from "./sticker.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const stickerRouter = Router();

stickerRouter.use(requireAuth);

stickerRouter.get("/", stickerController.getStickers);
stickerRouter.post("/:id/activate", stickerController.activateSticker);
stickerRouter.post("/:id/attach", stickerController.attachSticker);
stickerRouter.post("/:id/detach", stickerController.detachSticker);
stickerRouter.post("/:id/report", stickerController.reportSticker);

export default stickerRouter;
