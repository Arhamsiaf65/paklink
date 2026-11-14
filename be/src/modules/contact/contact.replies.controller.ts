import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { consumeFromWindow } from "../../lib/slidingWindow.js";
import { AppError } from "../../utils/AppError.js";
import { aiGateway, aiProvider } from "../ai/ai.service.js";
import { suggestReplies, translateLastMessage, type ChatLine } from "../ai/replies/replies.service.js";

/** Each tap may cost a model call, so a chat gets only a few a minute. */
const REPLY_REQUESTS_PER_CHAT_PER_MINUTE = 6;
const HISTORY_LINES = 10;

const bodySchema = z.object({ task: z.enum(["suggest", "translate"]) });

/**
 * Owner only (the owner token in the URL is the credential, as for blocking): offers three quick replies in the
 * stranger's language, or translates their last message. Only text lines go to the model, redacted, and nothing is stored.
 */
const assist = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { task } = bodySchema.parse(req.body);
        const ownerToken = req.params.token as string;

        const interaction = await prisma.qRInteraction.findUnique({ where: { ownerToken } });
        if (!interaction) throw new AppError("Session not found", 404);
        if (interaction.status !== "ACTIVE") throw new AppError("This chat has ended.", 409);

        const decision = await consumeFromWindow(`replies:chat:${interaction.id}`, 60_000, REPLY_REQUESTS_PER_CHAT_PER_MINUTE);
        if (!decision.allowed) throw new AppError("Please wait a moment before asking again.", 429);

        const recent = await prisma.message.findMany({
            where: { interactionId: interaction.id, messageType: "TEXT" },
            orderBy: { createdAt: "desc" },
            take: HISTORY_LINES,
            select: { id: true, content: true, senderRole: true },
        });
        const chronological = recent.reverse();
        const lines: ChatLine[] = chronological.flatMap((message) =>
            message.content ? [{ from: message.senderRole === "OWNER" ? ("owner" as const) : ("stranger" as const), text: message.content }] : [],
        );
        if (lines.length === 0) throw new AppError("There is nothing to reply to yet.", 409);

        const deps = { gateway: aiGateway, provider: aiProvider, lines, cacheScope: `${interaction.id}:${chronological.at(-1)?.id ?? "none"}` };
        res.status(200).json(task === "suggest" ? await suggestReplies(deps) : await translateLastMessage(deps));
    } catch (error) {
        next(error);
    }
};

export default { assist };
