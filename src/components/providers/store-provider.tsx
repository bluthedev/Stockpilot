"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createInitialDemoState, DEMO_BUSINESS_ID, DEMO_USER_ID, type DemoState } from "@/lib/demo-seed";
import { calculateWeightedAverageCost } from "@/lib/costing";
import { PLANS } from "@/lib/plans";
import type {
  BillingInvoice,
  Customer,
  Expense,
  NotificationPreferences,
  Product,
  Purchase,
  Sale,
  StaffMember,
  StockMovement,
  Supplier,
  SupportTicket,
  UserRole,
} from "@/types/database";

const STORAGE_KEY = "stockpilot_demo_state_v1";

interface CreateSaleInput {
  idempotencyKey: string;
  items: { productId: string; quantity: number; unitPriceKobo: number; discountKobo?: number }[];
  discountKobo: number;
  paymentMethod: "cash" | "bank_transfer" | "card" | "other";
  paymentStatus: "paid" | "partly_paid" | "unpaid";
  amountPaidKobo: number;
  customerId?: string | null;
  notes?: string;
}

interface StoreContextValue {
  state: DemoState;
  isHydrated: boolean;
  isDemoMode: boolean;
  setRole: (role: UserRole) => void;
  updateBusiness: (patch: Partial<DemoState["business"]>) => void;
  setPlan: (plan: DemoState["plan"]) => void;
  updateUserProfile: (patch: { fullName?: string; email?: string; phone?: string }) => void;
  updateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;
  startTrialForNewUser: (input: { fullName: string; email: string; plan?: DemoState["plan"] }) => void;
  inviteStaff: (input: { name?: string; email: string; role: UserRole }) => StaffMember;
  updateStaffRole: (staffId: string, role: UserRole) => void;
  removeStaff: (staffId: string) => void;
  recordBillingPayment: (input: { plan: DemoState["plan"]; reference: string; channel?: string }) => BillingInvoice;
  cancelSubscription: () => void;
  reactivateSubscription: () => void;
  createSupportTicket: (input: {
    subject: string;
    category: SupportTicket["category"];
    priority: SupportTicket["priority"];
    message: string;
  }) => SupportTicket;
  signOutSession: () => void;
  addProduct: (input: Omit<Product, "id" | "business_id" | "created_at" | "updated_at" | "has_variants" | "is_archived" | "category_id" | "barcode">) => Product;
  bulkImportProducts: (rows: { name: string; sku: string; category: string; unit: string; purchaseCostKobo: number; sellingPriceKobo: number; quantity: number; lowStockThreshold: number }[]) => number;
  adjustStock: (productId: string, movementType: StockMovement["movement_type"], delta: number, note: string) => void;
  createSale: (input: CreateSaleInput) => Sale;
  voidSale: (saleId: string, reason: string) => void;
  addSupplier: (input: { name: string; phone?: string; email?: string; notes?: string }) => Supplier;
  createPurchase: (input: { supplierId: string | null; referenceNo: string; items: { productId: string; quantity: number; unitCostKobo: number }[]; receiveNow: boolean; paymentStatus: Purchase["payment_status"]; amountPaidKobo: number; notes?: string }) => Purchase;
  receivePurchase: (purchaseId: string) => void;
  addCustomer: (input: { name: string; phone?: string; notes?: string; dueDate?: string }) => Customer;
  recordCustomerPayment: (customerId: string, amountKobo: number) => void;
  addExpense: (input: { category: string; description: string; amountKobo: number; expenseDate: string }) => Expense;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({
  children,
  isDemoMode = true,
}: {
  children: React.ReactNode;
  isDemoMode?: boolean;
}) {
  const [state, setState] = useState<DemoState>(() => createInitialDemoState());
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DemoState>;
        const defaults = createInitialDemoState();
        setState({
          ...defaults,
          ...parsed,
          business: { ...defaults.business, ...(parsed.business || {}) },
          notificationPrefs: {
            ...defaults.notificationPrefs,
            ...(parsed.notificationPrefs || {}),
          },
          billingHistory: Array.isArray(parsed.billingHistory)
            ? parsed.billingHistory
            : defaults.billingHistory,
          staff: Array.isArray(parsed.staff) ? parsed.staff : defaults.staff,
          supportTickets: Array.isArray(parsed.supportTickets)
            ? parsed.supportTickets
            : defaults.supportTickets,
        });
      }
    } catch {
      // fallback to initial seed
    } finally {
      setIsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state, isHydrated]);

  const value = useMemo<StoreContextValue>(() => {
    const uid = () => crypto.randomUUID();
    const nowIso = () => new Date().toISOString();

    return {
      state,
      isHydrated,
      isDemoMode,
      setRole: (role) => setState((prev) => ({ ...prev, role })),
      updateBusiness: (patch) =>
        setState((prev) => ({
          ...prev,
          business: { ...prev.business, ...patch },
          auditLogs: [
            {
              id: uid(),
              business_id: prev.business.id,
              actor_id: DEMO_USER_ID,
              action: "business.updated",
              entity_type: "business",
              entity_id: prev.business.id,
              metadata: { fields: Object.keys(patch) },
              created_at: nowIso(),
            },
            ...prev.auditLogs,
          ],
        })),
      setPlan: (plan) => setState((prev) => ({ ...prev, plan })),
      updateUserProfile: (patch) =>
        setState((prev) => {
          const nextName = patch.fullName ?? prev.userName;
          const nextEmail = patch.email ?? prev.userEmail;
          return {
            ...prev,
            userName: nextName,
            userEmail: nextEmail,
            userPhone: patch.phone ?? prev.userPhone,
            staff: prev.staff.map((m) =>
              m.email === prev.userEmail
                ? { ...m, name: nextName, email: nextEmail }
                : m
            ),
          };
        }),
      updateNotificationPrefs: (patch) =>
        setState((prev) => ({
          ...prev,
          notificationPrefs: { ...prev.notificationPrefs, ...patch },
        })),
      startTrialForNewUser: ({ fullName, email, plan = "growth" }) =>
        setState((prev) => {
          const trialEnd = new Date(Date.now() + 14 * 86400_000).toISOString();
          return {
            ...prev,
            userName: fullName,
            userEmail: email,
            plan,
            subscriptionStatus: "trialing",
            trialEndsAt: trialEnd,
            nextBillingDate: trialEnd,
            staff: [
              {
                id: uid(),
                name: fullName,
                email,
                role: "owner",
                status: "active",
                invited_at: nowIso(),
              },
            ],
          };
        }),
      inviteStaff: (input) => {
        const member: StaffMember = {
          id: uid(),
          name: input.name?.trim() || input.email.split("@")[0],
          email: input.email.trim().toLowerCase(),
          role: input.role,
          status: "invited",
          invited_at: nowIso(),
        };
        setState((prev) => ({
          ...prev,
          staff: [...prev.staff, member],
          auditLogs: [
            {
              id: uid(),
              business_id: prev.business.id,
              actor_id: DEMO_USER_ID,
              action: "staff.invited",
              entity_type: "staff",
              entity_id: member.id,
              metadata: { email: member.email, role: member.role },
              created_at: nowIso(),
            },
            ...prev.auditLogs,
          ],
        }));
        return member;
      },
      updateStaffRole: (staffId, role) =>
        setState((prev) => ({
          ...prev,
          staff: prev.staff.map((m) => (m.id === staffId ? { ...m, role } : m)),
          auditLogs: [
            {
              id: uid(),
              business_id: prev.business.id,
              actor_id: DEMO_USER_ID,
              action: "staff.role_updated",
              entity_type: "staff",
              entity_id: staffId,
              metadata: { role },
              created_at: nowIso(),
            },
            ...prev.auditLogs,
          ],
        })),
      removeStaff: (staffId) =>
        setState((prev) => ({
          ...prev,
          staff: prev.staff.filter((m) => m.id !== staffId),
          auditLogs: [
            {
              id: uid(),
              business_id: prev.business.id,
              actor_id: DEMO_USER_ID,
              action: "staff.removed",
              entity_type: "staff",
              entity_id: staffId,
              metadata: {},
              created_at: nowIso(),
            },
            ...prev.auditLogs,
          ],
        })),
      recordBillingPayment: ({ plan, reference, channel = "Paystack Checkout" }) => {
        const planDef = PLANS[plan];
        const ts = nowIso();
        const invoice: BillingInvoice = {
          id: uid(),
          reference,
          plan_id: plan,
          plan_name: planDef.name,
          amount_kobo: planDef.priceKobo,
          status: "paid",
          channel,
          paid_at: ts,
        };
        const nextBilling = new Date(Date.now() + 30 * 86400_000).toISOString();
        setState((prev) => ({
          ...prev,
          plan,
          subscriptionStatus: "active",
          nextBillingDate: nextBilling,
          billingHistory: [invoice, ...prev.billingHistory],
          auditLogs: [
            {
              id: uid(),
              business_id: prev.business.id,
              actor_id: DEMO_USER_ID,
              action: "billing.plan_upgraded",
              entity_type: "subscription",
              entity_id: reference,
              metadata: { plan, amount_kobo: planDef.priceKobo },
              created_at: ts,
            },
            ...prev.auditLogs,
          ],
        }));
        return invoice;
      },
      cancelSubscription: () =>
        setState((prev) => ({
          ...prev,
          subscriptionStatus: "cancelled",
          auditLogs: [
            {
              id: uid(),
              business_id: prev.business.id,
              actor_id: DEMO_USER_ID,
              action: "billing.subscription_cancelled",
              entity_type: "subscription",
              entity_id: prev.plan,
              metadata: { plan: prev.plan },
              created_at: nowIso(),
            },
            ...prev.auditLogs,
          ],
        })),
      reactivateSubscription: () =>
        setState((prev) => ({
          ...prev,
          subscriptionStatus: "active",
          nextBillingDate: new Date(Date.now() + 30 * 86400_000).toISOString(),
        })),
      createSupportTicket: (input) => {
        const ts = nowIso();
        const ticket: SupportTicket = {
          id: uid(),
          ticket_no: `TKT-${Math.floor(100000 + Math.random() * 900000)}`,
          subject: input.subject,
          category: input.category,
          priority: input.priority,
          status: "open",
          message: input.message,
          created_at: ts,
        };
        setState((prev) => ({
          ...prev,
          supportTickets: [ticket, ...prev.supportTickets],
        }));
        return ticket;
      },
      signOutSession: () => {
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          // ignore
        }
        setState(createInitialDemoState());
      },
      addProduct: (input) => {
        const id = uid();
        const ts = nowIso();
        const newProd: Product = {
          ...input,
          id,
          business_id: DEMO_BUSINESS_ID,
          category_id: null,
          barcode: null,
          has_variants: false,
          is_archived: false,
          created_at: ts,
          updated_at: ts,
        };
        const openingMovement: StockMovement | null =
          input.current_quantity > 0
            ? {
                id: uid(),
                business_id: DEMO_BUSINESS_ID,
                product_id: id,
                product_name: input.name,
                movement_type: "opening",
                quantity_delta: input.current_quantity,
                unit_cost_kobo: input.purchase_cost_kobo,
                reference_type: "opening",
                reference_id: null,
                note: "Opening stock",
                actor_id: DEMO_USER_ID,
                created_at: ts,
              }
            : null;
        setState((prev) => ({
          ...prev,
          products: [newProd, ...prev.products],
          movements: openingMovement ? [openingMovement, ...prev.movements] : prev.movements,
        }));
        return newProd;
      },
      bulkImportProducts: (rows) => {
        const ts = nowIso();
        const addedProducts: Product[] = [];
        const addedMovements: StockMovement[] = [];
        for (const row of rows) {
          const id = uid();
          addedProducts.push({
            id,
            business_id: DEMO_BUSINESS_ID,
            category_id: null,
            category_name: row.category || "General",
            name: row.name,
            sku: row.sku || null,
            barcode: null,
            unit: row.unit || "pcs",
            purchase_cost_kobo: row.purchaseCostKobo,
            selling_price_kobo: row.sellingPriceKobo,
            current_quantity: row.quantity,
            low_stock_threshold: row.lowStockThreshold,
            has_variants: false,
            is_archived: false,
            created_at: ts,
            updated_at: ts,
          });
          if (row.quantity > 0) {
            addedMovements.push({
              id: uid(),
              business_id: DEMO_BUSINESS_ID,
              product_id: id,
              product_name: row.name,
              movement_type: "opening",
              quantity_delta: row.quantity,
              unit_cost_kobo: row.purchaseCostKobo,
              reference_type: "csv_import",
              reference_id: null,
              note: "CSV import opening stock",
              actor_id: DEMO_USER_ID,
              created_at: ts,
            });
          }
        }
        setState((prev) => ({
          ...prev,
          products: [...addedProducts, ...prev.products],
          movements: [...addedMovements, ...prev.movements],
        }));
        return addedProducts.length;
      },
      adjustStock: (productId, movementType, delta, note) => {
        setState((prev) => {
          const prod = prev.products.find((p) => p.id === productId);
          if (!prod) throw new Error("Product not found");
          const nextQty = prod.current_quantity + delta;
          if (!prev.business.allow_negative_stock && nextQty < 0) {
            throw new Error(`Insufficient stock for ${prod.name}`);
          }
          const ts = nowIso();
          const movement: StockMovement = {
            id: uid(),
            business_id: DEMO_BUSINESS_ID,
            product_id: prod.id,
            product_name: prod.name,
            movement_type: movementType,
            quantity_delta: delta,
            unit_cost_kobo: prod.purchase_cost_kobo,
            reference_type: "adjustment",
            reference_id: null,
            note,
            actor_id: DEMO_USER_ID,
            created_at: ts,
          };
          return {
            ...prev,
            products: prev.products.map((p) =>
              p.id === productId ? { ...p, current_quantity: nextQty, updated_at: ts } : p
            ),
            movements: [movement, ...prev.movements],
            auditLogs: [
              {
                id: uid(),
                business_id: DEMO_BUSINESS_ID,
                actor_id: DEMO_USER_ID,
                action: "stock.adjusted",
                entity_type: "product",
                entity_id: prod.id,
                metadata: { product: prod.name, delta, movementType, note },
                created_at: ts,
              },
              ...prev.auditLogs,
            ],
          };
        });
      },
      createSale: (input) => {
        const existing = state.sales.find((s) => s.idempotency_key === input.idempotencyKey);
        if (existing) return existing;

        const ts = nowIso();
        const saleId = uid();
        const receiptNo = `SP-${ts.slice(2, 10).replace(/-/g, "")}-${saleId.slice(0, 5).toUpperCase()}`;

        let subtotal = 0;
        let cogs = 0;
        const saleItems: Sale["items"] = [];
        const newMovements: StockMovement[] = [];
        const updatedProducts = [...state.products];

        for (const item of input.items) {
          const idx = updatedProducts.findIndex((p) => p.id === item.productId);
          if (idx === -1) throw new Error("Product not found");
          const prod = updatedProducts[idx];
          const newQty = prod.current_quantity - item.quantity;
          if (!state.business.allow_negative_stock && newQty < 0) {
            throw new Error(`Insufficient stock for ${prod.name} (${prod.current_quantity} available)`);
          }
          const lineTotal = Math.max(0, item.unitPriceKobo * item.quantity - (item.discountKobo ?? 0));
          subtotal += lineTotal;
          cogs += prod.purchase_cost_kobo * item.quantity;

          saleItems.push({
            id: uid(),
            sale_id: saleId,
            product_id: prod.id,
            product_name: prod.name,
            quantity: item.quantity,
            unit_price_kobo: item.unitPriceKobo,
            unit_cost_kobo: prod.purchase_cost_kobo,
            discount_kobo: item.discountKobo ?? 0,
            line_total_kobo: lineTotal,
          });

          updatedProducts[idx] = { ...prod, current_quantity: newQty, updated_at: ts };
          newMovements.push({
            id: uid(),
            business_id: DEMO_BUSINESS_ID,
            product_id: prod.id,
            product_name: prod.name,
            movement_type: "sale",
            quantity_delta: -item.quantity,
            unit_cost_kobo: prod.purchase_cost_kobo,
            reference_type: "sale",
            reference_id: saleId,
            note: receiptNo,
            actor_id: DEMO_USER_ID,
            created_at: ts,
          });
        }

        const total = Math.max(0, subtotal - input.discountKobo);
        const amountPaid =
          input.paymentStatus === "paid"
            ? total
            : input.paymentStatus === "unpaid"
              ? 0
              : Math.min(total, Math.max(0, input.amountPaidKobo));
        const customer = input.customerId
          ? state.customers.find((c) => c.id === input.customerId)
          : null;

        const newSale: Sale = {
          id: saleId,
          business_id: DEMO_BUSINESS_ID,
          customer_id: input.customerId ?? null,
          customer_name: customer?.name ?? "Walk-in Customer",
          receipt_no: receiptNo,
          idempotency_key: input.idempotencyKey,
          status: "completed",
          payment_status: input.paymentStatus,
          payment_method: input.paymentMethod,
          subtotal_kobo: subtotal,
          discount_kobo: input.discountKobo,
          total_kobo: total,
          amount_paid_kobo: amountPaid,
          cogs_kobo: cogs,
          notes: input.notes ?? null,
          void_reason: null,
          created_by: DEMO_USER_ID,
          created_at: ts,
          items: saleItems,
        };

        const unpaidDelta = total - amountPaid;
        setState((prev) => ({
          ...prev,
          products: updatedProducts,
          sales: [newSale, ...prev.sales],
          movements: [...newMovements, ...prev.movements],
          customers:
            input.customerId && unpaidDelta > 0
              ? prev.customers.map((c) =>
                  c.id === input.customerId ? { ...c, balance_kobo: c.balance_kobo + unpaidDelta } : c
                )
              : prev.customers,
          auditLogs: [
            {
              id: uid(),
              business_id: DEMO_BUSINESS_ID,
              actor_id: DEMO_USER_ID,
              action: "sale.completed",
              entity_type: "sale",
              entity_id: saleId,
              metadata: { receipt_no: receiptNo, total_kobo: total },
              created_at: ts,
            },
            ...prev.auditLogs,
          ],
        }));

        return newSale;
      },
      voidSale: (saleId, reason) => {
        setState((prev) => {
          const sale = prev.sales.find((s) => s.id === saleId);
          if (!sale || sale.status === "voided") return prev;
          const ts = nowIso();
          const reversalMovements: StockMovement[] = [];
          const updatedProducts = prev.products.map((p) => {
            const matched = sale.items?.find((si) => si.product_id === p.id);
            if (!matched) return p;
            reversalMovements.push({
              id: uid(),
              business_id: DEMO_BUSINESS_ID,
              product_id: p.id,
              product_name: p.name,
              movement_type: "sale_reversal",
              quantity_delta: matched.quantity,
              unit_cost_kobo: matched.unit_cost_kobo,
              reference_type: "sale",
              reference_id: sale.id,
              note: `Voided: ${reason}`,
              actor_id: DEMO_USER_ID,
              created_at: ts,
            });
            return { ...p, current_quantity: p.current_quantity + matched.quantity, updated_at: ts };
          });
          const unpaid = Math.max(0, sale.total_kobo - sale.amount_paid_kobo);
          return {
            ...prev,
            products: updatedProducts,
            movements: [...reversalMovements, ...prev.movements],
            sales: prev.sales.map((s) =>
              s.id === saleId ? { ...s, status: "voided", void_reason: reason } : s
            ),
            customers:
              sale.customer_id && unpaid > 0
                ? prev.customers.map((c) =>
                    c.id === sale.customer_id
                      ? { ...c, balance_kobo: Math.max(0, c.balance_kobo - unpaid) }
                      : c
                  )
                : prev.customers,
            auditLogs: [
              {
                id: uid(),
                business_id: DEMO_BUSINESS_ID,
                actor_id: DEMO_USER_ID,
                action: "sale.voided",
                entity_type: "sale",
                entity_id: saleId,
                metadata: { receipt_no: sale.receipt_no, reason },
                created_at: ts,
              },
              ...prev.auditLogs,
            ],
          };
        });
      },
      addSupplier: (input) => {
        const sup: Supplier = {
          id: uid(),
          business_id: DEMO_BUSINESS_ID,
          name: input.name,
          phone: input.phone || null,
          email: input.email || null,
          notes: input.notes || null,
          created_at: nowIso(),
        };
        setState((prev) => ({ ...prev, suppliers: [sup, ...prev.suppliers] }));
        return sup;
      },
      createPurchase: (input) => {
        const ts = nowIso();
        const purchaseId = uid();
        const sup = input.supplierId ? state.suppliers.find((s) => s.id === input.supplierId) : null;
        const items = input.items.map((item) => {
          const prod = state.products.find((p) => p.id === item.productId);
          return {
            id: uid(),
            purchase_id: purchaseId,
            product_id: item.productId,
            product_name: prod?.name ?? "Product",
            quantity: item.quantity,
            unit_cost_kobo: item.unitCostKobo,
            line_total_kobo: item.quantity * item.unitCostKobo,
          };
        });
        const total = items.reduce((acc, i) => acc + i.line_total_kobo, 0);
        const purchase: Purchase = {
          id: purchaseId,
          business_id: DEMO_BUSINESS_ID,
          supplier_id: input.supplierId,
          supplier_name: sup?.name ?? "Walk-in Supplier",
          reference_no: input.referenceNo || `PO-${purchaseId.slice(0, 4).toUpperCase()}`,
          status: input.receiveNow ? "received" : "ordered",
          payment_status: input.paymentStatus,
          amount_paid_kobo:
            input.paymentStatus === "paid"
              ? total
              : input.paymentStatus === "unpaid"
                ? 0
                : Math.min(total, input.amountPaidKobo),
          total_kobo: total,
          notes: input.notes ?? null,
          ordered_at: ts,
          received_at: input.receiveNow ? ts : null,
          items,
        };

        setState((prev) => {
          let nextProducts = prev.products;
          const nextMovements: StockMovement[] = [];
          if (input.receiveNow) {
            nextProducts = prev.products.map((p) => {
              const matched = items.find((i) => i.product_id === p.id);
              if (!matched) return p;
              const newWac = calculateWeightedAverageCost(
                p.current_quantity,
                p.purchase_cost_kobo,
                matched.quantity,
                matched.unit_cost_kobo
              );
              nextMovements.push({
                id: uid(),
                business_id: DEMO_BUSINESS_ID,
                product_id: p.id,
                product_name: p.name,
                movement_type: "purchase_received",
                quantity_delta: matched.quantity,
                unit_cost_kobo: matched.unit_cost_kobo,
                reference_type: "purchase",
                reference_id: purchaseId,
                note: purchase.reference_no,
                actor_id: DEMO_USER_ID,
                created_at: ts,
              });
              return {
                ...p,
                current_quantity: p.current_quantity + matched.quantity,
                purchase_cost_kobo: newWac,
                updated_at: ts,
              };
            });
          }
          return {
            ...prev,
            products: nextProducts,
            movements: [...nextMovements, ...prev.movements],
            purchases: [purchase, ...prev.purchases],
          };
        });
        return purchase;
      },
      receivePurchase: (purchaseId) => {
        setState((prev) => {
          const purchase = prev.purchases.find((p) => p.id === purchaseId);
          if (!purchase || purchase.status === "received") return prev;
          const ts = nowIso();
          const newMovements: StockMovement[] = [];
          const nextProducts = prev.products.map((prod) => {
            const matched = purchase.items?.find((i) => i.product_id === prod.id);
            if (!matched) return prod;
            const newWac = calculateWeightedAverageCost(
              prod.current_quantity,
              prod.purchase_cost_kobo,
              matched.quantity,
              matched.unit_cost_kobo
            );
            newMovements.push({
              id: uid(),
              business_id: DEMO_BUSINESS_ID,
              product_id: prod.id,
              product_name: prod.name,
              movement_type: "purchase_received",
              quantity_delta: matched.quantity,
              unit_cost_kobo: matched.unit_cost_kobo,
              reference_type: "purchase",
              reference_id: purchase.id,
              note: purchase.reference_no,
              actor_id: DEMO_USER_ID,
              created_at: ts,
            });
            return {
              ...prod,
              current_quantity: prod.current_quantity + matched.quantity,
              purchase_cost_kobo: newWac,
              updated_at: ts,
            };
          });
          return {
            ...prev,
            products: nextProducts,
            movements: [...newMovements, ...prev.movements],
            purchases: prev.purchases.map((p) =>
              p.id === purchaseId ? { ...p, status: "received", received_at: ts } : p
            ),
          };
        });
      },
      addCustomer: (input) => {
        const cust: Customer = {
          id: uid(),
          business_id: DEMO_BUSINESS_ID,
          name: input.name,
          phone: input.phone || null,
          notes: input.notes || null,
          balance_kobo: 0,
          due_date: input.dueDate || null,
          created_at: nowIso(),
        };
        setState((prev) => ({ ...prev, customers: [cust, ...prev.customers] }));
        return cust;
      },
      recordCustomerPayment: (customerId, amountKobo) => {
        setState((prev) => ({
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === customerId
              ? { ...c, balance_kobo: Math.max(0, c.balance_kobo - amountKobo) }
              : c
          ),
        }));
      },
      addExpense: (input) => {
        const exp: Expense = {
          id: uid(),
          business_id: DEMO_BUSINESS_ID,
          category: input.category,
          description: input.description,
          amount_kobo: input.amountKobo,
          expense_date: input.expenseDate,
          created_at: nowIso(),
        };
        setState((prev) => ({ ...prev, expenses: [exp, ...prev.expenses] }));
        return exp;
      },
      resetDemoData: () => {
        const fresh = createInitialDemoState();
        setState(fresh);
      },
    };
  }, [state, isHydrated, isDemoMode]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
