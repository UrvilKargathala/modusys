import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { PrismaClient } from "@prisma/client";
import { DRAWING_RULES, draftSchema, type Draft, type ImportLists } from "@shared/drawing-import";

export const DRAWING_MODEL = "claude-opus-5-5";

export async function loadImportLists(db: PrismaClient): Promise<ImportLists> {
  const [unitTypes, items, prices] = await Promise.all([
    db.unitType.findMany({ where: { deleted: false, active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.materialItem.findMany({ where: { deleted: false }, select: { id: true, name: true, category: true } }),
    db.furniturePriceItem.findMany({
      where: { deleted: false, variantId: { not: "" } },
      select: { variantId: true, thicknessId: true, externalColourId: true },
    }),
  ]);
  const nameOf = new Map(items.map((i) => [i.id, i.name.trim()]));
  const category = (c: string) => items.filter((i) => i.category === c).map((i) => ({ id: i.id, name: i.name.trim() }));
  return {
    unitTypes: unitTypes.map((u) => ({ id: u.id, name: u.name.trim() })),
    productTypes: category("product-type"),
    cabinetDescriptions: category("raw-material-description"),
    handles: category("handle-type"),
    hinges: category("hinges-type"),
    tandemDrawerTypes: category("tandem-drawer-type"),
    spaces: category("space"),
    variants: prices.map((p) => ({
      variantId: p.variantId,
      thickness: nameOf.get(p.thicknessId) ?? "",
      externalColour: nameOf.get(p.externalColourId) ?? "",
    })),
  };
}

export async function readDrawing(pdf: Buffer, lists: ImportLists, client = new Anthropic()) {
  const started = Date.now();
  const schema = draftSchema(lists);
  const stream = client.beta.messages.stream({
    model: DRAWING_MODEL,
    max_tokens: 32000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: betaZodOutputFormat(schema) },
    system: DRAWING_RULES,
    messages: [
      {
        role: "user",
        content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") } },
          { type: "text", text: "List the units in this drawing." },
        ],
      },
    ],
  });
  const message = await stream.finalMessage();
  if (message.stop_reason === "refusal") {
    throw new Error(`Claude declined to read this drawing (${message.stop_details?.category ?? "no reason given"})`);
  }
  if (message.stop_reason === "max_tokens") throw new Error("The answer for this drawing was cut off; try again");
  const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  const draft: Draft = schema.parse(JSON.parse(text));
  return { draft, usage: message.usage, model: message.model, ms: Date.now() - started };
}
