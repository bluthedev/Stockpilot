import { describe, expect, it } from "vitest";
import { parseProductsCsv, SAMPLE_PRODUCT_CSV } from "../csv";
import {
  accountProfileSchema,
  changePasswordSchema,
  createSaleSchema,
  shopSettingsSchema,
  staffInviteSchema,
  stockAdjustmentSchema,
  supportTicketSchema,
} from "../validators";

describe("validators and CSV parser", () => {
  it("parses sample cosmetics CSV into kobo-backed rows", () => {
    const { rows, errors } = parseProductsCsv(SAMPLE_PRODUCT_CSV);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({
      name: "Fenty Gloss Bomb Universal",
      sku: "COS-001",
      purchaseCostKobo: 1150000,
      sellingPriceKobo: 1500000,
      quantity: 18,
    });
  });

  it("rejects zero-delta stock adjustments", () => {
    const res = stockAdjustmentSchema.safeParse({
      productId: "11111111-1111-4111-8111-111111111111",
      movementType: "adjustment_damaged",
      quantityDelta: 0,
      note: "Broken bottle",
    });
    expect(res.success).toBe(false);
  });

  it("validates POS sale payload with idempotency key", () => {
    const res = createSaleSchema.safeParse({
      idempotencyKey: "sale-12345678",
      items: [
        {
          productId: "11111111-1111-4111-8111-111111111111",
          quantity: 2,
          unitPriceKobo: 1500000,
          discountKobo: 0,
        },
      ],
      discountKobo: 0,
      paymentMethod: "bank_transfer",
      paymentStatus: "paid",
      amountPaidKobo: 3000000,
    });
    expect(res.success).toBe(true);
  });

  it("validates account profile and rejects mismatched passwords", () => {
    expect(
      accountProfileSchema.safeParse({
        fullName: "Amaka Okafor",
        email: "amaka@luxeglow.ng",
        phone: "0803 412 8890",
      }).success
    ).toBe(true);

    const badPass = changePasswordSchema.safeParse({
      newPassword: "password123",
      confirmPassword: "password999",
    });
    expect(badPass.success).toBe(false);
  });

  it("validates shop settings, staff invites, and support tickets", () => {
    expect(
      shopSettingsSchema.safeParse({
        name: "Luxe Glow",
        businessType: "cosmetics_beauty",
        defaultLowStockThreshold: 5,
        allowNegativeStock: false,
      }).success
    ).toBe(true);

    expect(
      staffInviteSchema.safeParse({
        email: "cashier@luxeglow.ng",
        role: "cashier",
      }).success
    ).toBe(true);

    expect(
      supportTicketSchema.safeParse({
        subject: "Paystack renewal question",
        category: "billing",
        priority: "normal",
        message: "How do I download my monthly Paystack receipt?",
      }).success
    ).toBe(true);
  });
});
