"use client";

import { quoteNoOf, useQuoteNo } from "@/lib/quotes/quote-no";
import { Fragment, use, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Printer, Download } from "lucide-react";
import { useQuotes } from "@/lib/store/quotes-store";
import { useCustomers } from "@/lib/store/customers-store";
import { useArchitects } from "@/lib/store/architects-store";
import { useUnitTypes } from "@/lib/store/unit-type-store";
import { useCabinetTypes } from "@/lib/store/cabinet-type-store";
import { useFurniturePriceItems, useHardwarePriceItems } from "@/lib/store/pricing-list-store";
import { useMaterialItems } from "@/lib/store/material-spec-store";
import { useQuoteTemplateSettings } from "@/lib/store/quote-template-store";
import { applyPdfColours } from "@/lib/layout/palette";
import { quoteRawTotal, quoteWaterfall, unitTotal, evaluateFormula, carcassUnitFor } from "@/lib/quotes/quote-pricing";
import { mainShutterFinish, printedShutterFinishes, variantOfFinish } from "@/lib/quotes/shutter-finishes";
import { fullName } from "@shared/models/architect";
import type { MaterialItem } from "@shared/models/material";
import type { FurnitureLineItem, UnitTypeHardware } from "@shared/models/unit-type";
import type { QuoteUnit } from "@shared/models/quote";
import { AuthGuard } from "@/components/layout/auth-guard";

function formatInr(value: number) {
  return value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(d: string) {
  if (!d) return "—";
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime()) ? d : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function numFont(text: string) {
  const parts = text.split(/(\d[\d,.%]*%?)/g);
  return parts.map((part, i) =>
    /\d/.test(part) ? <span key={i} className="font-number">{part}</span> : part
  );
}

function nameOf(items: MaterialItem[], id?: string) {
  return items.find((i) => i.id === id)?.name || "—";
}

function descOf(items: MaterialItem[], id?: string) {
  const item = items.find((i) => i.id === id);
  return item?.description || item?.name || "—";
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="pdf-border border-b pb-1.5">
      <h2 className="pdf-cream pdf-heading font-heading text-xs font-semibold uppercase tracking-wide">{children}</h2>
    </div>
  );
}

function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="125 435 1035 390" className={`pdf-svg w-auto self-start ${className ?? "h-8"}`} aria-hidden="true">
      <rect x="125" y="443" width="240" height="45" fill="currentColor" />
      <rect x="232" y="443" width="45" height="375" fill="currentColor" />
      <rect x="232" y="565" width="628" height="45" fill="currentColor" />
      <rect x="895" y="565" width="35" height="45" fill="currentColor" />
      <rect x="960" y="565" width="35" height="45" fill="currentColor" />
      <rect x="1020" y="565" width="45" height="255" fill="currentColor" />
      <rect x="1020" y="565" width="140" height="45" fill="currentColor" />
      <path
        d="M1020 565 C1020 480 1060 460 1100 450 L1155 438 L1148 480 L1110 490 C1085 496 1065 508 1065 545 L1065 565 Z"
        fill="currentColor"
      />
    </svg>
  );
}

function Field({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex gap-2 leading-relaxed">
      <span className="pdf-cream-dim w-28 shrink-0 font-bold tracking-wide">{label}</span>
      <span className="pdf-cream">{value}</span>
    </div>
  );
}

type DetailRow = {
  brand: string;
  product: string;
  description: string;
  width: number | string;
  depth: number | string;
  height: number | string;
  qty: number | string;
  unit: string;
  highlight?: boolean;
};

function QuotePdfPageContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const quotes = useQuotes();
  const customers = useCustomers();
  const architects = useArchitects();
  const unitTypes = useUnitTypes();
  const cabinetTypes = useCabinetTypes();
  const furnitureItems = useFurniturePriceItems();
  const hardwareItems = useHardwarePriceItems();
  const settings = useQuoteTemplateSettings();
  const searchParams = useSearchParams();
  const isDownload = searchParams.get("download") === "1";
  const isUnitWise = searchParams.get("view") === "unit-wise";
  const isUnitDetails = searchParams.get("view") === "unit-details";
  const isSpacePricing = searchParams.get("view") === "space-pricing";
  const isSpaceDetails = searchParams.get("view") === "space-details";
  const isSpaceSummary = searchParams.get("view") === "space-summary";
  const isFullDescription = searchParams.get("desc") === "full";
  const [printed, setPrinted] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => { applyPdfColours(); }, []);

  const pdfFileName = () => {
    const base = (customer?.name || (quote && quoteNoOf(quote)) || "quote").replace(/[\\/:*?"<>|]/g, "").trim() || "quote";
    return isUnitWise ? `${base} - Unit Wise` : isUnitDetails ? `${base} - Unit Wise Details` : isSpacePricing ? `${base} - Space Wise Pricing` : isSpaceDetails ? `${base} - Space Wise Details` : isSpaceSummary ? `${base} - Space Details Summary` : isFullDescription ? `${base} - With Description` : base;
  };

  const printWithFilename = () => {
    const origTitle = document.title;
    document.title = pdfFileName();
    const restoreTitle = () => { document.title = origTitle; };
    window.addEventListener("afterprint", restoreTitle, { once: true });
    window.print();
    setTimeout(restoreTitle, 2000);
  };

  const handleDownload = async () => {
    if (downloading || !sheetRef.current) return;
    const fileName = pdfFileName();

    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (!isMobile) {
      printWithFilename();
      return;
    }

    setDownloading(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      const el = sheetRef.current;
      const origW = el.style.width;
      const origMaxW = el.style.maxWidth;
      const origOverflow = el.style.overflow;
      el.style.width = "960px";
      el.style.maxWidth = "960px";
      el.style.overflow = "visible";

      let protectedRects: { top: number; bottom: number }[] = [];
      const canvas = await html2canvas(el, {
        scale: 1.5,
        useCORS: true,
        logging: false,
        windowWidth: 960,
        onclone: (_doc, clonedEl) => {
          const rectsTop = clonedEl.getBoundingClientRect().top;
          protectedRects = Array.from(clonedEl.querySelectorAll("tr, li"))
            .map((node) => {
              const r = (node as HTMLElement).getBoundingClientRect();
              return { top: r.top - rectsTop, bottom: r.bottom - rectsTop };
            })
            .filter((r) => r.bottom > r.top);
        },
      });

      el.style.width = origW;
      el.style.maxWidth = origMaxW;
      el.style.overflow = origOverflow;

      const imgW = canvas.width;
      const imgH = canvas.height;
      const pdfW = 210;
      const pdfH = 297;
      const ratio = pdfW / imgW;
      const topMarginMm = 6;
      const fullPageHeightPx = pdfH / ratio;
      const continuedPageHeightPx = (pdfH - topMarginMm) / ratio;

      const cuts: number[] = [];
      let cursor = 0;
      while (cursor < imgH) {
        const capacity = cuts.length === 0 ? fullPageHeightPx : continuedPageHeightPx;
        let cut = Math.min(cursor + capacity, imgH);
        const straddling = protectedRects.find((r) => r.top < cut && r.bottom > cut);
        if (straddling && straddling.top > cursor) cut = straddling.top;
        cuts.push(cut);
        cursor = cut;
      }

      const lastIsContinuation = cuts.length > 1;
      const lastContentMm = (cuts[cuts.length - 1] - (cuts[cuts.length - 2] ?? 0)) * ratio;
      const lastPageH = Math.min(pdfH, lastContentMm + (lastIsContinuation ? topMarginMm : 0));

      const sliceCanvas = document.createElement("canvas");
      const sliceCtx = sliceCanvas.getContext("2d");
      if (!sliceCtx) throw new Error("2D context unavailable for slicing");

      const pdf = new jsPDF("p", "mm", cuts.length === 1 ? [pdfW, lastPageH] : "a4");
      let prevCut = 0;
      cuts.forEach((cut, i) => {
        const isLast = i === cuts.length - 1;
        const isFirst = i === 0;
        const sliceStart = Math.round(prevCut);
        const sliceEnd = Math.round(cut);
        const sliceHeightPx = sliceEnd - sliceStart;
        if (sliceHeightPx <= 0) { prevCut = cut; return; }

        sliceCanvas.width = imgW;
        sliceCanvas.height = sliceHeightPx;
        sliceCtx.clearRect(0, 0, imgW, sliceHeightPx);
        sliceCtx.drawImage(canvas, 0, sliceStart, imgW, sliceHeightPx, 0, 0, imgW, sliceHeightPx);
        const sliceUrl = sliceCanvas.toDataURL("image/jpeg", 0.92);

        if (!isFirst) pdf.addPage(isLast ? [pdfW, lastPageH] : "a4");
        const topOffset = isFirst ? 0 : topMarginMm;
        pdf.addImage(sliceUrl, "JPEG", 0, topOffset, pdfW, sliceHeightPx * ratio);
        prevCut = cut;
      });
      pdf.save(`${fileName}.pdf`);
    } catch (e) {
      console.error("PDF generation failed", e);
    } finally {
      setDownloading(false);
    }
  };

  const productTypes = useMaterialItems("product-type");
  const quoteNo = useQuoteNo();
  const handleTypes = useMaterialItems("handle-type");
  const hingesTypes = useMaterialItems("hinges-type");
  const tandemDrawerTypes = useMaterialItems("tandem-drawer-type");
  const externalColours = useMaterialItems("external-colour");
  const thicknesses = useMaterialItems("thickness");
  const rawMaterialDescriptions = useMaterialItems("raw-material-description");
  const clientResponsibilities = useMaterialItems("client-responsibility");
  const furnitureComponents = useMaterialItems("furniture-component");
  const levelTypes = useMaterialItems("level-type");
  const secondaryLevelTypeId = levelTypes.find((l) => l.name === "Secondary")?.id;
  const brands = useMaterialItems("brand");
  const hardwareCategories = useMaterialItems("category");
  const unitOfMeasures = useMaterialItems("unit");
  const spaces = useMaterialItems("space");

  const quote = quotes.find((q) => q.id === id);

  useEffect(() => {
    if (quote && !printed && !isDownload) {
      setPrinted(true);
      const t = setTimeout(() => window.print(), 300);
      return () => clearTimeout(t);
    }
  }, [quote, printed, isDownload]);

  if (!quote) {
    return <p className="p-6 text-sm font-body text-grey-400">Loading quote…</p>;
  }

  const customer = quote.customerId ? customers.find((c) => c.id === quote.customerId) : null;
  const architect = quote.architectId ? architects.find((a) => a.id === quote.architectId) : null;
  const rawTotal = quoteRawTotal(quote.units, furnitureItems, hardwareItems);
  const waterfall = quoteWaterfall(
    rawTotal,
    quote.markupMultiplier,
    quote.specialDiscountPct,
    quote.installationFreightIncluded,
    quote.installationFreightCost
  );
  const { branding, layout, banking, signature, notes, terms, paymentTerms } = settings;
  const shutterVariantDescription = variantOfFinish(furnitureItems, mainShutterFinish(quote))?.description?.trim();
  const extraFinishes = printedShutterFinishes(quote).map((f) => ({
    id: f.id,
    text: variantOfFinish(furnitureItems, f)?.description?.trim() || descOf(externalColours, f.externalColourId),
  }));

  const customerAddressLine = customer
    ? [customer.address, [customer.city, customer.state, customer.postcode].filter(Boolean).join(", ")].filter(Boolean).join(", ")
    : "—";

  const thicknessValue = (id?: string) => {
    const name = nameOf(thicknesses, id);
    if (name === "—") return "—";
    const n = name.match(/\d+(\.\d+)?/);
    return n ? Number(n[0]) : name;
  };

  function furnitureRow(item: FurnitureLineItem, dims: { width: number; depth: number; height: number }, colourAsDescription = false): DetailRow {
    const componentName = nameOf(furnitureComponents, item.componentTypeId);
    const w = Math.round(evaluateFormula(item.widthFormula, { W: dims.width, D: dims.depth, H: dims.height }));
    const h = Math.round(evaluateFormula(item.heightFormula, { W: dims.width, D: dims.depth, H: dims.height }));
    const priced = furnitureItems.find(
      (f) =>
        !f.deleted &&
        f.thicknessId === item.thicknessId &&
        f.rawMaterialTypeId === item.rawMaterialTypeId &&
        f.internalColourId === item.internalColourId &&
        f.externalColourId === item.externalColourId
    );
    const brandId = priced?.brandId || furnitureItems.find((f) => !f.deleted && f.brandId && f.externalColourId === item.externalColourId)?.brandId;
    const priceBrand = brandId ? nameOf(brands, brandId) : "—";
    return {
      brand: priceBrand !== "—" ? priceBrand : nameOf(externalColours, item.externalColourId),
      product: componentName,
      description: !colourAsDescription
        ? descOf(externalColours, item.externalColourId)
        : isFullDescription
          ? priced?.description?.trim() || descOf(externalColours, item.externalColourId)
          : nameOf(externalColours, item.externalColourId),
      width: w || "—",
      depth: colourAsDescription ? thicknessValue(item.thicknessId) : "—",
      height: h || "—",
      qty: item.qty,
      unit: "PCS",
    };
  }

  function hardwareRow(item: UnitTypeHardware, unit: QuoteUnit): DetailRow {
    const matched = hardwareItems.find((h) => h.id === item.hardwareItemId);
    const brandId = item.brandId ?? matched?.brandId;
    const categoryId = item.categoryId ?? matched?.categoryId;
    const qty = evaluateFormula(item.qtyFormula, { W: unit.width, D: unit.depth, H: unit.height });
    return {
      brand: nameOf(brands, brandId),
      product: nameOf(hardwareCategories, categoryId),
      description: item.description ?? matched?.description ?? "—",
      width: "—",
      depth: "—",
      height: "—",
      qty: Number.isFinite(qty) && qty > 0 ? qty : item.qtyFormula,
      unit: nameOf(unitOfMeasures, matched?.unitId),
    };
  }

  const isSecondary = (levelTypeId?: string) => levelTypeId === secondaryLevelTypeId;
  const cabinetGroups = quote.units.map((unit, unitIdx) => {
    const index = String(unitIdx + 1);
    const unitType = unitTypes.find((t) => t.id === unit.unitTypeId);
    const firstCabinet = unit.cabinets[0];
    const firstCabinetType = firstCabinet
      ? cabinetTypes.find((c) => c.id === firstCabinet.cabinetTypeId)
      : undefined;
    const spaceName = spaces.find((s) => s.id === unit.spaceId)?.name;
    const baseLabel = unitType?.name ?? firstCabinetType?.name ?? "Unit";
    const label = spaceName ? `${baseLabel} (${spaceName})` : baseLabel;
    const headerRow: DetailRow = {
      brand: firstCabinetType ? nameOf(brands, firstCabinetType.brandId) : "—",
      product: label,
      description: "",
      width: unit.width,
      depth: unit.depth,
      height: unit.height,
      qty: unit.qty,
      unit: "SET",
      highlight: true,
    };
    const carcassRows: DetailRow[] = unit.cabinets.flatMap((cabinet) => {
      const cabinetType = cabinetTypes.find((c) => c.id === cabinet.cabinetTypeId);
      if (!cabinetType) return [];
      const carcassUnit = carcassUnitFor(cabinet, unit);
      return {
        brand: nameOf(brands, cabinetType.brandId),
        product: cabinetType.name,
        description: isFullDescription
          ? cabinetType.description?.trim() || cabinetType.shortDescription?.trim() || "—"
          : cabinetType.shortDescription?.trim() || cabinetType.description || "—",
        width: carcassUnit.width,
        depth: carcassUnit.depth,
        height: carcassUnit.height,
        qty: carcassUnit.qty,
        unit: "PCS",
      };
    });
    const externalFinishRows: DetailRow[] = unit.cabinets.flatMap((cabinet) =>
      cabinet.externalFinishes.filter((i) => !isSecondary(i.levelTypeId)).map((i) => furnitureRow(i, unit, true))
    );
    const panelRows: DetailRow[] = unit.cabinets.flatMap((cabinet) =>
      cabinet.panels.filter((i) => !isSecondary(i.levelTypeId)).map((i) => furnitureRow(i, unit, true))
    );
    const hardwareRows: DetailRow[] = unit.cabinets.flatMap((cabinet) =>
      cabinet.hardware.filter((i) => !isSecondary(i.levelTypeId)).map((i) => hardwareRow(i, unit))
    );
    const rows: DetailRow[] = [...carcassRows, ...externalFinishRows, ...panelRows, ...hardwareRows];
    return { index, headerRow, rows, cost: unitTotal(unit, furnitureItems, hardwareItems), qty: Math.max(1, unit.qty || 1), spaceName: spaceName ?? "", unitLabel: baseLabel };
  });

  const spaceGroups = (() => {
    const bySpace = new Map<string, typeof cabinetGroups>();
    for (const g of cabinetGroups) bySpace.set(g.spaceName, [...(bySpace.get(g.spaceName) ?? []), g]);
    return [...bySpace.entries()]
      .sort((a, b) => Number(a[0] === "") - Number(b[0] === ""))
      .map(([name, groups]) => ({ name: name || "No Space", groups, cost: groups.reduce((sum, g) => sum + g.cost, 0) }));
  })();

  return (
    <div data-pdf-ready="true" className="flex min-h-screen flex-col items-center gap-4 overflow-x-hidden bg-grey-100 p-6 print:bg-white print:p-0">
      <button
        type="button"
        disabled={downloading}
        onClick={isDownload ? handleDownload : printWithFilename}
        className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-body font-medium text-white shadow-sm disabled:opacity-60 print:hidden"
      >
        {isDownload ? <Download className="h-4 w-4" /> : <Printer className="h-4 w-4" />}
        {isDownload ? (downloading ? "Preparing PDF…" : "Download as PDF") : "Print / Save as PDF"}
      </button>

      <div ref={sheetRef} className={`quote-pdf-sheet w-full max-w-[960px] rounded-sm p-10 font-body text-[13px] shadow-sm print:max-w-none print:rounded-none print:shadow-none${isDownload ? "" : " pdf-print-mode"}`}>
        <div className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-start sm:justify-between sm:gap-0">
          <div className="flex flex-col gap-1.5">
            <BrandMark className="h-10" />
            <span className="pdf-cream-muted pdf-heading text-[11px] font-bold">{branding.tagline}</span>
            <span className="pdf-cream pdf-heading font-heading text-[14px] font-bold">{branding.companyName}</span>
            <span className="pdf-cream-muted text-[11px] font-bold">{numFont(branding.address)}</span>
            {branding.addressLine2 && (
              <span className="pdf-cream-muted text-[11px] font-bold">{numFont(branding.addressLine2)}</span>
            )}
            <span className="pdf-cream-muted text-[11px] font-bold">
              Email: {branding.email} | Tel: <span className="font-number">{branding.phone}</span>
            </span>
          </div>
          <div className="flex w-full shrink-0 flex-col gap-1.5 text-[13px] sm:w-80 sm:pt-[46px]">
            {branding.logoDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={branding.logoDataUrl} alt="" className="ml-auto h-12 w-24 object-contain" />
            )}
            <Field label="Quote No" value={<span className="font-number">{quoteNo(quote)}</span>} />
            <Field label="Quote Date" value={<span className="font-number">{formatDate(quote.date)}</span>} />
            <Field label="Revision" value={<span className="font-number">{quote.revision}</span>} />
            <div className="pdf-border mt-1.5 border-t pt-1.5">
              <span className="pdf-cream pdf-heading font-heading text-xs font-semibold uppercase tracking-wide">
                Client Details
              </span>
            </div>
            <Field label="Client Name" value={customer?.name ?? "—"} />
            <Field label="Address" value={customerAddressLine} />
            <Field label="Architect Name" value={architect ? fullName(architect) : "—"} />
            {architect?.company && (
              <div className="flex gap-2 leading-relaxed">
                <span className="w-28 shrink-0" />
                <span className="pdf-cream">{architect.company}</span>
              </div>
            )}
          </div>
        </div>

        {isUnitWise ? (
          <>
        <SectionLabel>Unit Wise Pricing</SectionLabel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] table-fixed border-collapse text-[11px] print:min-w-0">
            <colgroup>
              <col style={{ width: "6%" }} />
              <col style={{ width: "32%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "6%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "15%" }} />
            </colgroup>
            <thead>
              <tr className="pdf-cream-dim text-left">
                <th className="px-2.5 py-2 font-bold">No</th>
                <th className="px-2.5 py-2 font-bold">Unit</th>
                <th className="px-1 py-2 text-right font-bold">Width</th>
                <th className="px-1 py-2 text-right font-bold">Depth</th>
                <th className="px-1 py-2 text-right font-bold">Height</th>
                <th className="px-2.5 py-2 text-right font-bold">Qty</th>
                <th className="px-2.5 py-2 text-right font-bold">Price (each)</th>
                <th className="px-2.5 py-2 text-right font-bold">Amount</th>
              </tr>
            </thead>
            <tbody className="leading-snug">
              {cabinetGroups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="pdf-cream-dim py-3 text-center">
                    No units added to this quote.
                  </td>
                </tr>
              ) : (
                cabinetGroups.map((group) => {
                  const amount = group.cost * quote.markupMultiplier;
                  return (
                    <tr key={group.index} className="pdf-cream pdf-border break-inside-avoid-page border-t">
                      <td className="whitespace-nowrap px-2.5 py-2 font-number">{group.index}</td>
                      <td className="px-2.5 py-2 font-semibold">{group.headerRow.product}</td>
                      <td className="whitespace-nowrap px-1 py-2 text-right font-number">{group.headerRow.width}</td>
                      <td className="whitespace-nowrap px-1 py-2 text-right font-number">{group.headerRow.depth}</td>
                      <td className="whitespace-nowrap px-1 py-2 text-right font-number">{group.headerRow.height}</td>
                      <td className="whitespace-nowrap px-2.5 py-2 text-right font-number">{group.qty}</td>
                      <td className="whitespace-nowrap px-2.5 py-2 text-right font-number">{formatInr(amount / group.qty)}</td>
                      <td className="whitespace-nowrap px-2.5 py-2 text-right font-number font-semibold">{formatInr(amount)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
          </>
        ) : isSpacePricing ? (
          <>
        <SectionLabel>Space Wise Pricing</SectionLabel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] table-fixed border-collapse text-[11px] print:min-w-0">
            <colgroup>
              {[6, 16, 29, 9, 9, 9, 6, 16].map((w, i) => (
                <col key={i} style={{ width: `${w}%` }} />
              ))}
            </colgroup>
            <thead>
              <tr className="pdf-cream-dim text-left">
                <th className="px-2.5 py-2 font-bold">No</th>
                <th className="px-2.5 py-2 font-bold">Space</th>
                <th className="px-2.5 py-2 font-bold">Unit</th>
                <th className="px-1 py-2 text-right font-bold">Width</th>
                <th className="px-1 py-2 text-right font-bold">Depth</th>
                <th className="px-1 py-2 text-right font-bold">Height</th>
                <th className="px-2.5 py-2 text-right font-bold">Qty</th>
                <th className="px-2.5 py-2 text-right font-bold">Amount</th>
              </tr>
            </thead>
            <tbody className="leading-snug">
              {spaceGroups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="pdf-cream-dim py-3 text-center">
                    No units added to this quote.
                  </td>
                </tr>
              ) : (
                spaceGroups.map((space, si) => (
                  <Fragment key={space.name}>
                    <tr className="pdf-cream pdf-heading pdf-border break-inside-avoid-page border-t font-semibold">
                      <td className="whitespace-nowrap px-2.5 py-2 font-number">{si + 1}</td>
                      <td className="px-2.5 py-2">{space.name}</td>
                      <td className="pdf-cream-dim px-2.5 py-2 font-normal">
                        <span className="font-number">{space.groups.length}</span> {space.groups.length === 1 ? "unit" : "units"}
                      </td>
                      <td colSpan={4} />
                      <td className="whitespace-nowrap px-2.5 py-2 text-right font-number">{formatInr(space.cost * quote.markupMultiplier)}</td>
                    </tr>
                    {space.groups.map((group, ui) => {
                      const amount = group.cost * quote.markupMultiplier;
                      return (
                        <tr key={group.index} className="pdf-cream break-inside-avoid-page">
                          <td className="whitespace-nowrap px-2.5 py-1.5 font-number">{si + 1}.{ui + 1}</td>
                          <td className="px-2.5 py-1.5" />
                          <td className="px-2.5 py-1.5">{group.unitLabel}</td>
                          <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.width}</td>
                          <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.depth}</td>
                          <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.height}</td>
                          <td className="whitespace-nowrap px-2.5 py-1.5 text-right font-number">{group.qty}</td>
                          <td className="whitespace-nowrap px-2.5 py-1.5 text-right font-number">{formatInr(amount)}</td>
                        </tr>
                      );
                    })}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
          </>
        ) : isSpaceDetails || isSpaceSummary ? (
          <>
        <SectionLabel>{isSpaceSummary ? "Space Details Summary" : "Space Wise Details"}</SectionLabel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] table-fixed border-collapse text-[11px] print:min-w-0">
            <colgroup>
              {(isSpaceSummary ? [5, 11, 9, 16, 32, 5, 7, 5, 5, 5] : [5, 11, 9, 16, 21, 5, 7, 5, 5, 5, 11]).map((w, i) => (
                <col key={i} style={{ width: `${w}%` }} />
              ))}
            </colgroup>
            <thead>
              <tr className="pdf-cream-dim text-left">
                <th className="px-2.5 py-2 font-bold">No</th>
                <th className="px-2.5 py-2 font-bold">Space</th>
                <th className="px-2.5 py-2 font-bold">Brand</th>
                <th className="px-2.5 py-2 font-bold">Product</th>
                <th className="px-2.5 py-2 font-bold">Material Description</th>
                <th className="px-1 py-2 text-right font-bold">Width</th>
                <th className="px-1 py-2 text-right text-[10px] font-bold leading-tight">Depth/<br />Thickness</th>
                <th className="px-1 py-2 text-right font-bold">Height</th>
                <th className="px-2.5 py-2 text-right font-bold">Qty</th>
                <th className="px-2.5 py-2 font-bold">Unit</th>
                {!isSpaceSummary && <th className="px-2.5 py-2 text-right font-bold">Amount</th>}
              </tr>
            </thead>
            <tbody className="leading-snug">
              {spaceGroups.length === 0 ? (
                <tr>
                  <td colSpan={isSpaceSummary ? 10 : 11} className="pdf-cream-dim py-3 text-center">
                    No units added to this quote.
                  </td>
                </tr>
              ) : (
                spaceGroups.map((space, si) => (
                  <Fragment key={space.name}>
                    <tr className="pdf-cream pdf-heading pdf-border break-inside-avoid-page border-t font-semibold">
                      <td className="whitespace-nowrap px-2.5 py-2 font-number">{si + 1}</td>
                      <td className="px-2.5 py-2">{space.name}</td>
                      <td colSpan={8} className="pdf-cream-dim px-2.5 py-2 font-normal">
                        <span className="font-number">{space.groups.length}</span> {space.groups.length === 1 ? "unit" : "units"}
                      </td>
                      {!isSpaceSummary && <td className="whitespace-nowrap px-2.5 py-2 text-right font-number">{formatInr(space.cost * quote.markupMultiplier)}</td>}
                    </tr>
                    {space.groups.map((group, ui) => (
                      <Fragment key={group.index}>
                        <tr className="pdf-cream pdf-heading pdf-border break-inside-avoid-page border-t font-semibold">
                          <td className="whitespace-nowrap px-2.5 py-1.5 font-number">{si + 1}.{ui + 1}</td>
                          <td className="px-2.5 py-1.5" />
                          <td className="whitespace-nowrap px-2.5 py-1.5">{group.headerRow.brand}</td>
                          <td colSpan={2} className="px-2.5 py-1.5">{group.unitLabel}</td>
                          <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.width}</td>
                          <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.depth}</td>
                          <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.height}</td>
                          <td className="whitespace-nowrap px-2.5 py-1.5 text-right font-number">{group.headerRow.qty}</td>
                          <td className="whitespace-nowrap px-2.5 py-1.5">{group.headerRow.unit}</td>
                          {!isSpaceSummary && <td className="px-2.5 py-1.5" />}
                        </tr>
                        {group.rows.map((row, i) => (
                          <tr key={`${group.index}-${i}`} className="pdf-cream-body break-inside-avoid-page">
                            <td className="px-2.5 py-1" />
                            <td className="px-2.5 py-1" />
                            <td className="px-2.5 py-1">{row.brand}</td>
                            <td className="px-2.5 py-1">{row.product}</td>
                            <td className="px-2.5 py-1">{row.description}</td>
                            <td className="whitespace-nowrap px-1 py-1 text-right font-number">{row.width}</td>
                            <td className="whitespace-nowrap px-1 py-1 text-right font-number">{row.depth}</td>
                            <td className="whitespace-nowrap px-1 py-1 text-right font-number">{row.height}</td>
                            <td className="whitespace-nowrap px-2.5 py-1 text-right font-number">{row.qty}</td>
                            <td className="whitespace-nowrap px-2.5 py-1">{row.unit}</td>
                            {!isSpaceSummary && <td className="px-2.5 py-1" />}
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
          </>
        ) : (
          <>
        {!isUnitDetails && (
          <>
        <SectionLabel>Material Specification</SectionLabel>
        <div className="flex flex-col gap-1.5 p-3 pt-2 text-[11px]">
          <Field label="Product Type" value={numFont([nameOf(productTypes, quote.productTypeId), nameOf(externalColours, quote.shutterFinishId), nameOf(tandemDrawerTypes, quote.tandemDrawerTypeId)].filter((v) => v !== "—").join(" + "))} />
          <Field label="Cabinet Description" value={numFont(descOf(rawMaterialDescriptions, quote.materialDescriptionId))} />
          <Field label="External Finish" value={numFont(shutterVariantDescription || descOf(externalColours, quote.shutterFinishExternalColourId || quote.shutterFinishId))} />
          {extraFinishes.map((f, i) => (
            <Field key={f.id} label={numFont(`External Finish ${i + 2}`)} value={numFont(f.text)} />
          ))}
          <Field label="Tandem Runner" value={numFont(nameOf(tandemDrawerTypes, quote.tandemDrawerTypeId))} />
          <Field label="Hinges" value={numFont(descOf(hingesTypes, quote.hingesTypeId))} />
          <Field label="Handle" value={numFont(descOf(handleTypes, quote.handleTypeId))} />
        </div>
          </>
        )}

        <SectionLabel>Unit Details</SectionLabel>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] table-fixed border-collapse text-[11px] print:min-w-0">
          <colgroup>
            {(isUnitDetails ? [5, 10, 17, 26, 6, 7, 6, 6, 5, 12] : [5, 11, 20, 31, 6, 8, 6, 6, 7]).map((w, i) => (
              <col key={i} style={{ width: `${w}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr className="pdf-cream-dim text-left">
              <th className="overflow-hidden text-ellipsis whitespace-nowrap px-1.5 py-2 font-bold">No</th>
              <th className="overflow-hidden text-ellipsis whitespace-nowrap px-2.5 py-2 font-bold">Brand</th>
              <th className="overflow-hidden text-ellipsis whitespace-nowrap px-2.5 py-2 font-bold">Product</th>
              <th className="px-2.5 py-2 font-bold">Material Description</th>
              <th className="overflow-hidden text-ellipsis whitespace-nowrap px-1 py-2 text-right font-bold">Width</th>
              <th className="px-1 py-2 text-right text-[10px] font-bold leading-tight">Depth/<br />Thickness</th>
              <th className="overflow-hidden text-ellipsis whitespace-nowrap px-1 py-2 text-right font-bold">Height</th>
              <th className="overflow-hidden text-ellipsis whitespace-nowrap px-2.5 py-2 text-right font-bold">Qty</th>
              <th className="overflow-hidden text-ellipsis whitespace-nowrap px-2.5 py-2 font-bold">Unit</th>
              {isUnitDetails && <th className="px-2.5 py-2 text-right font-bold">Amount</th>}
            </tr>
          </thead>
          <tbody className="leading-snug">
            {cabinetGroups.length === 0 ? (
              <tr>
                <td colSpan={isUnitDetails ? 10 : 9} className="pdf-cream-dim py-3 text-center">
                  No units added to this quote.
                </td>
              </tr>
            ) : (
              cabinetGroups.map((group) => (
                <Fragment key={group.index}>
                  <tr key={`h-${group.index}`} className="pdf-cream pdf-heading pdf-border border-t font-semibold break-inside-avoid-page">
                    <td className="whitespace-nowrap px-2.5 py-1.5 font-number">{group.index}</td>
                    <td className="whitespace-nowrap px-2.5 py-1.5">{group.headerRow.brand}</td>
                    <td colSpan={2} className="px-2.5 py-1.5 overflow-hidden" style={{ maxHeight: "2.8em" }}>{group.headerRow.product}</td>
                    <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.width}</td>
                    <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.depth}</td>
                    <td className="whitespace-nowrap px-1 py-1.5 text-right font-number">{group.headerRow.height}</td>
                    <td className="whitespace-nowrap px-2.5 py-1.5 text-right font-number">{group.headerRow.qty}</td>
                    <td className="whitespace-nowrap px-2.5 py-1.5">{group.headerRow.unit}</td>
                    {isUnitDetails && (
                      <td className="whitespace-nowrap px-2.5 py-1.5 text-right font-number">{formatInr(group.cost * quote.markupMultiplier)}</td>
                    )}
                  </tr>
                  {group.rows.map((row, i) => (
                    <tr key={`${group.index}-${i}`} className="pdf-cream-body break-inside-avoid-page">
                      <td className="px-2.5 py-1" />
                      <td className="px-2.5 py-1">{row.brand}</td>
                      <td className="px-2.5 py-1">{row.product}</td>
                      <td className="px-2.5 py-1">{row.description}</td>
                      <td className="whitespace-nowrap px-1 py-1 text-right font-number">{row.width}</td>
                      <td className="whitespace-nowrap px-1 py-1 text-right font-number">{row.depth}</td>
                      <td className="whitespace-nowrap px-1 py-1 text-right font-number">{row.height}</td>
                      <td className="whitespace-nowrap px-2.5 py-1 text-right font-number">{row.qty}</td>
                      <td className="whitespace-nowrap px-2.5 py-1">{row.unit}</td>
                      {isUnitDetails && <td />}
                    </tr>
                  ))}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
        </div>
          </>
        )}

        <div className="pdf-border mt-2 border-t" />
        <div className="mt-3 flex flex-col items-end break-inside-avoid-page">
          <div className="w-full max-w-sm">
            <div className="pdf-border border-b pb-1.5">
              <h2 className="pdf-cream pdf-heading font-heading text-xs font-semibold uppercase tracking-wide">Pricing Summary</h2>
            </div>
            <table className="pdf-cream w-full border-collapse text-xs">
              <tbody>
                <tr>
                  <td className="py-1 pr-4">Total</td>
                  <td className="py-1 text-right font-number">{formatInr(waterfall.total)}</td>
                </tr>
                <tr>
                  <td className="py-1 pr-4">Installation &amp; Freight</td>
                  <td className="py-1 text-right font-number">{quote.installationFreightIncluded ? "Included" : formatInr(waterfall.installationFreight)}</td>
                </tr>
                {waterfall.discount > 0 && (
                  <>
                    <tr>
                      <td className="py-1 pr-4">Discount (<span className="font-number">{quote.specialDiscountPct}</span>%)</td>
                      <td className="py-1 text-right font-number">-{formatInr(waterfall.discount)}</td>
                    </tr>
                    <tr>
                      <td className="py-1 pr-4">Amount After Discount</td>
                      <td className="py-1 text-right font-number">{formatInr(waterfall.afterDiscount)}</td>
                    </tr>
                  </>
                )}
                <tr className="pdf-rule font-semibold">
                  <td className="pt-2 pr-4 font-heading text-xs uppercase tracking-wide">Final Offer Price</td>
                  <td className="pt-2 text-right font-number">{formatInr(waterfall.finalOffer)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {!isUnitWise && !isSpacePricing && !isUnitDetails && !isSpaceDetails && !isSpaceSummary && quote.finishOptions.length > 0 && (
          <>
            <SectionLabel>Finish Options</SectionLabel>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="pdf-cream-dim text-left">
                  <th className="w-16 px-2 py-1.5 font-bold">Options</th>
                  <th className="px-2 py-1.5 font-bold">Product Description</th>
                  <th className="w-28 px-2 py-1.5 text-right font-bold">Final Amount</th>
                </tr>
              </thead>
              <tbody>
                {quote.finishOptions.map((opt, idx) => {
                  const productTypeName = nameOf(productTypes, quote.productTypeId);
                  const shutterName = nameOf(externalColours, opt.externalColourId);
                  const tandemName = nameOf(tandemDrawerTypes, opt.tandemDrawerTypeId);
                  const desc = [productTypeName, shutterName, tandemName].filter((v) => v !== "—").join(" + ");
                  const finalAmount = opt.price;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <tr key={opt.id} className="pdf-cream">
                      <td className="px-2 py-1.5 font-semibold">{letter}</td>
                      <td className="px-2 py-1.5 font-bold">{desc || "—"}</td>
                      <td className="px-2 py-1.5 text-right font-number font-semibold">{formatInr(finalAmount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}

        <div className="pdf-border mt-2 border-t" />
        {quote.remark && (
          <div className="pdf-cream-body mt-2 text-[11px]">
            <span className="pdf-cream pdf-heading font-heading text-xs font-semibold uppercase tracking-wide">Remarks</span>
            <ol className="mt-1 list-decimal pl-4">
              <li className="marker-number">{numFont(quote.remark)}</li>
            </ol>
          </div>
        )}

        {notes.length > 0 && (
          <div className="pdf-cream-body mt-3 break-inside-avoid-page text-[11px]">
            <span className="pdf-cream pdf-heading font-heading text-xs font-semibold uppercase tracking-wide">Client Responsibilities</span>
            <ol className="mt-1 list-decimal pl-4">
              {notes.map((n) => (
                <li key={n.id} className="marker-number">{numFont(n.text)}</li>
              ))}
            </ol>
          </div>
        )}

        {terms.length > 0 && (
          <div className="pdf-cream-body mt-3 text-[11px]">
            <span className="pdf-cream pdf-heading font-heading text-xs font-semibold uppercase tracking-wide">Terms &amp; Conditions</span>
            <ol className="mt-1 list-decimal pl-4">
              {terms.map((t) => (
                <li key={t.id} className="marker-number break-inside-avoid-page">{numFont(t.text)}</li>
              ))}
            </ol>
          </div>
        )}

        {paymentTerms.length > 0 && (
          <div className="pdf-cream-body mt-3 text-[11px]">
            <span className="pdf-cream pdf-heading font-heading text-xs font-semibold uppercase tracking-wide">Payment Terms</span>
            <ol className="mt-1 list-decimal pl-4">
              {paymentTerms.map((t) => (
                <li key={t.id} className="marker-number break-inside-avoid-page">{numFont(t.text)}</li>
              ))}
            </ol>
          </div>
        )}

        <div className="pdf-cream-body mt-3 flex flex-col gap-1 break-inside-avoid-page text-[11px]">
          <span className="pdf-cream pdf-heading font-heading text-xs font-semibold uppercase tracking-wide">Bank Details</span>
          <div className="flex flex-wrap gap-x-6 gap-y-0.5">
            <span>Account Name : {banking.accountName}</span>
            <span>Bank : {banking.bankName}</span>
            <span>Branch : {banking.branch}</span>
            <span>Current A/C No : <span className="font-number">{banking.accountNumber}</span></span>
            <span>IFSC : <span className="font-number">{banking.ifscCode}</span></span>
          </div>
          <span>{numFont(layout.quoteValidityText)}</span>
        </div>

        <div className="pdf-cream mt-5 flex flex-col items-end gap-4 break-inside-avoid-page text-right text-xs">
          <div className="flex flex-col items-end gap-0.5">
            <span className="pdf-heading font-bold">For, {signature.companyName}</span>
            {signature.additionalFooterText && (
              <span className="pdf-cream-dim max-w-xs text-[11px]">{signature.additionalFooterText}</span>
            )}
          </div>
          <span className="pdf-heading font-medium">{signature.signatureTitle}</span>
        </div>
      </div>
    </div>
  );
}

export default function QuotePdfPage(props: { params: Promise<{ id: string }> }) {
  return (
    <AuthGuard>
      <QuotePdfPageContent {...props} />
    </AuthGuard>
  );
}
