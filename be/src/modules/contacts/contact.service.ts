import contactRepository from "./contact.repository.js";
import stickerRepository from "../stickers/sticker.repository.js";
import { AppError } from "../../utils/AppError.js";
import { smsWorker } from "../sms/sms.service.js";

const PLAN_LIMITS = {
    SIMPLE: 3,
    PRO: 5,
    PREMIUM: Infinity,
};

const getUserContacts = async (userId: string) => {
    const contacts = await contactRepository.getContactsByUserId(userId);
    
    // Also determine the user's current limit based on their highest sticker
    const stickers = await stickerRepository.getStickersByUserId(userId);
    
    let maxLimit = PLAN_LIMITS.SIMPLE; // Default to simple plan limit
    let currentPlan = "SIMPLE";
    
    for (const sticker of stickers) {
        if (sticker.plan === "PREMIUM") {
            maxLimit = PLAN_LIMITS.PREMIUM;
            currentPlan = "PREMIUM";
            break; // Highest possible
        } else if (sticker.plan === "PRO" && maxLimit < PLAN_LIMITS.PRO) {
            maxLimit = PLAN_LIMITS.PRO;
            currentPlan = "PRO";
        }
    }

    return {
        contacts,
        limit: maxLimit,
        currentPlan,
        total: contacts.length,
    };
};

const addContact = async (userId: string, name: string, phoneNumber: string, relationship?: string | null) => {
    // 1. Check current limits
    const { total, limit } = await getUserContacts(userId);
    
    if (total >= limit) {
        throw new AppError(`You have reached the maximum number of emergency contacts (${limit}) for your current plan.`, 403);
    }

    // 2. Add contact
    return contactRepository.createContact({
        userId,
        name,
        phoneNumber,
        relationship: relationship || null,
        isEmergency: true as boolean, // Ensure it matches boolean precisely
    });
};

const removeContact = async (userId: string, contactId: string) => {
    const result = await contactRepository.deleteContact(contactId, userId);
    if (result.count === 0) {
        throw new AppError("Contact not found or unauthorized", 404);
    }
    return { success: true };
};

const triggerSms = async (userId: string, contactIds: string[], message: string) => {
    const { contacts, limit, currentPlan } = await getUserContacts(userId);
    
    // Validate number of contacts against plan limit
    if (contactIds.length > limit) {
        throw new AppError(`Your current plan (${currentPlan}) only allows sending to up to ${limit} contacts at a time.`, 403);
    }

    // Filter contacts that match the provided IDs
    const selectedContacts = contacts.filter(c => contactIds.includes(c.id));
    
    if (selectedContacts.length !== contactIds.length) {
        throw new AppError("One or more contacts not found or unauthorized.", 404);
    }

    const jobs = selectedContacts.map(c => ({
        phoneNumber: c.phoneNumber,
        message,
    }));

    smsWorker.enqueueBatch(jobs);
    
    return { success: true, enqueuedCount: jobs.length };
};

export default {
    getUserContacts,
    addContact,
    removeContact,
    triggerSms,
};
