import type { SupabaseClient } from "@supabase/supabase-js";
import type { DemoState } from "@/lib/demo-seed";
import type {
  AuditLog,
  Business,
  Customer,
  Expense,
  Product,
  Purchase,
  Sale,
  StaffMember,
  StockMovement,
  Supplier,
  UserRole,
} from "@/types/database";

export interface LiveLoadResult {
  authenticated: boolean;
  hasBusiness: boolean;
  state: DemoState;
}

function emptyLiveState(userId: string, email: string, fullName: string, phone: string): DemoState {
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  return {
    business: {
      id: "",
      name: "",
      business_type: "cosmetics_beauty",
      currency: "NGN",
      opening_date: today,
      allow_negative_stock: false,
      created_by: userId,
      created_at: now,
    },
    role: "owner",
    userEmail: email,
    userName: fullName,
    userPhone: phone,
    plan: "starter",
    subscriptionStatus: "trialing",
    trialEndsAt: now,
    nextBillingDate: now,
    billingHistory: [],
    staff: [],
    notificationPrefs: {
      low_stock_alerts: true,
      daily_sales_summary: true,
      billing_reminders: true,
      staff_activity_alerts: true,
    },
    supportTickets: [],
    products: [],
    movements: [],
    sales: [],
    suppliers: [],
    purchases: [],
    customers: [],
    expenses: [],
    auditLogs: [],
  };
}

export async function loadLiveBusinessState(supabase: SupabaseClient): Promise<LiveLoadResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      authenticated: false,
      hasBusiness: false,
      state: emptyLiveState("", "", "", ""),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("id", user.id)
    .maybeSingle();

  const fullName =
    profile?.full_name ||
    (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "") ||
    user.email?.split("@")[0] ||
    "Shop Owner";
  const phone =
    profile?.phone ||
    (typeof user.user_metadata?.phone === "string" ? user.user_metadata.phone : "");

  const { data: membership } = await supabase
    .from("business_members")
    .select("business_id, role, status")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!membership?.business_id) {
    return {
      authenticated: true,
      hasBusiness: false,
      state: emptyLiveState(user.id, user.email ?? "", fullName, phone),
    };
  }

  const businessId = membership.business_id as string;
  const role = membership.role as UserRole;

  const [
    businessRes,
    subscriptionRes,
    categoriesRes,
    productsRes,
    movementsRes,
    salesRes,
    suppliersRes,
    purchasesRes,
    customersRes,
    expensesRes,
    membersRes,
    auditRes,
  ] = await Promise.all([
    supabase.from("businesses").select("*").eq("id", businessId).single(),
    supabase.from("subscriptions").select("*").eq("business_id", businessId).maybeSingle(),
    supabase.from("categories").select("id, name").eq("business_id", businessId),
    supabase
      .from("products")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false }),
    supabase
      .from("stock_movements")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("sales")
      .select("*, sale_items(*)")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("suppliers")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false }),
    supabase
      .from("purchases")
      .select("*, purchase_items(*)")
      .eq("business_id", businessId)
      .order("ordered_at", { ascending: false })
      .limit(200),
    supabase
      .from("customers")
      .select("*")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false }),
    role === "owner"
      ? supabase
          .from("expenses")
          .select("*")
          .eq("business_id", businessId)
          .order("expense_date", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase
      .from("business_members")
      .select("id, user_id, invited_email, role, status, created_at")
      .eq("business_id", businessId)
      .order("created_at", { ascending: true }),
    role === "owner"
      ? supabase
          .from("audit_logs")
          .select("*")
          .eq("business_id", businessId)
          .order("created_at", { ascending: false })
          .limit(200)
      : Promise.resolve({ data: [] }),
  ]);

  if (businessRes.error || !businessRes.data) {
    throw new Error(businessRes.error?.message || "Unable to load business");
  }

  const categoryMap = new Map<string, string>();
  for (const cat of categoriesRes.data ?? []) {
    categoryMap.set(cat.id as string, cat.name as string);
  }

  const productNameMap = new Map<string, string>();
  const products: Product[] = (productsRes.data ?? []).map((p) => {
    productNameMap.set(p.id as string, p.name as string);
    return {
      ...(p as Product),
      category_name: p.category_id ? categoryMap.get(p.category_id as string) ?? "General" : "General",
    };
  });

  const supplierNameMap = new Map<string, string>();
  const suppliers = (suppliersRes.data ?? []) as Supplier[];
  for (const s of suppliers) {
    supplierNameMap.set(s.id, s.name);
  }

  const customerNameMap = new Map<string, string>();
  const customers = (customersRes.data ?? []) as Customer[];
  for (const c of customers) {
    customerNameMap.set(c.id, c.name);
  }

  const movements: StockMovement[] = (movementsRes.data ?? []).map((m) => ({
    ...(m as StockMovement),
    product_name: productNameMap.get(m.product_id as string) ?? "Product",
  }));

  const sales: Sale[] = (salesRes.data ?? []).map((s) => {
    const row = s as Sale & { sale_items?: Sale["items"] };
    return {
      ...row,
      customer_name: row.customer_id
        ? customerNameMap.get(row.customer_id) ?? "Customer"
        : "Walk-in Customer",
      items: row.sale_items ?? [],
    };
  });

  const purchases: Purchase[] = (purchasesRes.data ?? []).map((p) => {
    const row = p as Purchase & { purchase_items?: Purchase["items"] };
    return {
      ...row,
      supplier_name: row.supplier_id
        ? supplierNameMap.get(row.supplier_id) ?? "Supplier"
        : "Walk-in Supplier",
      items: (row.purchase_items ?? []).map((item) => ({
        ...item,
        product_name: productNameMap.get(item.product_id) ?? "Product",
      })),
    };
  });

  const staff: StaffMember[] = (membersRes.data ?? []).map((m) => ({
    id: m.id as string,
    name:
      m.user_id === user.id
        ? fullName
        : (m.invited_email as string | null)?.split("@")[0] || "Team Member",
    email:
      m.user_id === user.id
        ? user.email ?? ""
        : (m.invited_email as string | null) || "",
    role: m.role as UserRole,
    status: (m.status === "invited" ? "invited" : "active") as StaffMember["status"],
    invited_at: m.created_at as string,
  }));

  const sub = subscriptionRes.data;
  const subStatus = (sub?.status ?? "trialing") as DemoState["subscriptionStatus"];

  return {
    authenticated: true,
    hasBusiness: true,
    state: {
      business: businessRes.data as Business,
      role,
      userEmail: user.email ?? "",
      userName: fullName,
      userPhone: phone,
      plan: (sub?.plan ?? "starter") as DemoState["plan"],
      subscriptionStatus: subStatus,
      trialEndsAt: (sub?.current_period_end as string) || new Date().toISOString(),
      nextBillingDate: (sub?.current_period_end as string) || new Date().toISOString(),
      billingHistory: [],
      staff,
      notificationPrefs: {
        low_stock_alerts: true,
        daily_sales_summary: true,
        billing_reminders: true,
        staff_activity_alerts: true,
      },
      supportTickets: [],
      products,
      movements,
      sales,
      suppliers,
      purchases,
      customers,
      expenses: (expensesRes.data ?? []) as Expense[],
      auditLogs: (auditRes.data ?? []) as AuditLog[],
    },
  };
}

export async function ensureCategoryId(
  supabase: SupabaseClient,
  businessId: string,
  categoryName: string
): Promise<string | null> {
  const clean = categoryName.trim();
  if (!clean) return null;

  const { data: existing } = await supabase
    .from("categories")
    .select("id")
    .eq("business_id", businessId)
    .eq("name", clean)
    .maybeSingle();

  if (existing?.id) return existing.id as string;

  const { data: created, error } = await supabase
    .from("categories")
    .insert({ business_id: businessId, name: clean })
    .select("id")
    .single();

  if (error) return null;
  return created.id as string;
}
