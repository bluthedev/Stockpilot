import { z } from "zod";

export const businessOnboardingSchema = z.object({
  name: z.string().trim().min(2, "Shop name must be at least 2 characters").max(80),
  businessType: z.enum([
    "cosmetics_beauty",
    "provision_minimart",
    "phone_accessories",
    "fashion_footwear",
    "household_goods",
    "other",
  ]),
  currency: z.string().default("NGN"),
  openingDate: z.string().min(1, "Opening date is required"),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  sku: z.string().trim().max(50).optional().default(""),
  barcode: z.string().trim().max(50).optional().default(""),
  categoryName: z.string().trim().max(60).optional().default(""),
  unit: z.string().trim().min(1).max(20).default("pcs"),
  purchaseCostNaira: z.coerce.number().min(0, "Cost cannot be negative"),
  sellingPriceNaira: z.coerce.number().min(0, "Selling price cannot be negative"),
  currentQuantity: z.coerce.number().int("Quantity must be a whole number").min(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
});

export const stockAdjustmentSchema = z.object({
  productId: z.string().uuid(),
  movementType: z.enum([
    "adjustment_damaged",
    "adjustment_missing",
    "adjustment_return",
    "adjustment_correction",
  ]),
  quantityDelta: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .refine((v) => v !== 0, "Adjustment quantity cannot be zero"),
  note: z.string().trim().min(2, "Please provide a brief reason").max(200),
});

export const saleItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive("Quantity must be at least 1"),
  unitPriceKobo: z.number().int().min(0),
  discountKobo: z.number().int().min(0).default(0),
});

export const createSaleSchema = z.object({
  idempotencyKey: z.string().min(8),
  items: z.array(saleItemSchema).min(1, "Add at least one item to the cart"),
  discountKobo: z.number().int().min(0).default(0),
  paymentMethod: z.enum(["cash", "bank_transfer", "card", "other"]),
  paymentStatus: z.enum(["paid", "partly_paid", "unpaid"]),
  amountPaidKobo: z.number().int().min(0).default(0),
  customerId: z.string().uuid().nullable().optional(),
  notes: z.string().max(250).optional(),
});

export const expenseSchema = z.object({
  category: z.string().trim().min(1, "Category is required").max(50),
  description: z.string().trim().min(2, "Description is required").max(150),
  amountNaira: z.coerce.number().positive("Amount must be greater than zero"),
  expenseDate: z.string().min(1, "Date is required"),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required").max(100),
  phone: z.string().trim().max(30).optional().default(""),
  notes: z.string().trim().max(200).optional().default(""),
  dueDate: z.string().optional().default(""),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required").max(100),
  phone: z.string().trim().max(30).optional().default(""),
  email: z.string().trim().email("Invalid email").or(z.literal("")).optional().default(""),
  notes: z.string().trim().max(200).optional().default(""),
});

export const accountProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(30).optional().default(""),
});

export const changePasswordSchema = z
  .object({
    newPassword: z.string().min(8, "Password must be at least 8 characters").max(100),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const shopSettingsSchema = z.object({
  name: z.string().trim().min(2, "Shop name must be at least 2 characters").max(80),
  businessType: z.enum([
    "cosmetics_beauty",
    "provision_minimart",
    "phone_accessories",
    "fashion_footwear",
    "household_goods",
    "other",
  ]),
  phone: z.string().trim().max(30).optional().default(""),
  address: z.string().trim().max(200).optional().default(""),
  receiptFooter: z.string().trim().max(200).optional().default(""),
  defaultLowStockThreshold: z.coerce.number().int().min(0).max(500).default(5),
  allowNegativeStock: z.boolean().default(false),
});

export const staffInviteSchema = z.object({
  email: z.string().trim().email("Enter a valid staff email address"),
  name: z.string().trim().max(80).optional().default(""),
  role: z.enum(["owner", "cashier", "stock_manager"]),
});

export const supportTicketSchema = z.object({
  subject: z.string().trim().min(4, "Subject must be at least 4 characters").max(120),
  category: z.enum(["billing", "inventory_pos", "account_access", "feature_request", "bug"]),
  priority: z.enum(["normal", "high"]).default("normal"),
  message: z.string().trim().min(10, "Please describe your issue in at least 10 characters").max(2000),
});
