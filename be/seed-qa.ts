/**
 * QA test world: two accounts on real phones (so SMS flows can be checked end to end), a set of
 * dummy accounts on fake numbers, and the stickers, vehicles, contacts, events, orders and support
 * query the QA flow guide refers to. Safe to run repeatedly: existing records are reused, never
 * duplicated, and passwords are reset to QA_SEED_PASSWORD on every run.
 *
 *   npx tsx --env-file=.env seed-qa.ts                  (or: npm run seed:qa)
 *   npx tsx --env-file=.env seed-qa.ts --reset-orders   (first deletes all QA orders and stickers the seed does not define)
 *
 * Required environment:
 *   QA_SEED_PASSWORD     password for every QA account
 *   QA_ORGANIZER_PHONE   real phone of the "PakLink Admin" organiser account
 *   QA_DRIVER_PHONE      real phone of the "QA Driver" account
 */
import { prisma } from './src/lib/prisma.js';
import { hashPassword } from './src/utils/password.util.js';
import { normalizePakistaniMobile } from './src/utils/phone.js';
import { passwordProblems } from './src/utils/password-policy.js';
import { EVENT_FEES, STICKER_PRICES } from './src/config/pricing.js';
import { buildSlots, countSlots, type ParkingAreaInput } from './src/modules/events/parking.layout.js';
import { plateKeyOf } from './src/modules/events/plate.util.js';
import { createHash, randomBytes } from 'node:crypto';
import type { AssetType, OrderFulfilment, OrderStatus, StaffRole, StickerDesign, StickerPlan, StickerStatus } from './src/generated/prisma/client.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed QA accounts into a production environment.');
}

const requireEnv = (name: string): string => {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} must be set to seed the QA accounts (see the header of seed-qa.ts).`);
    return value;
};

const requirePhoneEnv = (name: string): string => {
    const phone = normalizePakistaniMobile(requireEnv(name));
    if (!phone) throw new Error(`${name} is not a Pakistani mobile number.`);
    return phone;
};

/**
 * Dummy accounts use the 0399 block, which is not in use by any Pakistani mobile operator we know
 * of, so an SMS triggered by mistake should go nowhere rather than reach a stranger. The QA guide
 * still tells testers to run SMS flows only against the two real-phone accounts.
 */
const dummyPhone = (index: number) => `+92399000${String(index).padStart(4, '0')}`;

interface QaAccount {
    displayName: string;
    userName: string;
    phoneNumber: string;
}

interface QaVehicle {
    name: string;
    plate: string;
    make: string;
    model: string;
    color: string;
    allowMessages?: boolean;
    allowCalls?: boolean;
}

const ORGANISATION_NAME = 'PakLink QA Events';
const LIVE_EVENT_TOKEN = 'qa-live-expo';
const LIVE_EVENT_AREAS: ParkingAreaInput[] = [
    { name: 'Main lot', rowSlotCounts: [8, 8, 8, 8, 8, 6], posX: 0, posY: 0 },
    { name: 'VIP', rowSlotCounts: [4], posX: 420, posY: 0 },
];
const CASH_EVENT_AREAS: ParkingAreaInput[] = [{ name: 'Lot', rowSlotCounts: [10, 10, 10], posX: 0, posY: 0 }];
const MANUAL_PAYMENT_EVENT_TOKEN = 'qa-cash-seminar';

async function upsertAccount(account: QaAccount, passwordHash: string) {
    const byPhone = await prisma.user.findUnique({ where: { phoneNumber: account.phoneNumber } });
    if (byPhone) {
        return prisma.user.update({ where: { id: byPhone.id }, data: { passwordHash, displayName: account.displayName } });
    }
    const userNameTaken = await prisma.user.findUnique({ where: { userName: account.userName }, select: { id: true } });
    if (userNameTaken) {
        throw new Error(`Username "${account.userName}" already belongs to another phone; free it or change the QA username.`);
    }
    return prisma.user.create({ data: { ...account, passwordHash } });
}

async function ensureVehicle(userId: string, vehicle: QaVehicle) {
    const existing = await prisma.vehicle.findUnique({ where: { registrationNumber: vehicle.plate }, include: { asset: true } });
    if (existing && existing.asset.userId !== userId) {
        throw new Error(`Plate ${vehicle.plate} already belongs to another account; remove it or change the QA plate.`);
    }

    const asset =
        existing?.asset ??
        (await prisma.asset.create({
            data: {
                userId,
                type: 'VEHICLE' satisfies AssetType,
                name: vehicle.name,
                vehicle: { create: { registrationNumber: vehicle.plate, make: vehicle.make, model: vehicle.model, color: vehicle.color } },
            },
        }));

    await prisma.asset.update({
        where: { id: asset.id },
        data: { allowMessages: vehicle.allowMessages ?? true, allowCalls: vehicle.allowCalls ?? true, allowEmergencyAlerts: true },
    });

    return asset;
}

/** One sticker an order issued, and where it is now. `assetId` set means it is active on that vehicle. */
interface QaSticker {
    code: string;
    assetId?: string;
}

/** A sticker order as the real checkout and admin fulfilment would leave it (be/src/modules/orders). */
interface QaStickerOrder {
    userId: string;
    plan: StickerPlan;
    design: StickerDesign;
    paymentMethod: 'COD' | 'STRIPE';
    status: OrderStatus;
    fulfilment: OrderFulfilment;
    /** How many days ago it was placed; the fulfilment dates follow from it. */
    placedDaysAgo: number;
    courier?: { name: string; trackingNumber: string };
    stickers: QaSticker[];
}

const DELIVERY_ADDRESS = 'House 12, Street 4, G-11/2, Islamabad';

/** Fulfilment timestamps a real order at this stage would carry, a day apart from when it was placed. */
const fulfilmentDates = (order: QaStickerOrder) => {
    const placedAt = Date.now() - order.placedDaysAgo * DAY_MS;
    const stage = ['NEW', 'PRINTED', 'DISPATCHED', 'DELIVERED'].indexOf(order.fulfilment);
    const dayAfterPlacing = (days: number) => new Date(Math.min(placedAt + days * DAY_MS, Date.now()));
    return {
        createdAt: new Date(placedAt),
        printedAt: stage >= 1 ? dayAfterPlacing(1) : null,
        dispatchedAt: stage >= 2 ? dayAfterPlacing(1.5) : null,
        deliveredAt: stage >= 3 ? dayAfterPlacing(3) : null,
    };
};

/**
 * Creates (or puts back) a sticker order together with the stickers it issued, so every QA sticker belongs to an
 * order exactly as the checkout makes them: printable by the admin, trackable by the customer. The order is found
 * again through its first sticker's code, which keeps re-runs from duplicating it.
 */
async function ensureStickerOrder(order: QaStickerOrder) {
    const [firstSticker] = order.stickers;
    if (!firstSticker) throw new Error('A QA sticker order needs at least one sticker.');

    const anchor = await prisma.sticker.findUnique({ where: { code: firstSticker.code }, select: { orderId: true, userId: true } });
    if (anchor && anchor.userId !== order.userId) throw new Error(`Sticker ${firstSticker.code} already belongs to another account.`);

    const data = {
        userId: order.userId,
        plan: order.plan,
        quantity: order.stickers.length,
        totalAmount: STICKER_PRICES[order.plan] * order.stickers.length,
        status: order.status,
        paymentMethod: order.paymentMethod,
        design: order.design,
        fulfilment: order.fulfilment,
        deliveryAddress: DELIVERY_ADDRESS,
        courier: order.courier?.name ?? null,
        trackingNumber: order.courier?.trackingNumber ?? null,
        ...fulfilmentDates(order),
    };
    const saved = anchor?.orderId
        ? await prisma.order.update({ where: { id: anchor.orderId }, data })
        : await prisma.order.create({ data });

    for (const sticker of order.stickers) {
        const active = sticker.assetId !== undefined;
        const status: StickerStatus = active ? 'ACTIVE' : 'AVAILABLE';
        const stickerData = {
            userId: order.userId,
            orderId: saved.id,
            plan: order.plan,
            status,
            assetId: sticker.assetId ?? null,
            purchasedAt: data.createdAt,
            activatedAt: active ? data.deliveredAt ?? new Date() : null,
        };
        await prisma.sticker.upsert({ where: { code: sticker.code }, update: stickerData, create: { code: sticker.code, ...stickerData } });
    }
    return saved;
}

/**
 * `--reset-orders`: deletes every sticker order of the QA accounts and every sticker the seed does not define, then
 * the seed builds them again. For when the order or sticker rules change and old QA data no longer fits them.
 * Scans of a deleted sticker stay in the owner's history, just no longer linked to a sticker.
 */
async function resetQaStickerData(userIds: string[], keepCodes: string[]) {
    const stale = await prisma.sticker.findMany({ where: { userId: { in: userIds }, code: { notIn: keepCodes } }, select: { id: true, code: true } });
    const staleIds = stale.map((sticker) => sticker.id);
    await prisma.$transaction([
        prisma.qRInteraction.updateMany({ where: { stickerId: { in: staleIds } }, data: { stickerId: null } }),
        prisma.sticker.deleteMany({ where: { id: { in: staleIds } } }),
        prisma.sticker.updateMany({ where: { userId: { in: userIds } }, data: { orderId: null } }),
        prisma.order.deleteMany({ where: { userId: { in: userIds } } }),
    ]);
    console.log(`Reset sticker data: removed ${stale.length} stale sticker(s)${stale.length ? ` (${stale.map((sticker) => sticker.code).join(', ')})` : ''} and every QA order.`);
}

async function ensureContact(userId: string, name: string, phoneNumber: string, relationship: string) {
    const existing = await prisma.contact.findFirst({ where: { userId, phoneNumber } });
    if (existing) return existing;
    const contactUser = await prisma.user.findUnique({ where: { phoneNumber }, select: { id: true } });
    return prisma.contact.create({
        data: { userId, name, phoneNumber, relationship, isEmergency: true, contactUserId: contactUser?.id ?? null },
    });
}

async function ensureOrganisation(ownerId: string) {
    const organisation =
        (await prisma.organization.findFirst({ where: { name: ORGANISATION_NAME, members: { some: { userId: ownerId } } } })) ??
        (await prisma.organization.create({ data: { name: ORGANISATION_NAME, members: { create: { userId: ownerId, role: 'OWNER' } } } }));
    return organisation;
}

const eventPrice = (startsAt: Date, endsAt: Date, capacity: number) =>
    Math.round(EVENT_FEES.base + EVENT_FEES.perHour * ((endsAt.getTime() - startsAt.getTime()) / HOUR_MS) + EVENT_FEES.perVehicle * capacity);

async function ensureLiveEvent(organizationId: string) {
    const startsAt = new Date(Date.now() - HOUR_MS);
    const endsAt = new Date(Date.now() + 14 * DAY_MS);
    const capacity = countSlots(LIVE_EVENT_AREAS);
    const schedule = { startsAt, endsAt, status: 'ACTIVE' as const, paymentStatus: 'PAID' as const };
    const existing = await prisma.event.findUnique({ where: { publicToken: LIVE_EVENT_TOKEN } });
    if (existing) {
        // Keep the event live for another two weeks every time the seed runs.
        return prisma.event.update({ where: { id: existing.id }, data: schedule });
    }
    return prisma.event.create({
        data: {
            organizationId,
            publicToken: LIVE_EVENT_TOKEN,
            name: 'PakLink QA Expo',
            description: 'Live test event: gate check-in, incident reports and staff access.',
            capacity,
            price: eventPrice(startsAt, endsAt, capacity),
            paymentMethod: 'STRIPE',
            incidentTimeout: 120,
            ...schedule,
        },
    });
}

/** Creates the event's parking spaces once; re-running the seed leaves existing spaces (and who is parked) alone. */
async function ensureParking(eventId: string, areas: ParkingAreaInput[]) {
    if ((await prisma.parkingArea.count({ where: { eventId } })) > 0) return;
    const slots = buildSlots(areas);
    for (const [areaIndex, area] of areas.entries()) {
        await prisma.parkingArea.create({
            data: {
                eventId,
                name: area.name,
                rowSlotCounts: area.rowSlotCounts,
                posX: area.posX,
                posY: area.posY,
                sortOrder: areaIndex,
                slots: {
                    create: slots.filter((slot) => slot.areaIndex === areaIndex).map(({ row, column, label }) => ({ eventId, row, column, label })),
                },
            },
        });
    }
}

async function ensureManualPaymentEvent(organizationId: string) {
    const existing = await prisma.event.findUnique({ where: { publicToken: MANUAL_PAYMENT_EVENT_TOKEN } });
    const startsAt = new Date(Date.now() + 7 * DAY_MS);
    const endsAt = new Date(startsAt.getTime() + 6 * HOUR_MS);
    const awaitingApproval = { status: 'DRAFT' as const, paymentStatus: 'MANUAL_VERIFICATION' as const, startsAt, endsAt };
    if (existing) {
        // Put it back in the admin's approval queue so the approval test can be repeated.
        return prisma.event.update({ where: { id: existing.id }, data: awaitingApproval });
    }
    const capacity = countSlots(CASH_EVENT_AREAS);
    return prisma.event.create({
        data: {
            organizationId,
            publicToken: MANUAL_PAYMENT_EVENT_TOKEN,
            name: 'PakLink QA Cash Seminar',
            description: 'Paid by bank transfer: waits for a platform admin to approve the funds.',
            capacity,
            price: eventPrice(startsAt, endsAt, capacity),
            paymentMethod: 'COD',
            ...awaitingApproval,
        },
    });
}

/** A VIP the organiser pre-registered. Re-running the seed puts the VIP back outside, ready to be admitted again. */
async function ensureVipVehicle(eventId: string, vehicleCode: string, plateNumber: string, eventPhone: string | null, vehicleId: string | null) {
    const data = {
        plateNumber,
        plateKey: plateKeyOf(plateNumber),
        eventPhone,
        vehicleId,
        source: 'VIP_PRE_REGISTERED' as const,
        registrationStatus: 'REGISTERED' as const,
        entryStatus: 'EXPECTED' as const,
        entryTime: null,
        exitTime: null,
        slotId: null,
    };
    return prisma.eventVehicle.upsert({
        where: { eventId_vehicleCode: { eventId, vehicleCode } },
        update: data,
        create: { eventId, vehicleCode, ...data },
    });
}

/** Walk-in cars of the demo gate: plate, minutes since entering, minutes since leaving (null while still inside). */
const DEMO_TRAFFIC: { plate: string; enteredMinutesAgo: number; leftMinutesAgo: number | null }[] = [
    { plate: 'LEA 1001', enteredMinutesAgo: 170, leftMinutesAgo: 60 },
    { plate: 'LEB 1042', enteredMinutesAgo: 160, leftMinutesAgo: 45 },
    { plate: 'ICT 2203', enteredMinutesAgo: 150, leftMinutesAgo: null },
    { plate: 'RIN 3310', enteredMinutesAgo: 140, leftMinutesAgo: null },
    { plate: 'LED 4415', enteredMinutesAgo: 120, leftMinutesAgo: 30 },
    { plate: 'LEA 5527', enteredMinutesAgo: 105, leftMinutesAgo: null },
    { plate: 'LEC 6638', enteredMinutesAgo: 95, leftMinutesAgo: null },
    { plate: 'ICT 7741', enteredMinutesAgo: 80, leftMinutesAgo: null },
    { plate: 'LEA 8852', enteredMinutesAgo: 70, leftMinutesAgo: 20 },
    { plate: 'LEB 9963', enteredMinutesAgo: 55, leftMinutesAgo: null },
    { plate: 'RIN 1174', enteredMinutesAgo: 40, leftMinutesAgo: null },
    { plate: 'LED 4410', enteredMinutesAgo: 35, leftMinutesAgo: null },
    { plate: 'LED 2285', enteredMinutesAgo: 25, leftMinutesAgo: null },
    { plate: 'ICT 3396', enteredMinutesAgo: 12, leftMinutesAgo: null },
];

/**
 * Gives the live event a busy gate to look at (cars parked in order, some already gone, one escalated incident with a
 * Roman Urdu chat), so the Copilot, the briefing and the smart replies have something real to talk about. Made once:
 * re-running the seed leaves the traffic as it is, and nothing is created while real walk-ins exist.
 */
async function ensureDemoTraffic(eventId: string, ownerUserId: string) {
    if ((await prisma.eventVehicle.count({ where: { eventId, source: 'WALK_IN' } })) > 0) {
        // An earlier run may have left the demo chat without an owner; the owner must be someone who can sign in.
        await prisma.qRInteraction.updateMany({ where: { ownerUserId: null, eventIncident: { is: { eventId, status: 'ESCALATED' } } }, data: { ownerUserId } });
        return;
    }

    const freeSlots = await prisma.parkingSlot.findMany({
        where: { eventId },
        orderBy: [{ area: { sortOrder: 'asc' } }, { row: 'asc' }, { column: 'asc' }],
        select: { id: true },
    });
    const now = Date.now();
    const visits: { id: string; plate: string }[] = [];
    let nextSlot = 0;
    for (const [index, car] of DEMO_TRAFFIC.entries()) {
        const entryTime = new Date(now - car.enteredMinutesAgo * 60_000);
        const left = car.leftMinutesAgo !== null;
        const visit = await prisma.eventVehicle.create({
            data: {
                eventId,
                plateNumber: car.plate,
                plateKey: plateKeyOf(car.plate),
                // Demo drivers: made-up numbers on the dummy range, never a real person.
                eventPhone: `+92399100${String(index).padStart(4, '0')}`,
                source: 'WALK_IN',
                entryStatus: left ? 'EXITED' : 'ENTERED',
                entryTime,
                exitTime: left ? new Date(now - (car.leftMinutesAgo ?? 0) * 60_000) : null,
                slotId: left ? null : freeSlots[nextSlot++]?.id ?? null,
                contactVerifiedAt: entryTime,
            },
        });
        visits.push({ id: visit.id, plate: car.plate });
    }

    // One car blocks the exit: an escalated incident whose reporter writes in Roman Urdu.
    const blocker = visits.find((visit) => visit.plate === 'LEA 5527');
    if (!blocker) return;
    const scannerToken = randomBytes(32).toString('hex');
    const session = await prisma.anonymousSession.create({ data: { tokenHash: createHash('sha256').update(scannerToken).digest('hex') } });
    const interaction = await prisma.qRInteraction.create({
        data: { sessionId: session.id, ownerUserId, type: 'EVENT_INCIDENT', status: 'ACTIVE', scannerToken, ownerToken: randomBytes(32).toString('hex'), expiresAt: new Date(now + DAY_MS) },
    });
    await prisma.message.create({
        data: { interactionId: interaction.id, senderSessionId: session.id, senderRole: 'SCANNER', content: 'Assalam o alaikum, aap ki gari Gate 2 ke samne rasta band kar rahi hai, ambulance nahi guzar sakti. Jaldi hatayein please.' },
    });
    await prisma.eventIncident.create({
        data: {
            eventId,
            eventVehicleId: blocker.id,
            interactionId: interaction.id,
            category: 'BLOCKING_VEHICLE',
            severity: 'HIGH',
            status: 'ESCALATED',
            description: 'Gari Gate 2 ke samne rasta band kar rahi hai, ambulance nahi guzar sakti.',
            aiSummary: 'Blocking vehicle at Gate 2, urgent',
            escalatedAt: new Date(now - 4 * 60_000),
            escalationReason: 'TIMEOUT',
            createdAt: new Date(now - 7 * 60_000),
        },
    });
}

async function ensureStaff(eventId: string, userId: string, name: string, phoneNumber: string, role: StaffRole) {
    const existing = await prisma.eventStaff.findFirst({ where: { eventId, userId } });
    if (existing) return existing;
    return prisma.eventStaff.create({ data: { eventId, userId, name, phoneNumber, role } });
}

async function ensureSupportQuery() {
    const subject = 'QA: sticker not scanning';
    const existing = await prisma.supportQuery.findFirst({ where: { subject } });
    if (existing) return prisma.supportQuery.update({ where: { id: existing.id }, data: { status: 'OPEN' } });
    return prisma.supportQuery.create({
        data: {
            name: 'QA Tester',
            email: 'qa@example.com',
            subject,
            message: 'The QR on my windscreen opens an error page when scanned at night. Test query for the admin inbox.',
        },
    });
}

async function main() {
    const qaPassword = requireEnv('QA_SEED_PASSWORD');
    // The demo accounts must follow the same password policy as real users, or the demo shows a weak password.
    const problems = passwordProblems(qaPassword);
    if (problems.length > 0) throw new Error(`QA_SEED_PASSWORD breaks the password policy: ${problems.join('; ')}.`);
    const passwordHash = await hashPassword(qaPassword);
    const organiserPhone = requirePhoneEnv('QA_ORGANIZER_PHONE');
    const driverPhone = requirePhoneEnv('QA_DRIVER_PHONE');

    const accounts = {
        organiser: { displayName: 'PakLink Admin', userName: 'paklinkadmin', phoneNumber: organiserPhone },
        driver: { displayName: 'QA Driver', userName: 'qadriver', phoneNumber: driverPhone },
        privateOwner: { displayName: 'Sara Private', userName: 'qasara', phoneNumber: dummyPhone(1) },
        buyer: { displayName: 'Bilal Buyer', userName: 'qabilal', phoneNumber: dummyPhone(2) },
        gatekeeper: { displayName: 'Gate Keeper', userName: 'qagate', phoneNumber: dummyPhone(3) },
        security: { displayName: 'Security Guard', userName: 'qasecurity', phoneNumber: dummyPhone(4) },
        newcomer: { displayName: 'New Member', userName: 'qanew', phoneNumber: dummyPhone(5) },
    } satisfies Record<string, QaAccount>;

    const users = {} as Record<keyof typeof accounts, { id: string }>;
    for (const key of Object.keys(accounts) as (keyof typeof accounts)[]) {
        users[key] = await upsertAccount(accounts[key], passwordHash);
    }

    const driverAsset = await ensureVehicle(users.driver.id, { name: 'QA Corolla', plate: 'QA-2026', make: 'Toyota', model: 'Corolla', color: 'White' });
    const organiserAsset = await ensureVehicle(users.organiser.id, { name: 'Admin Civic', plate: 'QA-1001', make: 'Honda', model: 'Civic', color: 'Grey' });
    const privateAsset = await ensureVehicle(users.privateOwner.id, {
        name: 'Private Alto', plate: 'QA-3003', make: 'Suzuki', model: 'Alto', color: 'Silver', allowMessages: false, allowCalls: false,
    });

    // Every sticker comes from an order, as in the real checkout. Between them the orders fill each tab of the admin's
    // Sticker Orders page: to print, to dispatch, on the way, cash to collect and delivered.
    const stickerOrders: QaStickerOrder[] = [
        // Delivered and in use: scanning PLK-QADR-VR22 texts the driver's real phone.
        { userId: users.driver.id, plan: 'PRO', design: 'TEAL', paymentMethod: 'STRIPE', status: 'COMPLETED', fulfilment: 'DELIVERED', placedDaysAgo: 20,
            courier: { name: 'TCS', trackingNumber: 'TCS-77410236' }, stickers: [{ code: 'PLK-QADR-VR22', assetId: driverAsset.id }] },
        { userId: users.organiser.id, plan: 'PREMIUM', design: 'MIDNIGHT', paymentMethod: 'STRIPE', status: 'COMPLETED', fulfilment: 'DELIVERED', placedDaysAgo: 18,
            courier: { name: 'Leopards', trackingNumber: 'LP-50921844' }, stickers: [{ code: 'PLK-QAAD-MN33', assetId: organiserAsset.id }] },
        // Cash order whose cash was collected at the door; the owner has messages and calls turned off.
        { userId: users.privateOwner.id, plan: 'SIMPLE', design: 'CLASSIC', paymentMethod: 'COD', status: 'PAID', fulfilment: 'DELIVERED', placedDaysAgo: 15,
            courier: { name: 'TCS', trackingNumber: 'TCS-77418812' }, stickers: [{ code: 'PLK-QASA-RA44', assetId: privateAsset.id }] },
        // Delivered but not yet used: the buyer activates one and attaches it to a vehicle.
        { userId: users.buyer.id, plan: 'SIMPLE', design: 'CLASSIC', paymentMethod: 'STRIPE', status: 'COMPLETED', fulfilment: 'DELIVERED', placedDaysAgo: 10,
            courier: { name: 'M&P', trackingNumber: 'MP-3304187' }, stickers: [{ code: 'PLK-QABL-AL55' }, { code: 'PLK-QABL-AL66' }] },
        // Cash on delivery, just placed: to print, then dispatch, deliver and confirm the cash.
        { userId: users.buyer.id, plan: 'SIMPLE', design: 'TEAL', paymentMethod: 'COD', status: 'PENDING', fulfilment: 'NEW', placedDaysAgo: 0,
            stickers: [{ code: 'PLK-QABL-CD77' }, { code: 'PLK-QABL-CD88' }] },
        // Paid by card and printed: to dispatch.
        { userId: users.organiser.id, plan: 'PRO', design: 'TEAL', paymentMethod: 'STRIPE', status: 'PAID', fulfilment: 'PRINTED', placedDaysAgo: 2,
            stickers: [{ code: 'PLK-QAAD-PR44' }] },
        // Paid by card and with the courier: the driver follows it on My orders.
        { userId: users.driver.id, plan: 'PRO', design: 'CLASSIC', paymentMethod: 'STRIPE', status: 'PAID', fulfilment: 'DISPATCHED', placedDaysAgo: 3,
            courier: { name: 'Leopards', trackingNumber: 'LP-50933107' }, stickers: [{ code: 'PLK-QADR-TR99' }] },
    ];
    if (process.argv.includes('--reset-orders')) {
        await resetQaStickerData(
            Object.values(users).map((user) => user.id),
            stickerOrders.flatMap((order) => order.stickers.map((sticker) => sticker.code)),
        );
    }
    for (const order of stickerOrders) await ensureStickerOrder(order);

    // Emergency contacts point at the other real phone, so emergency alerts are visible too.
    await ensureContact(users.driver.id, 'PakLink Admin', organiserPhone, 'Brother');
    await ensureContact(users.organiser.id, 'QA Driver', driverPhone, 'Brother');

    const organisation = await ensureOrganisation(users.organiser.id);
    const liveEvent = await ensureLiveEvent(organisation.id);
    const cashEvent = await ensureManualPaymentEvent(organisation.id);

    const driverVehicle = await prisma.vehicle.findUniqueOrThrow({ where: { assetId: driverAsset.id } });
    await ensureParking(liveEvent.id, LIVE_EVENT_AREAS);
    await ensureParking(cashEvent.id, CASH_EVENT_AREAS);
    // VIPs pre-registered with a number: the gate recognises them and admits with one tap, no code.
    await ensureVipVehicle(liveEvent.id, 'QA-001', 'QA-2026', driverPhone, driverVehicle.id);
    await ensureVipVehicle(liveEvent.id, 'QA-003', 'QA-5050', dummyPhone(2), null);
    // No phone on file: the gate asks for a number and texts a code like for any walk-in car.
    await ensureVipVehicle(liveEvent.id, 'QA-002', 'QA-4040', null, null);

    await ensureDemoTraffic(liveEvent.id, users.driver.id);
    await ensureStaff(liveEvent.id, users.gatekeeper.id, accounts.gatekeeper.displayName, accounts.gatekeeper.phoneNumber, 'GATEKEEPER');
    await ensureStaff(liveEvent.id, users.security.id, accounts.security.displayName, accounts.security.phoneNumber, 'SECURITY');

    await ensureSupportQuery();

    console.log('QA world ready.');
    console.table(
        Object.values(accounts).map(({ displayName, userName, phoneNumber }) => ({ displayName, userName, phoneNumber })),
    );
    console.log(`Live event:   /event/${LIVE_EVENT_TOKEN}   (${countSlots(LIVE_EVENT_AREAS)} spaces, 14 demo cars already through the gate and one escalated incident; VIPs by plate: QA-2026 and QA-5050 one-tap, QA-4040 needs a code; any other plate is a walk-in. Sample-clip plates: QA 2026 = VIP one-tap, LEA 4729 = new car needing a code)`);
    console.log(`Cash event:   /event/${MANUAL_PAYMENT_EVENT_TOKEN} (awaiting admin approval)`);
    const demoIncident = await prisma.eventIncident.findFirst({ where: { eventId: liveEvent.id, status: 'ESCALATED' }, include: { interaction: true } });
    if (demoIncident?.interaction.ownerToken) {
        console.log(`Owner chat:   /contact/o/${demoIncident.interaction.ownerToken}   (the escalated incident's chat, for the smart-reply demo; sign in as qadriver)`);
    }
    console.log('Stickers:     /scan/PLK-QADR-VR22 (QA Driver), /scan/PLK-QAAD-MN33 (PakLink Admin), /scan/PLK-QASA-RA44 (messages off)');
    console.log('Orders:       7 sticker orders, one per admin tab (to print, to dispatch, on the way, cash to collect, delivered). Re-run with --reset-orders after changing order rules.');
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
