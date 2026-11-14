import { Router } from "express";
import scanController from "./scan.controller.js";
import { readPlateFrame, receiveFrame } from "./read-plate.controller.js";
import { scanAlertLimiter, scanLookupLimiter, scanReadPlateLimiter } from "../../middleware/scannerRateLimit.middleware.js";

const scanRouter = Router();

// These routes are intentionally public to allow anyone to scan a QR code and alert the owner
// Reads plates from a camera frame (readings only, never who owns the car); registered before the /:identifier routes.
scanRouter.post("/read-plate", scanReadPlateLimiter, receiveFrame, readPlateFrame);
scanRouter.get("/:identifier", scanLookupLimiter, scanController.getAssetPublicDetails);
scanRouter.post("/:identifier/alert", scanAlertLimiter, scanController.triggerAlert);

export default scanRouter;
