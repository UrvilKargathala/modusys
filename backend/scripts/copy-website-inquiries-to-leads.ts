import { PrismaClient } from "@prisma/client";
import { makeDbAdapter } from "../server/db-adapter";
import { leadPhoneKey, normalizeLeadPhone } from "../../shared/constants/leads";

// One-time copy (docs/LEADS_PLAN.md, L3, decision 1): every live Tickets card
// still in the "Website Inquiry" stage gets a matching lead in the Leads tab
// (Source = Website), linked to the card. The cards themselves are NOT changed.
//
// Idempotent: a card that already has a lead (Lead.customerId) is skipped.
// Refuses to run unless you name the database host you expect, so it cannot
// silently hit the wrong database. Default is a dry run that only lists.
//
// Usage:
//   DATABASE_URL=... npx tsx backend/scripts/copy-website-inquiries-to-leads.ts --db-host <host-substring>
//   ... add --apply to actually write
//   Optional: LEADS_DEFAULT_OWNER_EMAIL=... to set the owner on the copied leads.

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const hostArg = args[args.indexOf("--db-host") + 1];

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const host = new URL(url).host;
  if (!args.includes("--db-host") || !hostArg || !host.includes(hostArg)) {
    console.error(`Refusing: pass --db-host <part of "${host}"> to confirm the database.`);
    process.exit(1);
  }
  const p = new PrismaClient({ adapter: makeDbAdapter(url) });
  try {
    const ownerEmail = process.env.LEADS_DEFAULT_OWNER_EMAIL?.trim();
    const owner = ownerEmail
      ? await p.user.findFirst({ where: { email: { equals: ownerEmail, mode: "insensitive" }, status: { in: ["active", "invited"] } }, select: { id: true } })
      : null;

    const cards = await p.customer.findMany({
      where: { stage: "website-inquiry", deletedAt: null },
      orderBy: { createdAt: "asc" },
      include: { messages: { where: { kind: "system" }, orderBy: { createdAt: "asc" }, take: 1 } },
    });
    const done = new Set(
      (await p.lead.findMany({ where: { customerId: { in: cards.map((c) => c.id) } }, select: { customerId: true } })).map((l) => l.customerId),
    );

    console.log(`${cards.length} card(s) in Website Inquiry; ${done.size} already copied. ${apply ? "APPLYING" : "Dry run"}.`);
    let made = 0;
    for (const c of cards) {
      if (done.has(c.id)) continue;
      const phone = normalizeLeadPhone(c.mobile);
      // The webhook's details note: keep the lines after its title as the message.
      const note = c.messages[0]?.text ?? "";
      const message = note.split("\n").slice(1).join("\n");
      console.log(`  ${c.createdAt.toISOString().slice(0, 10)}  ${c.name}  ${phone || "(no phone)"}`);
      if (!apply) continue;
      await p.$transaction(async (tx) => {
        const lead = await tx.lead.create({
          data: {
            source: "website",
            name: c.name,
            phone,
            phoneKey: leadPhoneKey(phone),
            email: c.email.toLowerCase(),
            area: [c.city, c.state].filter(Boolean).join(", "),
            message,
            receivedAt: c.createdAt,
            statusAt: c.createdAt,
            ownerId: owner?.id ?? null,
            customerId: c.id,
            lastActivity: c.lastActivity,
          },
          select: { id: true },
        });
        await tx.leadEvent.create({
          data: { leadId: lead.id, kind: "created", toStatus: "new", source: "website", createdAt: c.createdAt,
            text: "Website inquiry, copied from the Tickets card (Website Inquiry stage)" },
        });
      });
      made++;
    }
    console.log(apply ? `Copied ${made} card(s) into Leads.` : "Nothing written. Add --apply to copy.");
  } finally {
    await p.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
