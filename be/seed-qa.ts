/**
 * QA test world: two accounts on real phones (so SMS flows can be checked end to end), a set of
 * dummy accounts on fake numbers, and the stickers, vehicles, contacts, events, orders and support
 * query the QA flow guide refers to. Safe to run repeatedly: existing records are reused, never
 * duplicated, and passwords are reset to QA_SEED_PASSWORD on every run.
 *
 *   npx tsx --env-file=.env seed-qa.ts
 *
 * Required environment:
 *   QA_SEED_PASSWORD     password for every QA account
 *   QA_ORGANIZER_PHONE   real phone of the "PakLink Admin" organiser account
 *   QA_DRIVER_PHONE      real phone of the "QA Driver" account
 */
import { prisma } from './src/lib/prisma.js';
import { hashPassword } from './src/utils/password.util.js';
import { normalizePakistaniMobile } from './src/utils/phone.js';
import { EVENT_FEES, STICKER_PRICES } from './src/config/pricing.js';
import { buildSlots, countSlots, type ParkingAreaInput } from './src/modules/events/parking.layout.js';
import { plateKeyOf } from './src/modules/events/plate.util.js';
import { createHash, randomBytes } from 'node:crypto';
import type { AssetType, StaffRole, StickerPlan, StickerStatus } from './src/generated/prisma/client.js';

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
    stickerCode: string;
    plan: StickerPlan;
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

    await ensureSticker(userId, vehicle.stickerCode, vehicle.plan, 'ACTIVE', asset.id);
    return asset;
}

async function ensureSticker(userId: string, code: string, plan: StickerPlan, status: StickerStatus, assetId: string | null) {
    const existing = await prisma.sticker.findUnique({ where: { code } });
    if (existing && existing.userId !== userId) {
        throw new Error(`Sticker ${code} already belongs to another account.`);
    }
    const data = { userId, plan, status, assetId, activatedAt: status === 'ACTIVE' ? new Date() : null };
    return existing ? prisma.sticker.update({ where: { code }, data }) : prisma.sticker.create({ data: { code, ...data } });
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

async function ensureOrder(userId: string, plan: StickerPlan, quantity: number, status: 'PENDING' | 'PAID', paymentMethod: 'COD' | 'STRIPE') {
    const existing = await prisma.order.findFirst({ where: { userId, plan, paymentMethod } });
    if (existing) {
        // Reopen the cash order so "confirm cash payment" can be tested again.
        return prisma.order.update({ where: { id: existing.id }, data: { status } });
    }
    return prisma.order.create({
        data: {
            userId,
            plan,
            quantity,
            totalAmount: STICKER_PRICES[plan] * quantity,
            status,
            paymentMethod,
            deliveryAddress: 'House 12, Street 4, G-11/2, Islamabad',
        },
    });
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
    const passwordHash = await hashPassword(requireEnv('QA_SEED_PASSWORD'));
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

    // Vehicles with active stickers: scanning the driver's sticker texts the driver's real phone.
    const driverAsset = await ensureVehicle(users.driver.id, {
        name: 'QA Corolla', plate: 'QA-2026', make: 'Toyota', model: 'Corolla', color: 'White', stickerCode: 'PLK-QADR-VR22', plan: 'PRO',
    });
    await ensureVehicle(users.organiser.id, {
        name: 'Admin Civic', plate: 'QA-1001', make: 'Honda', model: 'Civic', color: 'Grey', stickerCode: 'PLK-QAAD-MN33', plan: 'PREMIUM',
    });
    await ensureVehicle(users.privateOwner.id, {
        name: 'Private Alto', plate: 'QA-3003', make: 'Suzuki', model: 'Alto', color: 'Silver', stickerCode: 'PLK-QASA-RA44', plan: 'SIMPLE',
        allowMessages: false, allowCalls: false,
    });

    // Unassigned stickers for the "attach a sticker to a vehicle" flow.
    await ensureSticker(users.buyer.id, 'PLK-QABL-AL55', 'SIMPLE', 'AVAILABLE', null);
    await ensureSticker(users.buyer.id, 'PLK-QABL-AL66', 'SIMPLE', 'AVAILABLE', null);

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

    await ensureOrder(users.buyer.id, 'SIMPLE', 2, 'PENDING', 'COD');
    await ensureOrder(users.driver.id, 'PRO', 1, 'PAID', 'STRIPE');
    await ensureSupportQuery();

    console.log('QA world ready.');
    console.table(
        Object.values(accounts).map(({ displayName, userName, phoneNumber }) => ({ displayName, userName, phoneNumber })),
    );
    console.log(`Live event:   /event/${LIVE_EVENT_TOKEN}   (54 spaces, 14 demo cars already through the gate and one escalated incident; VIPs by plate: QA-2026 and QA-5050 one-tap, QA-4040 needs a code; any other plate is a walk-in. Sample-clip plates: QA 2026 = VIP one-tap, LEA 4729 = new car needing a code)`);
    console.log(`Cash event:   /event/${MANUAL_PAYMENT_EVENT_TOKEN} (awaiting admin approval)`);
    const demoIncident = await prisma.eventIncident.findFirst({ where: { eventId: liveEvent.id, status: 'ESCALATED' }, include: { interaction: true } });
    if (demoIncident?.interaction.ownerToken) {
        console.log(`Owner chat:   /contact/o/${demoIncident.interaction.ownerToken}   (the escalated incident's chat, for the smart-reply demo; sign in as qadriver)`);
    }
    console.log('Stickers:     /scan/PLK-QADR-VR22 (QA Driver), /scan/PLK-QAAD-MN33 (PakLink Admin), /scan/PLK-QASA-RA44 (messages off)');
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
