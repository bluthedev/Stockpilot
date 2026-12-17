export type PlanId = "starter" | "growth" | "business";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  priceKobo: number;
  priceLabel: string;
  maxProducts: number;
  maxStaff: number;
  features: string[];
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  starter: {
    id: "starter",
    name: "Starter",
    priceKobo: 350000,
    priceLabel: "₦3,500 / month",
    maxProducts: 100,
    maxStaff: 1,
    features: [
      "1 shop location",
      "1 user (Owner)",
      "Up to 100 products",
      "Inventory, POS sales & receipts",
      "Basic reports & low-stock alerts",
    ],
  },
  growth: {
    id: "growth",
    name: "Growth",
    priceKobo: 550000,
    priceLabel: "₦5,500 / month",
    maxProducts: 1000,
    maxStaff: 3,
    features: [
      "Up to 1,000 products",
      "Up to 3 staff members",
      "Purchases & supplier records",
      "Customer credit tracking",
      "Gross & operating profit analytics",
    ],
  },
  business: {
    id: "business",
    name: "Business",
    priceKobo: 700000,
    priceLabel: "₦7,000 / month",
    maxProducts: 3000,
    maxStaff: 5,
    features: [
      "Up to 3,000 products",
      "Up to 5 staff members",
      "Advanced reports & CSV exports",
      "Full staff audit logs",
      "Priority onboarding support",
    ],
  },
};
