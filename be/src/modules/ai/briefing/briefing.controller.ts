import type { Request, Response } from "express";
import { consumeFromWindow } from "../../../lib/slidingWindow.js";
import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { redisClient } from "../../../utils/redis.util.js";
import { canAccessEvent } from "../../events/event.access.js";
import { aiGateway, aiProvider } from "../ai.service.js";
import { prismaCopilotData } from "../copilot/copilot.data.js";
import { buildBriefing } from "./briefing.service.js";

/** Refreshing asks the model again, so it is limited per person. */
const REFRESHES_PER_USER_PER_MINUTE = 6;

/** `GET /admin/events/:eventId/briefing` (`?refresh=1` skips the five-minute cache). */
export const getEventBriefing = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);
    const { eventId } = req.params;
    if (!eventId || Array.isArray(eventId)) throw new AppError("Event ID is required", 400);

    if (req.query.refresh === "1") {
        const decision = await consumeFromWindow(`briefing:user:${userId}`, 60_000, REFRESHES_PER_USER_PER_MINUTE);
        if (!decision.allowed) throw new AppError("You are refreshing too quickly. Wait a moment.", 429);
        // The cache key depends on what the user may see; clearing every variant keeps refresh simple.
        if (redisClient.isOpen) {
            const keys = await redisClient.keys(`ai:cache:briefing:${eventId}:*`);
            if (keys.length > 0) await redisClient.del(keys);
        }
    }

    const data = prismaCopilotData(eventId);
    const briefing = await buildBriefing({
        gateway: aiGateway,
        provider: aiProvider,
        eventId,
        runtime: { data, allowed: (capability) => canAccessEvent(userId, eventId, capability), now: () => new Date() },
    });
    res.status(200).json({ status: "success", data: { briefing } });
});
