import { describe, expect, it } from "vitest";
import {
  calculateGrossMarginPercent,
  calculateGrossProfit,
  calculateOperatingProfit,
  calculateWeightedAverageCost,
} from "../costing";

describe("inventory costing and profit formulas", () => {
  it("computes weighted-average cost on purchase receipt", () => {
    // 10 units @ ₦1,000 (100000 kobo) + 10 units @ ₦1,400 (140000 kobo) = ₦1,200 (120000 kobo)
    expect(calculateWeightedAverageCost(10, 100000, 10, 140000)).toBe(120000);
  });

  it("resets WAC to received cost when current stock is zero or negative", () => {
    expect(calculateWeightedAverageCost(0, 100000, 5, 150000)).toBe(150000);
    expect(calculateWeightedAverageCost(-2, 100000, 5, 150000)).toBe(150000);
  });

  it("calculates gross profit, margin %, and operating profit", () => {
    const netSales = 500000; // ₦5,000
    const cogs = 320000; // ₦3,200
    const expenses = 80000; // ₦800

    const gp = calculateGrossProfit(netSales, cogs);
    expect(gp).toBe(180000);
    expect(calculateGrossMarginPercent(netSales, cogs)).toBe(36);
    expect(calculateOperatingProfit(gp, expenses)).toBe(100000);
  });
});
