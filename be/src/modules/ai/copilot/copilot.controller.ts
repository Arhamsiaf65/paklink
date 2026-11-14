import type { Request, Response } from "express";
import { z } from "zod";
import { consumeFromWindow } from "../../../lib/slidingWindow.js";
import { AppError } from "../../../utils/AppError.js";
import { catchAsync } from "../../../utils/catchAsync.js";
import { canAccessEvent } from "../../events/event.access.js";
import { aiGateway, aiProvider } from "../ai.service.js";
import { prismaCopilotData } from "./copilot.data.js";
import { runCopilot } from "./copilot.service.js";
import type { CopilotEvent } from "./copilot.types.js";

const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 1_000;
/** A person asks a question every few seconds at most; this stops a script from draining the model quota. */
const QUESTIONS_PER_USER_PER_MINUTE = 12;

const bodySchema = z.object({
    messages: z
        .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(MAX_MESSAGE_CHARS) }))
        .min(1)
        .max(MAX_MESSAGES)
        .refine((messages) => messages[messages.length - 1]?.role === "user", { message: "The last message must be the question." }),
});

/**
 * Streams the Copilot's answer as server-sent events (one JSON object per `data:` line). The caller was
 * already checked to have access to the event; each tool checks the specific permission it needs again.
 */
export const streamCopilot = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);
    const { eventId } = req.params;
    if (!eventId || Array.isArray(eventId)) throw new AppError("Event ID is required", 400);

    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(parsed.error.issues[0]?.message ?? "Invalid question", 400);

    const decision = await consumeFromWindow(`copilot:user:${userId}`, 60_000, QUESTIONS_PER_USER_PER_MINUTE);
    if (!decision.allowed) {
        res.setHeader("Retry-After", String(Math.ceil(decision.retryAfterMs / 1000)));
        throw new AppError("You are asking too quickly. Wait a moment and try again.", 429);
    }

    res.status(200).set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.flushHeaders();

    const gone = new AbortController();
    res.on("close", () => gone.abort());
    const emit = (event: CopilotEvent) => {
        if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    const data = prismaCopilotData(eventId);
    try {
        await runCopilot(
            {
                gateway: aiGateway,
                provider: aiProvider,
                data,
                runtime: { data, allowed: (capability) => canAccessEvent(userId, eventId, capability), now: () => new Date() },
                now: () => new Date(),
            },
            parsed.data.messages,
            emit,
            gone.signal,
        );
    } catch (error) {
        console.error("[copilot] failed", error);
        emit({ type: "error", message: "The Copilot ran into a problem. Please try again." });
    } finally {
        res.end();
    }
});
