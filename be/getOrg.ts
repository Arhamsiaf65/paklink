import { prisma } from './src/lib/prisma.js';

async function main() {
    const org = await prisma.organization.findFirst();
    if (org) {
        console.log("FOUND_ORG_ID=" + org.id);
    } else {
        const newOrg = await prisma.organization.create({
            data: {
                name: "Default Organization",
            }
        });
        console.log("CREATED_ORG_ID=" + newOrg.id);
    }
}

main().finally(() => prisma.$disconnect());
