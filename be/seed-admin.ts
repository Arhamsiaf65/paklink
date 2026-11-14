import { prisma } from './src/lib/prisma.js';
import { hashPassword } from './src/utils/password.util.js';

const requireEnv = (name: string): string => {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`${name} must be set to seed the admin user`);
    }
    return value;
};

async function main() {
    const email = requireEnv('ADMIN_SEED_EMAIL');
    const rawPassword = requireEnv('ADMIN_SEED_PASSWORD');
    const displayName = process.env.ADMIN_SEED_DISPLAY_NAME?.trim() || 'System Admin';

    console.log(`Seeding AdminUser: ${email}`);
    const hashedPassword = await hashPassword(rawPassword);

    const admin = await prisma.adminUser.upsert({
        where: { email },
        update: {
            passwordHash: hashedPassword,
        },
        create: {
            email,
            passwordHash: hashedPassword,
            displayName,
            role: 'ADMIN'
        }
    });

    console.log(`Admin seeded successfully! ID: ${admin.id}`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
