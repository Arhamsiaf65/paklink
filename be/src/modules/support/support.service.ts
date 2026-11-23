import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";

/** A user cannot bury support under requests: past this many unanswered ones they must wait for an answer. */
const MAX_OPEN_QUERIES_PER_USER = 5;

export interface NewSupportQuery {
    subject: string;
    message: string;
    /** Optional: an address to reply to, besides the phone number on the account. */
    email: string;
}

const createQuery = async (userId: string, input: NewSupportQuery) => {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { displayName: true, phoneNumber: true } });
    if (!user) throw new AppError("Unauthorized", 401);

    const open = await prisma.supportQuery.count({ where: { userId, status: "OPEN" } });
    if (open >= MAX_OPEN_QUERIES_PER_USER) {
        throw new AppError("You already have several open requests. We will answer them first, then you can send another.", 429);
    }

    return prisma.supportQuery.create({
        data: {
            userId,
            name: user.displayName,
            phoneNumber: user.phoneNumber,
            email: input.email,
            subject: input.subject,
            message: input.message,
        },
    });
};

/** The user's own requests, newest first, with support's reply once there is one. */
const listOwnQueries = (userId: string) =>
    prisma.supportQuery.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: { id: true, subject: true, message: true, status: true, reply: true, repliedAt: true, createdAt: true },
    });

export default { createQuery, listOwnQueries };
