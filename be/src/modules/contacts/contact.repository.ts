import { prisma } from "../../lib/prisma.js";

interface CreateContactInput {
    userId: string;
    name: string;
    phoneNumber: string;
    relationship?: string | null;
    isEmergency?: boolean;
}

const getContactsByUserId = async (userId: string) => {
    return prisma.contact.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
    });
};

const createContact = async (data: CreateContactInput) => {
    return prisma.contact.create({
        data: {
            userId: data.userId,
            name: data.name,
            phoneNumber: data.phoneNumber,
            relationship: data.relationship || null,
            isEmergency: data.isEmergency ?? true,
        },
    });
};

const deleteContact = async (id: string, userId: string) => {
    return prisma.contact.deleteMany({
        where: {
            id,
            userId, // Ensure the user actually owns the contact
        },
    });
};

export default {
    getContactsByUserId,
    createContact,
    deleteContact,
};
