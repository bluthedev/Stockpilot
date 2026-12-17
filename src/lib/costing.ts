/**
 * Deterministic inventory costing and profit formulas for StockPilot.
 * Costing method: Weighted-Average Cost (WAC).
 */

export function calculateWeightedAverageCost(
  currentQty: number,
  currentCostKobo: number,
  receivedQty: number,
  receivedCostKobo: number
): number {
  if (receivedQty <= 0) return currentCostKobo;
  if (currentQty <= 0) return Math.max(0, Math.round(receivedCostKobo));

  const totalUnits = currentQty + receivedQty;
  const totalValue = currentQty * currentCostKobo + receivedQty * receivedCostKobo;
  return Math.round(totalValue / totalUnits);
}

export function calculateGrossProfit(netSalesKobo: number, cogsKobo: number): number {
  return netSalesKobo - cogsKobo;
}

export function calculateGrossMarginPercent(netSalesKobo: number, cogsKobo: number): number {
  if (netSalesKobo <= 0) return 0;
  return Number((((netSalesKobo - cogsKobo) / netSalesKobo) * 100).toFixed(1));
}

export function calculateOperatingProfit(
  grossProfitKobo: number,
  operatingExpensesKobo: number
): number {
  return grossProfitKobo - operatingExpensesKobo;
}
