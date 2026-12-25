const SUB_NUMBER = /^(QT-\d{6}-\d+)(?:\(([A-Z])\)|([A-Z]))?$/;

export function parseQuoteNumber(n: string): { base: string; letter: string } | null {
  const m = n.match(SUB_NUMBER);
  return m ? { base: m[1], letter: m[2] ?? m[3] ?? "" } : null;
}

const groupKey = (customerId: string | null, base: string) => `${customerId}|${base}`;

export function supersededSubQuoteIds(quotes: { id: string; customerId: string | null; quoteNumber: string }[]): Set<string> {
  const lastLetter = new Map<string, string>();
  for (const q of quotes) {
    const p = parseQuoteNumber(q.quoteNumber);
    if (!p?.letter) continue;
    const k = groupKey(q.customerId, p.base);
    if (p.letter > (lastLetter.get(k) ?? "")) lastLetter.set(k, p.letter);
  }
  return new Set(
    quotes
      .filter((q) => {
        const p = parseQuoteNumber(q.quoteNumber);
        return !!p?.letter && p.letter < lastLetter.get(groupKey(q.customerId, p.base))!;
      })
      .map((q) => q.id)
  );
}

const SHORT_CODE = /^[A-Z0-9]{1,8}$/;

export const cleanShortCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

export function quoteNumberWithCode(quoteNumber: string, code?: string | null): string {
  return code && SHORT_CODE.test(code) ? `${quoteNumber}-${code}` : quoteNumber;
}
