import { nairaToKobo } from "@/lib/money";

export interface CsvProductRow {
  name: string;
  sku: string;
  category: string;
  unit: string;
  purchaseCostKobo: number;
  sellingPriceKobo: number;
  quantity: number;
  lowStockThreshold: number;
}

export const SAMPLE_PRODUCT_CSV = `name,sku,category,unit,purchase_cost_ngn,selling_price_ngn,quantity,low_stock_threshold
Fenty Gloss Bomb Universal,COS-001,Lip Care,pcs,11500,15000,18,5
CeraVe Foaming Cleanser 236ml,COS-002,Skincare,bottle,9800,13500,12,4
Nivea Radiant & Beauty 400ml,COS-003,Body Care,bottle,3200,4500,30,8
Zaron Matte Lipstick - Red,COS-004,Lip Care,pcs,2800,4200,6,5`;

export function parseProductsCsv(csvText: string): {
  rows: CsvProductRow[];
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], errors: ["CSV must include a header row and at least one product row."] };
  }

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const nameIdx = headers.indexOf("name");
  if (nameIdx === -1) {
    return { rows: [], errors: ['Missing required "name" column in CSV header.'] };
  }

  const idx = (col: string) => headers.indexOf(col);
  const rows: CsvProductRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim());
    const name = cols[nameIdx];
    if (!name) {
      errors.push(`Row ${i + 1}: Product name is empty.`);
      continue;
    }

    try {
      const costRaw = idx("purchase_cost_ngn") >= 0 ? cols[idx("purchase_cost_ngn")] : "0";
      const priceRaw = idx("selling_price_ngn") >= 0 ? cols[idx("selling_price_ngn")] : "0";
      const qtyRaw = idx("quantity") >= 0 ? cols[idx("quantity")] : "0";
      const thresholdRaw = idx("low_stock_threshold") >= 0 ? cols[idx("low_stock_threshold")] : "5";

      rows.push({
        name,
        sku: idx("sku") >= 0 ? cols[idx("sku")] || "" : "",
        category: idx("category") >= 0 ? cols[idx("category")] || "" : "",
        unit: idx("unit") >= 0 ? cols[idx("unit")] || "pcs" : "pcs",
        purchaseCostKobo: nairaToKobo(costRaw || "0"),
        sellingPriceKobo: nairaToKobo(priceRaw || "0"),
        quantity: Math.max(0, parseInt(qtyRaw || "0", 10) || 0),
        lowStockThreshold: Math.max(0, parseInt(thresholdRaw || "5", 10) || 5),
      });
    } catch (err) {
      errors.push(`Row ${i + 1}: ${(err as Error).message}`);
    }
  }

  return { rows, errors };
}

export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const escape = (val: string | number) => {
    const str = String(val ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  return [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
}
