import { prisma } from '../../lib/prisma.js';
import { plateKeyOf } from './plate.util.js';

export interface PlateOwner {
    userId: string;
    phoneNumber: string;
}

/** The PakLink user who registered this plate (their number was verified when they signed up), if any. */
export const findPakLinkOwner = async (plateKey: string): Promise<PlateOwner | null> => {
    const digits = plateKey.replace(/\D/g, '');
    if (!digits) return null;
    const candidates = await prisma.vehicle.findMany({
        where: { registrationNumber: { contains: digits } },
        include: { asset: { include: { user: { select: { id: true, phoneNumber: true } } } } },
        take: 25,
    });
    const match = candidates.find((vehicle) => plateKeyOf(vehicle.registrationNumber) === plateKey);
    const user = match?.asset.user;
    return user ? { userId: user.id, phoneNumber: user.phoneNumber } : null;
};
