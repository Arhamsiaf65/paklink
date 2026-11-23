/**
 * Fills the disposable demo database (<db>_demo) with a few weeks of believable Pakistani
 * activity, so the recorded walkthrough shows a lived-in product rather than an empty one.
 * Run only by scripts/demo-video.mjs, which recreates that database first. Never point this
 * at a real database: it refuses unless the database name ends in "_demo".
 */
import { randomUUID } from 'node:crypto';
import { prisma } from './src/lib/prisma.js';
import { buildSlots, countSlots, type ParkingAreaInput } from './src/modules/events/parking.layout.js';
import { plateKeyOf } from './src/modules/events/plate.util.js';
import { hashPassword } from './src/utils/password.util.js';
import { generateStickerCode } from './src/modules/stickers/sticker.code.js';
import { EVENT_FEES, STICKER_PRICES } from './src/config/pricing.js';
import { addDays, startOfPakistanDay } from './src/config/locale.js';
import type { OrderStatus, PaymentMethod, StickerPlan } from './src/generated/prisma/client.js';

const HOUR_MS = 60 * 60 * 1000;

const databaseName = new URL(process.env.DATABASE_URL ?? '').pathname.replace(/^\//, '');
if (!databaseName.endsWith('_demo')) {
    throw new Error(`Refusing to seed "${databaseName}": the demo world only goes into a *_demo database.`);
}

// Deterministic, so every recording shows the same world.
let seed = 20261029;
const random = () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
};
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;

const today = startOfPakistanDay();
/** A moment `daysAgo` days back, at a Pakistani-time hour between 9:00 and 21:00. */
const atPakistanTime = (daysAgo: number, hour = 9 + Math.floor(random() * 12)) =>
    new Date(addDays(today, -daysAgo).getTime() + hour * HOUR_MS + Math.floor(random() * 60) * 60_000);

const DRIVERS = [
    { name: 'Ayesha Khan', phone: '+923001234561', city: 'Lahore', car: ['Toyota', 'Corolla', 'White'], plate: 'LEA-3812' },
    { name: 'Bilal Ahmed', phone: '+923214567802', city: 'Lahore', car: ['Honda', 'Civic', 'Black'], plate: 'LEB-7720' },
    { name: 'Usman Tariq', phone: '+923335550193', city: 'Karachi', car: ['Suzuki', 'Alto', 'Silver'], plate: 'BKR-512' },
    { name: 'Fatima Malik', phone: '+923451112204', city: 'Islamabad', car: ['Toyota', 'Yaris', 'Grey'], plate: 'ICT-4417' },
    { name: 'Hamza Sheikh', phone: '+923019876505', city: 'Lahore', car: ['KIA', 'Sportage', 'White'], plate: 'LED-9081' },
    { name: 'Zainab Raza', phone: '+923122223306', city: 'Karachi', car: ['Honda', 'City', 'Red'], plate: 'BHR-783' },
    { name: 'Imran Qureshi', phone: '+923006543207', city: 'Rawalpindi', car: ['Toyota', 'Fortuner', 'Black'], plate: 'RIN-2290' },
    { name: 'Sana Javed', phone: '+923217778808', city: 'Lahore', car: ['Suzuki', 'Cultus', 'Blue'], plate: 'LEC-6604' },
    { name: 'Omar Farooq', phone: '+923334445509', city: 'Karachi', car: ['Hyundai', 'Tucson', 'Grey'], plate: 'BMK-215' },
    { name: 'Hira Siddiqui', phone: '+923458889910', city: 'Islamabad', car: ['Changan', 'Alsvin', 'White'], plate: 'ICT-7832' },
    { name: 'Danish Mehmood', phone: '+923002221111', city: 'Lahore', car: ['MG', 'HS', 'Red'], plate: 'LEE-1408' },
    { name: 'Maryam Aslam', phone: '+923216665512', city: 'Faisalabad', car: ['Suzuki', 'Wagon R', 'Silver'], plate: 'FDA-5527' },
    { name: 'Kashif Iqbal', phone: '+923335557713', city: 'Multan', car: ['Toyota', 'Corolla', 'Grey'], plate: 'MNA-3036' },
    { name: 'Rabia Anwar', phone: '+923451239914', city: 'Lahore', car: ['Honda', 'BR-V', 'White'], plate: 'LEF-2675' },
] as const;

const ADDRESSES: Record<string, readonly string[]> = {
    Lahore: ['House 14, Street 7, DHA Phase 5, Lahore', 'House 3, Block C, Gulberg III, Lahore', '22-B, Johar Town, Lahore', '91 Model Town Ext, Lahore'],
    Karachi: ['Flat 3B, Clifton Block 2, Karachi', 'House 41, PECHS Block 6, Karachi', 'A-12, Gulshan-e-Iqbal 13D, Karachi'],
    Islamabad: ['House 22, Street 15, F-8/3, Islamabad', 'House 7, G-11/2, Islamabad'],
    Rawalpindi: ['House 118, Bahria Town Phase 4, Rawalpindi'],
    Faisalabad: ['P-45, Madina Town, Faisalabad'],
    Multan: ['House 9, Gulgasht Colony, Multan'],
};

const PLANS: readonly StickerPlan[] = ['SIMPLE', 'SIMPLE', 'PRO', 'PRO', 'PREMIUM'];

const eventPrice = (startsAt: Date, endsAt: Date, capacity: number) =>
    Math.round(EVENT_FEES.base + EVENT_FEES.perHour * ((endsAt.getTime() - startsAt.getTime()) / HOUR_MS) + EVENT_FEES.perVehicle * capacity);

async function seedDrivers() {
    const passwordHash = await hashPassword('PakLink-demo-2026');
    const drivers = [];
    for (const [index, driver] of DRIVERS.entries()) {
        const joinedDaysAgo = index < 2 ? 0 : index < 4 ? 1 : 2 + Math.floor(random() * 25);
        const user = await prisma.user.create({
            data: {
                displayName: driver.name,
                userName: `${driver.name.toLowerCase().replace(/\s+/g, '')}${100 + index}`,
                phoneNumber: driver.phone,
                passwordHash,
                createdAt: atPakistanTime(joinedDaysAgo),
            },
        });
        const [make, model, color] = driver.car;
        const asset = await prisma.asset.create({
            data: {
                userId: user.id,
                type: 'VEHICLE',
                name: `${make} ${model}`,
                createdAt: user.createdAt,
                vehicle: { create: { registrationNumber: driver.plate, make, model, color } },
            },
        });
        drivers.push({ ...driver, user, asset });
    }
    return drivers;
}

async function seedOrders(drivers: Awaited<ReturnType<typeof seedDrivers>>) {
    // Newest first: today's and yesterday's orders, then a steady trickle over three weeks.
    const schedule: { daysAgo: number; status: OrderStatus; method: PaymentMethod }[] = [
        { daysAgo: 0, status: 'PAID', method: 'STRIPE' },
        { daysAgo: 0, status: 'PENDING', method: 'COD' },
        { daysAgo: 0, status: 'PAID', method: 'STRIPE' },
        { daysAgo: 1, status: 'PENDING', method: 'COD' },
        { daysAgo: 1, status: 'PAID', method: 'STRIPE' },
        ...Array.from({ length: 17 }, (_, i) => ({
            daysAgo: 2 + Math.floor(i * 1.2),
            status: (i % 4 === 0 ? 'COMPLETED' : 'PAID') as OrderStatus,
            method: (i % 3 === 0 ? 'COD' : 'STRIPE') as PaymentMethod,
        })),
    ];

    for (const [index, slot] of schedule.entries()) {
        const driver = drivers[index % drivers.length]!;
        const plan = pick(PLANS);
        const quantity = random() < 0.75 ? 1 : 2;
        const createdAt = atPakistanTime(slot.daysAgo);
        // Newest orders are still in the admin's print queue; older ones are on their way or delivered.
        const fulfilment = index < 2 ? 'NEW' : index < 3 ? 'PRINTED' : index < 5 ? 'DISPATCHED' : 'DELIVERED';
        const order = await prisma.order.create({
            data: {
                userId: driver.user.id,
                plan,
                quantity,
                totalAmount: STICKER_PRICES[plan] * quantity,
                status: slot.status,
                paymentMethod: slot.method,
                deliveryAddress: pick(ADDRESSES[driver.city]!),
                design: pick(['CLASSIC', 'TEAL', 'MIDNIGHT'] as const),
                fulfilment,
                ...(fulfilment !== 'NEW' ? { printedAt: new Date(createdAt.getTime() + 2 * HOUR_MS) } : {}),
                ...(fulfilment === 'DISPATCHED' || fulfilment === 'DELIVERED'
                    ? { dispatchedAt: new Date(createdAt.getTime() + 20 * HOUR_MS), courier: pick(['TCS', 'Leopards Courier', 'M&P']), trackingNumber: `${100000000 + Math.floor(random() * 899999999)}` }
                    : {}),
                ...(fulfilment === 'DELIVERED' ? { deliveredAt: new Date(createdAt.getTime() + 3 * 24 * HOUR_MS) } : {}),
                createdAt,
            },
        });

        // Card orders get stickers once paid; cash orders have theirs from the start (the admin prints before dispatch).
        if (slot.status === 'PENDING' && slot.method !== 'COD') continue;
        // Every issued sticker is linked to its order, as in production, so the admin can print the batch.
        // Older orders have arrived: the first sticker protects the driver's car, the rest are spare.
        for (let unit = 0; unit < quantity; unit++) {
            const arrivedAndInUse = index >= 5 && unit === 0 && slot.status !== 'PENDING';
            await prisma.sticker.create({
                data: {
                    code: generateStickerCode(),
                    userId: driver.user.id,
                    orderId: order.id,
                    plan,
                    purchasedAt: createdAt,
                    ...(arrivedAndInUse
                        ? { assetId: driver.asset.id, status: 'ACTIVE' as const, activatedAt: new Date(createdAt.getTime() + 2 * 24 * HOUR_MS) }
                        : { status: 'AVAILABLE' as const }),
                },
            });
        }
    }
}

/** Parking drawn for each demo event; the total number of spaces is the event's capacity. */
const demoLayout = (columns: number, rowsPerArea: number[], names: string[]): ParkingAreaInput[] =>
    names.map((name, index) => ({ name, rowSlotCounts: Array<number>(rowsPerArea[index] ?? 10).fill(columns), posX: index * 20 * columns, posY: 0 }));

async function seedEvents(drivers: Awaited<ReturnType<typeof seedDrivers>>) {
    const events = [
        { organizer: 4, org: 'Lahore Food Collective', name: 'Lahore Eat Festival', description: 'Visitor parking at Fortress Stadium', startDaysAgo: 6, hours: 10, areas: demoLayout(25, [8, 8], ['Stadium lot', 'Overflow']), status: 'ENDED', paymentStatus: 'PAID', method: 'STRIPE' },
        { organizer: 6, org: 'Pindi Cricket Club', name: 'PSL Final Screening', description: 'Parking at Liaquat Bagh grounds', startDaysAgo: -3, hours: 6, areas: demoLayout(25, [10], ['Grounds']), status: 'UPCOMING', paymentStatus: 'PAID', method: 'STRIPE' },
        { organizer: 8, org: 'Karachi Motor Club', name: 'Karachi Auto Show', description: 'Exhibitor and visitor parking, Expo Centre', startDaysAgo: -9, hours: 8, areas: demoLayout(30, [10, 10], ['Hall A', 'Hall B']), status: 'DRAFT', paymentStatus: 'MANUAL_VERIFICATION', method: 'COD' },
        { organizer: 3, org: 'Margalla Arts Council', name: 'Islamabad Literature Festival', description: 'Parking at Lok Virsa', startDaysAgo: 0, hours: 9, areas: demoLayout(20, [10, 5], ['Main lot', 'VIP']), status: 'ACTIVE', paymentStatus: 'PAID', method: 'STRIPE' },
    ] as const;

    for (const event of events) {
        const organizer = drivers[event.organizer]!;
        const startsAt = event.startDaysAgo >= 0 ? atPakistanTime(event.startDaysAgo, 10) : new Date(addDays(today, -event.startDaysAgo).getTime() + 16 * HOUR_MS);
        const endsAt = new Date(startsAt.getTime() + event.hours * HOUR_MS);
        const capacity = countSlots(event.areas);
        const slots = buildSlots(event.areas);
        const eventId = randomUUID();
        const created = await prisma.event.create({
            data: {
                id: eventId,
                name: event.name,
                description: event.description,
                status: event.status,
                paymentStatus: event.paymentStatus,
                paymentMethod: event.method,
                capacity,
                price: eventPrice(startsAt, endsAt, capacity),
                startsAt,
                endsAt,
                // Organizers book about two weeks ahead; for these events that is always in the past.
                createdAt: addDays(startsAt, -12),
                organization: {
                    create: { name: event.org, members: { create: { userId: organizer.user.id, role: 'OWNER' } } },
                },
                parkingAreas: {
                    create: event.areas.map((area, areaIndex) => ({
                        name: area.name,
                        rowSlotCounts: [...area.rowSlotCounts],
                        posX: area.posX,
                        posY: area.posY,
                        sortOrder: areaIndex,
                        slots: {
                            create: slots.filter((slot) => slot.areaIndex === areaIndex).map(({ row, column, label }) => ({ eventId, row, column, label })),
                        },
                    })),
                },
            },
        });

        if (event.status === 'ACTIVE' || event.status === 'ENDED') {
            const freeSlots = await prisma.parkingSlot.findMany({
                where: { eventId: created.id },
                orderBy: [{ area: { sortOrder: 'asc' } }, { row: 'asc' }, { column: 'asc' }],
                select: { id: true },
            });
            // A busy gate: 13 walk-in cars came in, filling the first spaces in order. At an ended event they have all left.
            for (let i = 0; i < 13; i += 1) {
                const entryTime = new Date(startsAt.getTime() + (i + 1) * 9 * 60_000);
                const left = event.status === 'ENDED';
                const plateNumber = `${pick(['LEA', 'LEB', 'ICT', 'RIN', 'LED'])}-${1000 + Math.floor(random() * 8999)}`;
                await prisma.eventVehicle.create({
                    data: {
                        eventId: created.id,
                        plateNumber,
                        plateKey: plateKeyOf(plateNumber),
                        eventPhone: `+92399${String(7000000 + i * 37 + created.name.length).padStart(7, '0')}`,
                        source: 'WALK_IN',
                        entryStatus: left ? 'EXITED' : 'ENTERED',
                        entryTime,
                        exitTime: left ? new Date(entryTime.getTime() + (90 + i * 11) * 60_000) : null,
                        slotId: left ? null : freeSlots[i]?.id ?? null,
                        contactVerifiedAt: entryTime,
                    },
                });
            }
            // A few VIPs the organizer registered ahead, still on their way.
            for (let i = 0; i < 5; i += 1) {
                const plateNumber = `${pick(['LEA', 'ICT', 'RIN'])}-${2000 + Math.floor(random() * 7999)}`;
                await prisma.eventVehicle.create({
                    data: {
                        eventId: created.id,
                        vehicleCode: `VIP-${i + 1}`,
                        plateNumber,
                        plateKey: plateKeyOf(plateNumber),
                        eventPhone: `+92399${String(8000000 + i * 41).padStart(7, '0')}`,
                        source: 'VIP_PRE_REGISTERED',
                        entryStatus: 'EXPECTED',
                    },
                });
            }
        }
    }
}

async function seedSupportQueries() {
    const queries = [
        { name: 'Usman Tariq', email: 'usman.tariq@gmail.com', subject: 'Sticker not delivered yet', message: 'I ordered a Pro sticker last week with cash on delivery. When will it reach Gulshan-e-Iqbal?', status: 'OPEN', daysAgo: 0 },
        { name: 'Hira Siddiqui', email: 'hira.s@outlook.com', subject: 'Moving my sticker to a new car', message: 'I sold my Alsvin. Can I move my active sticker to my new car?', status: 'OPEN', daysAgo: 1 },
        { name: 'Kashif Iqbal', email: 'kashif.iqbal@yahoo.com', subject: 'Bulk stickers for our office', message: 'We need 40 stickers for our company fleet in Multan. Is there a business plan?', status: 'OPEN', daysAgo: 2 },
        { name: 'Ayesha Khan', email: 'ayesha.khan@gmail.com', subject: 'Changed my phone number', message: 'How do I update the number that receives alerts?', status: 'RESOLVED', daysAgo: 5 },
        { name: 'Danish Mehmood', email: 'danish.m@gmail.com', subject: 'Event parking invoice', message: 'Please share an invoice for our society event parking.', status: 'RESOLVED', daysAgo: 9 },
    ] as const;
    for (const query of queries) {
        await prisma.supportQuery.create({
            data: { name: query.name, email: query.email, subject: query.subject, message: query.message, status: query.status, createdAt: atPakistanTime(query.daysAgo) },
        });
    }
}

async function main() {
    const drivers = await seedDrivers();
    await seedOrders(drivers);
    await seedEvents(drivers);
    await seedSupportQueries();
    console.log(`Demo world ready in ${databaseName}: ${drivers.length} drivers with orders, events and support queries.`);
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
