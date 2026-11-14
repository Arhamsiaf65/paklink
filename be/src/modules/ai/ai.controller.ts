import type { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { aiGateway, probeAi } from "./ai.service.js";

/**
 * Whether the AI features are live or running offline, and why. `?probe=1` also asks the model
 * one trivial question, which counts against the call budget, so use it deliberately.
 */
export const getAiHealth = catchAsync(async (req: Request, res: Response) => {
    const probe = req.query.probe === "1" ? await probeAi() : undefined;
    res.status(200).json({ ...aiGateway.status(), ...(probe ? { probe } : {}) });
});
