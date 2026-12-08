import "server-only";
import { Prisma, type Lead, type LeadEvent } from "@prisma/client";
import { prisma } from "./prisma";
import {
  leadPhoneKey,
  leadStatusLabel,
  leadSourceLabel,
  leadWantLabel,
  leadLostReasonLabel,
  normalizeLeadPhone,
  type LeadSource,
  type LeadStatus,
} from "@shared/constants/leads";
import type { ReportEvent } from "@shared/leads-reports";

// Every lead is created through intakeLead() — website, email, Quick add and
// /api/leads alike — so the duplicate rules (spec §3) live in one place.

export type LeadInput = {
  source: LeadSource;
  name?: string;
  phone?: string;
  email?: string;
  area?: string;
  wants?: string[];
  message?: string;
  receivedAt?: Date;
  /** Quick add "Add to this lead": merge into this lead whatever its number. */
  mergeIntoId?: string;
};

export type IntakeResult = { leadId: string; result: "created" | "merged" };

let ownerCache: { id: string | null; at: number } | null = null;

/** Default owner (spec: Urvil) from LEADS_DEFAULT_OWNER_EMAIL; null when unset or not an active user. */
export async function defaultLeadOwnerId(): Promise<string | null> {
  if (ownerCache && Date.now() - ownerCache.at < 5 * 60_000) return ownerCache.id;
  const email = process.env.LEADS_DEFAULT_OWNER_EMAIL?.trim().toLowerCase();
  const u = email
    ? await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" }, status: { in: ["active", "invited"] } }, select: { id: true } })
    : null;
  ownerCache = { id: u?.id ?? null, at: Date.now() };
  return ownerCache.id;
}

const clean = (s: string | undefined, max: number) => (s ?? "").trim().slice(0, max);

export async function intakeLead(input: LeadInput, opts: { userId?: string | null } = {}): Promise<IntakeResult> {
  const phone = normalizeLeadPhone(clean(input.phone, 30));
  const phoneKey = leadPhoneKey(phone);
  const email = clean(input.email, 160).toLowerCase();
  const name = clean(input.name, 120);
  const area = clean(input.area, 120);
  const message = clean(input.message, 4000);
  const wants = [...new Set(input.wants ?? [])];
  const receivedAt = input.receivedAt ?? new Date();
  const userId = opts.userId ?? null;

  return prisma.$transaction(
    async (tx) => {
      // Open lead with this number (or, without a number, this email).
      let open: Lead | null = null;
      if (input.mergeIntoId) {
        open = await tx.lead.findFirst({ where: { id: input.mergeIntoId, deletedAt: null } });
      } else if (phoneKey) {
        open = await tx.lead.findFirst({ where: { phoneKey, deletedAt: null, status: { not: "lost" } }, orderBy: { lastActivity: "desc" } });
      } else if (email) {
        open = await tx.lead.findFirst({ where: { email, deletedAt: null, status: { not: "lost" } }, orderBy: { lastActivity: "desc" } });
      }

      if (open) {
        // Repeat contact: history line, fill blanks only, Returned badge.
        const fill: Prisma.LeadUpdateInput = {};
        if (!open.name && name) fill.name = name;
        if (!open.email && email) fill.email = email;
        if (!open.area && area) fill.area = area;
        if (!open.phone && phone) { fill.phone = phone; fill.phoneKey = phoneKey; }
        const addWants = wants.filter((w) => !open!.wants.includes(w));
        if (addWants.length) fill.wants = [...open.wants, ...addWants];
        await tx.lead.update({
          where: { id: open.id },
          data: { ...fill, repeatCount: { increment: 1 }, lastActivity: new Date() },
        });
        await tx.leadEvent.create({
          data: {
            leadId: open.id,
            kind: "repeat",
            source: input.source,
            text: [`Repeat contact via ${leadSourceLabel(input.source)}`, message].filter(Boolean).join("\n"),
            userId,
            createdAt: receivedAt,
          },
        });
        return { leadId: open.id, result: "merged" as const };
      }

      const previous = phoneKey
        ? await tx.lead.findFirst({ where: { phoneKey, deletedAt: null, status: "lost" }, orderBy: { lastActivity: "desc" }, select: { id: true } })
        : email
          ? await tx.lead.findFirst({ where: { email, deletedAt: null, status: "lost" }, orderBy: { lastActivity: "desc" }, select: { id: true } })
          : null;

      const lead = await tx.lead.create({
        data: {
          source: input.source,
          name,
          phone,
          phoneKey,
          email,
          area,
          wants,
          message,
          receivedAt,
          statusAt: receivedAt,
          ownerId: await defaultLeadOwnerId(),
          previousLeadId: previous?.id ?? null,
          lastActivity: new Date(),
        },
        select: { id: true },
      });
      await tx.leadEvent.create({
        data: {
          leadId: lead.id,
          kind: "created",
          toStatus: "new",
          source: input.source,
          text: previous ? `New lead via ${leadSourceLabel(input.source)} (returned after a Lost lead)` : `New lead via ${leadSourceLabel(input.source)}`,
          userId,
          createdAt: receivedAt,
        },
      });
      return { leadId: lead.id, result: "created" as const };
    },
    // Serializable so two submissions with the same number can't both create a lead.
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/** Retry wrapper: a serialization conflict (two at once) is retried and then merges. */
export async function intakeLeadWithRetry(input: LeadInput, opts: { userId?: string | null } = {}): Promise<IntakeResult> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await intakeLead(input, opts);
    } catch (e) {
      const conflict = e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2034" || e.code === "40001");
      if (!conflict || attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, 50 + Math.random() * 150));
    }
  }
}

export type LeadPatch = {
  status?: LeadStatus;
  ownerId?: string | null;
  lostReason?: string;
  name?: string;
  phone?: string;
  email?: string;
  area?: string;
  wants?: string[];
  message?: string;
  receivedAt?: Date;
};

/** Field / status / owner change with a history line for each. */
export async function updateLead(id: string, patch: LeadPatch, user: { id: string }) {
  const cur = await prisma.lead.findFirst({ where: { id, deletedAt: null } });
  if (!cur) return null;
  const data: Prisma.LeadUpdateInput = {};
  const events: Prisma.LeadEventCreateManyInput[] = [];
  const now = new Date();

  if (patch.status && patch.status !== cur.status) {
    data.status = patch.status;
    data.statusAt = now;
    events.push({ leadId: id, kind: "status", fromStatus: cur.status, toStatus: patch.status, userId: user.id, createdAt: now,
      text: `${leadStatusLabel(cur.status)} → ${leadStatusLabel(patch.status)}` });
    if (patch.status !== "lost" && cur.lostReason && patch.lostReason === undefined) data.lostReason = "";
  }
  if (patch.lostReason !== undefined && patch.lostReason !== cur.lostReason) {
    data.lostReason = patch.lostReason;
    if (patch.lostReason) events.push({ leadId: id, kind: "field", userId: user.id, createdAt: now, text: `Lost reason: ${leadLostReasonLabel(patch.lostReason)}` });
  }
  if (patch.ownerId !== undefined && patch.ownerId !== cur.ownerId) {
    let ownerName = "nobody";
    if (patch.ownerId) {
      const u = await prisma.user.findFirst({ where: { id: patch.ownerId, status: "active" }, select: { name: true } });
      if (!u) throw new LeadInputError("Unknown user");
      ownerName = u.name;
    }
    data.ownerId = patch.ownerId;
    events.push({ leadId: id, kind: "owner", userId: user.id, createdAt: now, text: `Owner: ${ownerName}` });
  }
  const changed: string[] = [];
  const setText = (k: "name" | "email" | "area" | "message", label: string, max: number, lower = false) => {
    if (patch[k] === undefined) return;
    let v = clean(patch[k], max);
    if (lower) v = v.toLowerCase();
    if (v !== cur[k]) { data[k] = v; changed.push(label); }
  };
  setText("name", "name", 120);
  setText("email", "email", 160, true);
  setText("area", "area", 120);
  setText("message", "message", 4000);
  if (patch.phone !== undefined) {
    const phone = normalizeLeadPhone(clean(patch.phone, 30));
    if (phone !== cur.phone) { data.phone = phone; data.phoneKey = leadPhoneKey(phone); changed.push("phone"); }
  }
  if (patch.wants !== undefined) {
    const w = [...new Set(patch.wants)];
    if (w.join() !== cur.wants.join()) { data.wants = w; changed.push(`what they want (${w.map(leadWantLabel).join(", ") || "none"})`); }
  }
  if (patch.receivedAt && patch.receivedAt.getTime() !== cur.receivedAt.getTime()) { data.receivedAt = patch.receivedAt; changed.push("received at"); }
  if (changed.length) events.push({ leadId: id, kind: "field", userId: user.id, createdAt: now, text: `Edited ${changed.join(", ")}` });

  if (!events.length && !Object.keys(data).length) return cur;
  await prisma.$transaction([
    prisma.lead.update({ where: { id }, data: { ...data, lastActivity: now } }),
    ...(events.length ? [prisma.leadEvent.createMany({ data: events })] : []),
  ]);
  return prisma.lead.findUnique({ where: { id } });
}

export class LeadInputError extends Error {}

/** Advance paid → a normal Tickets customer (first stage), linked both ways via Lead.customerId. */
export async function moveLeadToTicket(id: string, user: { id: string; role: string; name: string }) {
  const lead = await prisma.lead.findFirst({ where: { id, deletedAt: null } });
  if (!lead) return { error: "Not found", status: 404 } as const;
  if (lead.customerId) return { customerId: lead.customerId, already: true } as const;
  const isAdmin = user.role === "super-admin" || user.role === "admin";
  if (lead.status !== "advance-paid" && !isAdmin) {
    return { error: "Only leads at Advance paid can move to Tickets", status: 409 } as const;
  }
  const events = await prisma.leadEvent.findMany({ where: { leadId: id }, orderBy: { createdAt: "asc" } });

  const customerId = await prisma.$transaction(async (tx) => {
    const name = lead.name || lead.phone || lead.email || "Lead";
    const [firstName, ...rest] = name.trim().split(/\s+/);
    const lastName = rest.join(" ");
    const max = await tx.customer.aggregate({ _max: { srNo: true } });
    const c = await tx.customer.create({
      data: {
        name,
        firstName: firstName ?? "",
        lastName,
        srNo: (max._max.srNo ?? 0) + 1,
        customerCode: `${firstName?.[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase(),
        mobile: lead.phone,
        email: lead.email,
        city: lead.area,
        stage: "upcoming-inquiry",
        createdById: user.id,
      },
      select: { id: true },
    });
    await tx.message.create({ data: { customerId: c.id, kind: "system", senderId: null, text: ticketSummary(lead, events) } });
    await tx.lead.update({ where: { id }, data: { customerId: c.id, lastActivity: new Date() } });
    await tx.leadEvent.create({ data: { leadId: id, kind: "moved-to-ticket", userId: user.id, text: `Moved to Tickets by ${user.name}` } });
    return c.id;
  });
  return { customerId, already: false } as const;
}

const ist = (d: Date) =>
  d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

function ticketSummary(lead: Lead, events: LeadEvent[]): string {
  return [
    "From Leads",
    `Source: ${leadSourceLabel(lead.source)} · received ${ist(lead.receivedAt)}`,
    lead.phone && `Phone: ${lead.phone}`,
    lead.email && `Email: ${lead.email}`,
    lead.area && `Area: ${lead.area}`,
    lead.wants.length > 0 && `Wants: ${lead.wants.map(leadWantLabel).join(", ")}`,
    lead.message && `Message: ${lead.message}`,
    lead.repeatCount > 0 && `Contacted us ${lead.repeatCount + 1} times`,
    `History: ${events.filter((e) => e.kind === "status").map((e) => `${leadStatusLabel(e.toStatus)} ${ist(e.createdAt)}`).join(" · ") || "—"}`,
  ].filter(Boolean).join("\n");
}

export async function logIntake(entry: { route: string; keyId?: string | null; status: number; outcome: string; leadId?: string | null }) {
  try {
    await prisma.leadIntakeLog.create({ data: { route: entry.route, keyId: entry.keyId ?? null, status: entry.status, outcome: entry.outcome, leadId: entry.leadId ?? null } });
  } catch {
    /* logging must never break intake */
  }
}

/** L7 Reports: the created / repeat / status history of every live lead, with the lead's source. */
export async function leadReportEvents(): Promise<ReportEvent[]> {
  const rows = await prisma.leadEvent.findMany({
    where: { kind: { in: ["created", "repeat", "status"] }, lead: { deletedAt: null } },
    select: { leadId: true, kind: true, toStatus: true, source: true, createdAt: true, lead: { select: { source: true } } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((r) => ({ leadId: r.leadId, kind: r.kind, toStatus: r.toStatus, source: r.source, leadSource: r.lead.source, createdAt: r.createdAt }));
}
