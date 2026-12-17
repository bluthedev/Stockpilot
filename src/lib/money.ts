/**
 * Money helpers for StockPilot.
 * All currency values are stored as integer kobo (1 NGN = 100 kobo) to eliminate floating-point drift.
 */

export function nairaToKobo(input: string | number): number {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) throw new Error("Invalid Naira amount");
    return Math.round(input * 100);
  }
  const cleaned = input.replace(/[₦,\s]/g, "").trim();
  if (!cleaned) return 0;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid Naira amount: "${input}"`);
  }
  return Math.round(parsed * 100);
}

export function koboToNaira(kobo: number): number {
  return kobo / 100;
}

export function formatNaira(
  kobo: number,
  options: { decimals?: boolean; showSign?: boolean } = {}
): string {
  const { decimals = false, showSign = false } = options;
  const isNegative = kobo < 0;
  const absNaira = Math.abs(kobo) / 100;

  const formatted = new Intl.NumberFormat("en-NG", {
    minimumFractionDigits: decimals ? 2 : absNaira % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(absNaira);

  if (isNegative) return `−₦${formatted}`;
  if (showSign && kobo > 0) return `+₦${formatted}`;
  return `₦${formatted}`;
}
