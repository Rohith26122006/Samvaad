import { PrismaClient } from "@prisma/client";
import { BADGE_DEFINITIONS } from "../lib/gamification/config";

const prisma = new PrismaClient();

async function main() {
  for (const def of BADGE_DEFINITIONS) {
    await prisma.badge.upsert({
      where: { key: def.key },
      create: {
        key: def.key,
        name: def.name,
        description: def.description,
        icon: def.icon,
        requirement: def.requirement,
      },
      update: {
        name: def.name,
        description: def.description,
        icon: def.icon,
        requirement: def.requirement,
      },
    });
  }
  console.log(`Seeded ${BADGE_DEFINITIONS.length} badges.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
