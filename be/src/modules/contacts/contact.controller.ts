import type { Request, Response } from "express";
import { z } from "zod";
import contactService from "./contact.service.js";
import { AppError } from "../../utils/AppError.js";
import { pakistaniMobileSchema } from "../../utils/phone.js";

const addContactSchema = z.object({
    name: z.string().min(1, "Name is required"),
    // Emergency alerts are texted to this number, so it is stored in the gateway's international form.
    phoneNumber: pakistaniMobileSchema,
    relationship: z.string().optional(),
});

const sendSmsSchema = z.object({
    contactIds: z.array(z.string()).min(1, "At least one contact must be selected"),
    message: z.string().min(1, "Message is required"),
});

const getContacts = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    try {
        const result = await contactService.getUserContacts(userId);
        res.status(200).json(result);
    } catch (error: any) {
        throw new AppError("Failed to fetch contacts", 500);
    }
};

const addContact = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const parsed = addContactSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid input", 400);
    }

    try {
        const { name, phoneNumber, relationship } = parsed.data;
        const contact = await contactService.addContact(userId, name, phoneNumber, relationship);
        res.status(201).json({ message: "Contact added successfully", contact });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to add contact", error.statusCode || 400);
    }
};

const deleteContact = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const { id } = req.params;

    try {
        await contactService.removeContact(userId, id as string);
        res.status(200).json({ message: "Contact removed successfully" });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to remove contact", error.statusCode || 400);
    }
};

const sendSms = async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Unauthorized", 401);

    const parsed = sendSmsSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new AppError("Invalid input", 400);
    }

    try {
        const { contactIds, message } = parsed.data;
        const result = await contactService.triggerSms(userId, contactIds, message);
        res.status(200).json({ message: `Queued SMS to ${result.enqueuedCount} contacts` });
    } catch (error: any) {
        throw new AppError(error.message || "Failed to trigger SMS", error.statusCode || 400);
    }
};

export default {
    getContacts,
    addContact,
    deleteContact,
    sendSms,
};
