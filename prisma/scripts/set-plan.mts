/**
 * Owner tool: view or change a workspace's plan by hand (until payments are connected).
 *
 *   npx tsx prisma/scripts/set-plan.mts --list
 *   npx tsx prisma/scripts/set-plan.mts --org <slug-or-id> --plan PRO
 *   npx tsx prisma/scripts/set-plan.mts --org <slug-or-id> --plan PRO --until 2027-12-31
 *   npx tsx prisma/scripts/set-plan.mts --org <slug-or-id> --plan FREE
 *
 * --until is a calendar date; Pro stays active through the end of that day (UTC).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../app/generated/prisma/index.js";

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

function describe(org: { name: string; slug: string; plan: string; planExpiresAt: Date | null; planSource: string | null }) {
  const until = org.planExpiresAt ? ` until ${org.planExpiresAt.toISOString().slice(0, 10)}` : "";
  const source = org.planSource ? ` (${org.planSource.toLowerCase()})` : "";
  return `${org.name} [${org.slug}]: ${org.plan}${until}${source}`;
}

const select = { id: true, name: true, slug: true, plan: true, planExpiresAt: true, planSource: true } as const;

async function main() {
  if (process.argv.includes("--list")) {
    const organizations = await prisma.organization.findMany({ select, orderBy: { createdAt: "asc" } });
    for (const org of organizations) console.log(describe(org));
    return;
  }

  const target = arg("org");
  const plan = arg("plan")?.toUpperCase();
  const until = arg("until");
  if (!target || (plan !== "PRO" && plan !== "FREE")) {
    throw new Error("Usage: --org <slug-or-id> --plan PRO|FREE [--until YYYY-MM-DD], or --list");
  }

  let expiresAt: Date | null = null;
  if (until) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) throw new Error("--until must be a date like 2027-12-31.");
    expiresAt = new Date(`${until}T23:59:59.999Z`);
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) throw new Error("--until must be a future date.");
  }

  const isUuid = /^[0-9a-f-]{36}$/i.test(target);
  const organization = await prisma.organization.findFirst({ where: isUuid ? { id: target } : { slug: target }, select });
  if (!organization) throw new Error(`No workspace found for "${target}". Run with --list to see them.`);

  console.log(`Before: ${describe(organization)}`);
  const updated = await prisma.organization.update({
    where: { id: organization.id },
    data: plan === "PRO" ? { plan: "PRO", planExpiresAt: expiresAt, planSource: "MANUAL" } : { plan: "FREE", planExpiresAt: null, planSource: null },
    select,
  });
  await prisma.activityLog.create({
    data: {
      organizationId: organization.id,
      action: plan === "PRO" ? "Plan upgraded to Pro" : "Plan changed to Free",
      entity: "Organization",
      entityId: organization.id,
      details: JSON.stringify({ plan, expiresAt: expiresAt?.toISOString() ?? null, source: "MANUAL" }),
    },
  });
  console.log(`After:  ${describe(updated)}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
