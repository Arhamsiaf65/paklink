import { Router } from "express";
import assetController from "./asset.controller.js";
import { requireAuth } from "../../middleware/auth.middleware.js";

const assetRouter = Router();

assetRouter.use(requireAuth);

assetRouter.post("/vehicle", assetController.createVehicleAsset);
assetRouter.post("/general", assetController.createGeneralAsset);
assetRouter.get("/", assetController.getAssets);
assetRouter.patch("/settings/all", assetController.updateAllSettings);
assetRouter.patch("/:id/settings", assetController.updateSettings);
assetRouter.delete("/:id", assetController.deleteAsset);

export default assetRouter;
