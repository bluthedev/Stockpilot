export type UserRole = "owner" | "cashier" | "stock_manager";

export interface Business {
  id: string;
  name: string;
  business_type: string;
  currency: string;
  opening_date: string;
  allow_negative_stock: boolean;
  phone?: string | null;
  address?: string | null;
  receipt_footer?: string | null;
  default_low_stock_threshold?: number;
  created_by: string;
  created_at: string;
}

export interface Product {
  id: string;
  business_id: string;
  category_id: string | null;
  category_name?: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  unit: string;
  purchase_cost_kobo: number;
  selling_price_kobo: number;
  current_quantity: number;
  low_stock_threshold: number;
  has_variants: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  business_id: string;
  product_id: string;
  product_name?: string;
  movement_type:
    | "opening"
    | "purchase_received"
    | "sale"
    | "sale_reversal"
    | "adjustment_damaged"
    | "adjustment_missing"
    | "adjustment_return"
    | "adjustment_correction";
  quantity_delta: number;
  unit_cost_kobo: number;
  reference_type: string | null;
  reference_id: string | null;
  note: string | null;
  actor_id: string;
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price_kobo: number;
  unit_cost_kobo: number;
  discount_kobo: number;
  line_total_kobo: number;
}

export interface Sale {
  id: string;
  business_id: string;
  customer_id: string | null;
  customer_name?: string | null;
  receipt_no: string;
  idempotency_key: string;
  status: "completed" | "voided";
  payment_status: "paid" | "partly_paid" | "unpaid";
  payment_method?: "cash" | "bank_transfer" | "card" | "other";
  subtotal_kobo: number;
  discount_kobo: number;
  total_kobo: number;
  amount_paid_kobo: number;
  cogs_kobo: number;
  notes: string | null;
  void_reason: string | null;
  created_by: string;
  created_at: string;
  items?: SaleItem[];
}

export interface Supplier {
  id: string;
  business_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  created_at: string;
}

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  product_id: string;
  product_name?: string;
  quantity: number;
  unit_cost_kobo: number;
  line_total_kobo: number;
}

export interface Purchase {
  id: string;
  business_id: string;
  supplier_id: string | null;
  supplier_name?: string | null;
  reference_no: string | null;
  status: "ordered" | "received" | "cancelled";
  payment_status: "unpaid" | "partly_paid" | "paid";
  amount_paid_kobo: number;
  total_kobo: number;
  notes: string | null;
  ordered_at: string;
  received_at: string | null;
  items?: PurchaseItem[];
}

export interface Customer {
  id: string;
  business_id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  balance_kobo: number;
  due_date: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  business_id: string;
  category: string;
  description: string;
  amount_kobo: number;
  expense_date: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  business_id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "cancelled";

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: "active" | "invited" | "disabled";
  invited_at: string;
}

export interface BillingInvoice {
  id: string;
  reference: string;
  plan_id: "starter" | "growth" | "business";
  plan_name: string;
  amount_kobo: number;
  status: "paid" | "pending" | "failed";
  channel: string;
  paid_at: string;
}

export interface SupportTicket {
  id: string;
  ticket_no: string;
  subject: string;
  category: "billing" | "inventory_pos" | "account_access" | "feature_request" | "bug";
  priority: "normal" | "high";
  status: "open" | "in_review" | "resolved";
  message: string;
  created_at: string;
}

export interface NotificationPreferences {
  low_stock_alerts: boolean;
  daily_sales_summary: boolean;
  billing_reminders: boolean;
  staff_activity_alerts: boolean;
}
