"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createInitialDemoState, DEMO_BUSINESS_ID, DEMO_USER_ID, type DemoState } from "@/lib/demo-seed";
import { calculateWeightedAverageCost } from "@/lib/costing";
import { PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ensureCategoryId, loadLiveBusinessState } from "@/lib/supabase/store-sync";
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

interface BootstrapBusinessInput {
  name: string;
  businessType: string;
  currency?: string;
  openingDate: string;
}

interface StoreContextValue {
  state: DemoState;
  isHydrated: boolean;
  isDemoMode: boolean;
  hasBusiness: boolean;
  refreshData: () => Promise<void>;
  bootstrapBusiness: (input: BootstrapBusinessInput) => Promise<string>;
  setRole: (role: UserRole) => void;
  updateBusiness: (patch: Partial<DemoState["business"]>) => Promise<void>;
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
  signOutSession: () => Promise<void>;
  addProduct: (
    input: Omit<
      Product,
      "id" | "business_id" | "created_at" | "updated_at" | "has_variants" | "is_archived" | "category_id" | "barcode"
    >
  ) => Promise<Product>;
  bulkImportProducts: (
    rows: {
      name: string;
      sku: string;
      category: string;
      unit: string;
      purchaseCostKobo: number;
      sellingPriceKobo: number;
      quantity: number;
      lowStockThreshold: number;
    }[]
  ) => Promise<number>;
  adjustStock: (
    productId: string,
    movementType: StockMovement["movement_type"],
    delta: number,
    note: string
  ) => Promise<void>;
  createSale: (input: CreateSaleInput) => Promise<Sale>;
  voidSale: (saleId: string, reason: string) => Promise<void>;
  addSupplier: (input: { name: string; phone?: string; email?: string; notes?: string }) => Promise<Supplier>;
  createPurchase: (input: {
    supplierId: string | null;
    referenceNo: string;
    items: { productId: string; quantity: number; unitCostKobo: number }[];
    receiveNow: boolean;
    paymentStatus: Purchase["payment_status"];
    amountPaidKobo: number;
    notes?: string;
  }) => Promise<Purchase>;
  receivePurchase: (purchaseId: string) => Promise<void>;
  addCustomer: (input: { name: string; phone?: string; notes?: string; dueDate?: string }) => Promise<Customer>;
  recordCustomerPayment: (customerId: string, amountKobo: number) => Promise<void>;
  addExpense: (input: {
    category: string;
    description: string;
    amountKobo: number;
    expenseDate: string;
  }) => Promise<Expense>;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({
  children,
  isDemoMode: demoProp,
}: {
  children: React.ReactNode;
  isDemoMode?: boolean;
}) {
  const isDemoMode = demoProp ?? !isSupabaseConfigured();
  const [state, setState] = useState<DemoState>(() => createInitialDemoState());
  const [isHydrated, setIsHydrated] = useState(false);
  const [hasBusiness, setHasBusiness] = useState(isDemoMode);

  const refreshData = useCallback(async () => {
    if (isDemoMode) return;
    const supabase = createClient();
    const res = await loadLiveBusinessState(supabase);
    setHasBusiness(res.hasBusiness);
    if (res.authenticated) {
      setState(res.state);
    }
  }, [isDemoMode]);

  useEffect(() => {
    if (isDemoMode) {
      const raf = requestAnimationFrame(() => {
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
          setHasBusiness(true);
          setIsHydrated(true);
        }
      });
      return () => cancelAnimationFrame(raf);
    }

    let cancelled = false;
    (async () => {
      try {
        await refreshData();
      } catch {
        // user may be on public route without session
      } finally {
        if (!cancelled) setIsHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isDemoMode, refreshData]);

  useEffect(() => {
    if (!isDemoMode || !isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state, isHydrated, isDemoMode]);

  const value = useMemo<StoreContextValue>(() => {
    const uid = () => crypto.randomUUID();
    const nowIso = () => new Date().toISOString();

    return {
      state,
      isHydrated,
      isDemoMode,
      hasBusiness,
      refreshData,
      bootstrapBusiness: async (input) => {
        if (isDemoMode) {
          setState((prev) => ({
            ...prev,
            business: {
              ...prev.business,
              name: input.name,
              business_type: input.businessType,
              currency: input.currency ?? "NGN",
              opening_date: input.openingDate,
            },
          }));
          setHasBusiness(true);
          return state.business.id;
        }
        const supabase = createClient();
        const { data: businessId, error } = await supabase.rpc("bootstrap_business", {
          p_name: input.name,
          p_business_type: input.businessType,
          p_currency: input.currency ?? "NGN",
          p_opening_date: input.openingDate,
        });
        if (error) throw new Error(error.message);
        await refreshData();
        return businessId as string;
      },
      setRole: (role) => {
        if (!isDemoMode) return;
        setState((prev) => ({ ...prev, role }));
      },
      updateBusiness: async (patch) => {
        if (isDemoMode) {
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
          }));
          return;
        }
        const supabase = createClient();
        const { error } = await supabase
          .from("businesses")
          .update({
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.business_type !== undefined ? { business_type: patch.business_type } : {}),
            ...(patch.opening_date !== undefined ? { opening_date: patch.opening_date } : {}),
            ...(patch.allow_negative_stock !== undefined
              ? { allow_negative_stock: patch.allow_negative_stock }
              : {}),
          })
          .eq("id", state.business.id);
        if (error) throw new Error(error.message);
        await refreshData();
      },
      setPlan: (plan) => {
        if (!isDemoMode) return;
        setState((prev) => ({ ...prev, plan }));
      },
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
              m.email === prev.userEmail ? { ...m, name: nextName, email: nextEmail } : m
            ),
          };
        }),
      updateNotificationPrefs: (patch) =>
        setState((prev) => ({
          ...prev,
          notificationPrefs: { ...prev.notificationPrefs, ...patch },
        })),
      startTrialForNewUser: ({ fullName, email, plan = "growth" }) => {
        if (!isDemoMode) return;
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
        });
      },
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
        })),
      removeStaff: (staffId) =>
        setState((prev) => ({
          ...prev,
          staff: prev.staff.filter((m) => m.id !== staffId),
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
        if (isDemoMode) {
          const nextBilling = new Date(Date.now() + 30 * 86400_000).toISOString();
          setState((prev) => ({
            ...prev,
            plan,
            subscriptionStatus: "active",
            nextBillingDate: nextBilling,
            billingHistory: [invoice, ...prev.billingHistory],
          }));
        }
        return invoice;
      },
      cancelSubscription: () => {
        if (!isDemoMode) return;
        setState((prev) => ({ ...prev, subscriptionStatus: "cancelled" }));
      },
      reactivateSubscription: () => {
        if (!isDemoMode) return;
        setState((prev) => ({
          ...prev,
          subscriptionStatus: "active",
          nextBillingDate: new Date(Date.now() + 30 * 86400_000).toISOString(),
        }));
      },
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
      signOutSession: async () => {
        if (isDemoMode) {
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch {
            // ignore
          }
          setState(createInitialDemoState());
          return;
        }
        const supabase = createClient();
        await supabase.auth.signOut();
        setHasBusiness(false);
      },
      addProduct: async (input) => {
        if (isDemoMode) {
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
        }

        const supabase = createClient();
        const { data: userData } = await supabase.auth.getUser();
        const categoryId = input.category_name
          ? await ensureCategoryId(supabase, state.business.id, input.category_name)
          : null;

        const { data: created, error } = await supabase
          .from("products")
          .insert({
            business_id: state.business.id,
            category_id: categoryId,
            name: input.name,
            sku: input.sku,
            unit: input.unit,
            purchase_cost_kobo: input.purchase_cost_kobo,
            selling_price_kobo: input.selling_price_kobo,
            current_quantity: input.current_quantity,
            low_stock_threshold: input.low_stock_threshold,
          })
          .select("*")
          .single();

        if (error || !created) throw new Error(error?.message || "Failed to add product");

        if (input.current_quantity > 0 && userData.user) {
          await supabase.from("stock_movements").insert({
            business_id: state.business.id,
            product_id: created.id,
            movement_type: "opening",
            quantity_delta: input.current_quantity,
            unit_cost_kobo: input.purchase_cost_kobo,
            reference_type: "opening",
            note: "Opening stock",
            actor_id: userData.user.id,
          });
        }

        await refreshData();
        return {
          ...(created as Product),
          category_name: input.category_name || "General",
        };
      },
      bulkImportProducts: async (rows) => {
        if (isDemoMode) {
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
        }

        const supabase = createClient();
        const { data: userData } = await supabase.auth.getUser();
        let count = 0;

        for (const row of rows) {
          const categoryId = row.category
            ? await ensureCategoryId(supabase, state.business.id, row.category)
            : null;
          const { data: created, error } = await supabase
            .from("products")
            .insert({
              business_id: state.business.id,
              category_id: categoryId,
              name: row.name,
              sku: row.sku || null,
              unit: row.unit || "pcs",
              purchase_cost_kobo: row.purchaseCostKobo,
              selling_price_kobo: row.sellingPriceKobo,
              current_quantity: row.quantity,
              low_stock_threshold: row.lowStockThreshold,
            })
            .select("id")
            .single();
          if (error) throw new Error(error.message);
          count += 1;

          if (row.quantity > 0 && created && userData.user) {
            await supabase.from("stock_movements").insert({
              business_id: state.business.id,
              product_id: created.id,
              movement_type: "opening",
              quantity_delta: row.quantity,
              unit_cost_kobo: row.purchaseCostKobo,
              reference_type: "csv_import",
              note: "CSV import opening stock",
              actor_id: userData.user.id,
            });
          }
        }

        await refreshData();
        return count;
      },
      adjustStock: async (productId, movementType, delta, note) => {
        if (isDemoMode) {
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
          return;
        }

        const supabase = createClient();
        const { error } = await supabase.rpc("adjust_stock_atomic", {
          p_business_id: state.business.id,
          p_product_id: productId,
          p_movement_type: movementType,
          p_quantity_delta: delta,
          p_note: note,
        });
        if (error) throw new Error(error.message);
        await refreshData();
      },
      createSale: async (input) => {
        if (isDemoMode) {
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
        }

        const supabase = createClient();
        const { data: saleId, error } = await supabase.rpc("create_sale_atomic", {
          p_business_id: state.business.id,
          p_idempotency_key: input.idempotencyKey,
          p_items: input.items.map((i) => ({
            product_id: i.productId,
            quantity: i.quantity,
            unit_price_kobo: i.unitPriceKobo,
            discount_kobo: i.discountKobo ?? 0,
          })),
          p_discount_kobo: input.discountKobo,
          p_payment_method: input.paymentMethod,
          p_payment_status: input.paymentStatus,
          p_amount_paid_kobo: input.amountPaidKobo,
          p_customer_id: input.customerId ?? null,
          p_notes: input.notes ?? null,
        });
        if (error || !saleId) throw new Error(error?.message || "Failed to create sale");

        const { data: saleRow } = await supabase
          .from("sales")
          .select("*, sale_items(*)")
          .eq("id", saleId)
          .single();

        await refreshData();
        return {
          ...(saleRow as Sale),
          items: (saleRow as Sale & { sale_items?: Sale["items"] })?.sale_items ?? [],
        };
      },
      voidSale: async (saleId, reason) => {
        if (isDemoMode) {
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
            };
          });
          return;
        }

        const supabase = createClient();
        const { error } = await supabase.rpc("void_sale_atomic", {
          p_business_id: state.business.id,
          p_sale_id: saleId,
          p_reason: reason,
        });
        if (error) throw new Error(error.message);
        await refreshData();
      },
      addSupplier: async (input) => {
        if (isDemoMode) {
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
        }

        const supabase = createClient();
        const { data, error } = await supabase
          .from("suppliers")
          .insert({
            business_id: state.business.id,
            name: input.name,
            phone: input.phone || null,
            email: input.email || null,
            notes: input.notes || null,
          })
          .select("*")
          .single();
        if (error || !data) throw new Error(error?.message || "Failed to add supplier");
        await refreshData();
        return data as Supplier;
      },
      createPurchase: async (input) => {
        if (isDemoMode) {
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
        }

        const supabase = createClient();
        const { data: purchaseId, error } = await supabase.rpc("create_purchase_atomic", {
          p_business_id: state.business.id,
          p_supplier_id: input.supplierId,
          p_reference_no: input.referenceNo || null,
          p_items: input.items.map((i) => ({
            product_id: i.productId,
            quantity: i.quantity,
            unit_cost_kobo: i.unitCostKobo,
          })),
          p_receive_now: input.receiveNow,
          p_payment_status: input.paymentStatus,
          p_amount_paid_kobo: input.amountPaidKobo,
          p_notes: input.notes ?? null,
        });
        if (error || !purchaseId) throw new Error(error?.message || "Failed to create purchase");

        const { data: purchaseRow } = await supabase
          .from("purchases")
          .select("*, purchase_items(*)")
          .eq("id", purchaseId)
          .single();

        await refreshData();
        return purchaseRow as Purchase;
      },
      receivePurchase: async (purchaseId) => {
        if (isDemoMode) {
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
          return;
        }

        const supabase = createClient();
        const { error } = await supabase.rpc("receive_purchase_atomic", {
          p_business_id: state.business.id,
          p_purchase_id: purchaseId,
        });
        if (error) throw new Error(error.message);
        await refreshData();
      },
      addCustomer: async (input) => {
        if (isDemoMode) {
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
        }

        const supabase = createClient();
        const { data, error } = await supabase
          .from("customers")
          .insert({
            business_id: state.business.id,
            name: input.name,
            phone: input.phone || null,
            notes: input.notes || null,
            due_date: input.dueDate || null,
          })
          .select("*")
          .single();
        if (error || !data) throw new Error(error?.message || "Failed to add customer");
        await refreshData();
        return data as Customer;
      },
      recordCustomerPayment: async (customerId, amountKobo) => {
        if (isDemoMode) {
          setState((prev) => ({
            ...prev,
            customers: prev.customers.map((c) =>
              c.id === customerId
                ? { ...c, balance_kobo: Math.max(0, c.balance_kobo - amountKobo) }
                : c
            ),
          }));
          return;
        }

        const supabase = createClient();
        const { error } = await supabase.rpc("record_customer_payment_atomic", {
          p_business_id: state.business.id,
          p_customer_id: customerId,
          p_amount_kobo: amountKobo,
          p_method: "cash",
        });
        if (error) throw new Error(error.message);
        await refreshData();
      },
      addExpense: async (input) => {
        if (isDemoMode) {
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
        }

        const supabase = createClient();
        const { data: userData } = await supabase.auth.getUser();
        if (!userData.user) throw new Error("Authentication required");
        const { data, error } = await supabase
          .from("expenses")
          .insert({
            business_id: state.business.id,
            category: input.category,
            description: input.description,
            amount_kobo: input.amountKobo,
            expense_date: input.expenseDate,
            actor_id: userData.user.id,
          })
          .select("*")
          .single();
        if (error || !data) throw new Error(error?.message || "Failed to add expense");
        await refreshData();
        return data as Expense;
      },
      resetDemoData: () => {
        if (!isDemoMode) return;
        const fresh = createInitialDemoState();
        setState(fresh);
      },
    };
  }, [state, isHydrated, isDemoMode, hasBusiness, refreshData]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
