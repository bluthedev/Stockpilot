-- StockPilot Row Level Security (RLS) Policies
-- Enforce multi-tenant isolation and role permissions in PostgreSQL.

CREATE OR REPLACE FUNCTION public.is_business_member(target_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = target_business_id
      AND bm.user_id = auth.uid()
      AND bm.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_business_role(target_business_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = target_business_id
      AND bm.user_id = auth.uid()
      AND bm.status = 'active'
      AND bm.role = ANY(allowed_roles)
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Users can upsert own profile" ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (id = auth.uid());

-- Businesses
CREATE POLICY "Members can view their businesses" ON public.businesses
  FOR SELECT USING (public.is_business_member(id) OR created_by = auth.uid());
CREATE POLICY "Authenticated users can create business" ON public.businesses
  FOR INSERT WITH CHECK (created_by = auth.uid());
CREATE POLICY "Owners can update business" ON public.businesses
  FOR UPDATE USING (public.has_business_role(id, ARRAY['owner']));

-- Business Members
CREATE POLICY "Members can view team" ON public.business_members
  FOR SELECT USING (public.is_business_member(business_id) OR user_id = auth.uid());
CREATE POLICY "Owners or creator can manage members" ON public.business_members
  FOR ALL USING (
    public.has_business_role(business_id, ARRAY['owner'])
    OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.created_by = auth.uid())
  );

-- Branches
CREATE POLICY "Members view branches" ON public.branches FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Owners manage branches" ON public.branches FOR ALL USING (public.has_business_role(business_id, ARRAY['owner']));

-- Categories & Products & Variants
CREATE POLICY "Members view categories" ON public.categories FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Owner/Stock manage categories" ON public.categories FOR ALL USING (public.has_business_role(business_id, ARRAY['owner', 'stock_manager']));

CREATE POLICY "Members view products" ON public.products FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Owner/Stock manage products" ON public.products FOR ALL USING (public.has_business_role(business_id, ARRAY['owner', 'stock_manager']));

CREATE POLICY "Members view variants" ON public.product_variants FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Owner/Stock manage variants" ON public.product_variants FOR ALL USING (public.has_business_role(business_id, ARRAY['owner', 'stock_manager']));

-- Suppliers & Purchases
CREATE POLICY "Members view suppliers" ON public.suppliers FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Owner/Stock manage suppliers" ON public.suppliers FOR ALL USING (public.has_business_role(business_id, ARRAY['owner', 'stock_manager']));

CREATE POLICY "Members view purchases" ON public.purchases FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Owner/Stock manage purchases" ON public.purchases FOR ALL USING (public.has_business_role(business_id, ARRAY['owner', 'stock_manager']));

CREATE POLICY "Members view purchase_items" ON public.purchase_items FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Owner/Stock manage purchase_items" ON public.purchase_items FOR ALL USING (public.has_business_role(business_id, ARRAY['owner', 'stock_manager']));

-- Customers
CREATE POLICY "Members view customers" ON public.customers FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Members create/update customers" ON public.customers FOR INSERT WITH CHECK (public.is_business_member(business_id));
CREATE POLICY "Members update customers" ON public.customers FOR UPDATE USING (public.is_business_member(business_id));
CREATE POLICY "Owners delete customers" ON public.customers FOR DELETE USING (public.has_business_role(business_id, ARRAY['owner']));

-- Sales, Sale Items, Payments (insert via RPC or authorized staff; no silent delete)
CREATE POLICY "Members view sales" ON public.sales FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Members create sales" ON public.sales FOR INSERT WITH CHECK (public.is_business_member(business_id));
CREATE POLICY "Owners void sales" ON public.sales FOR UPDATE USING (public.has_business_role(business_id, ARRAY['owner']));

CREATE POLICY "Members view sale_items" ON public.sale_items FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Members insert sale_items" ON public.sale_items FOR INSERT WITH CHECK (public.is_business_member(business_id));

CREATE POLICY "Members view payments" ON public.payments FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Members insert payments" ON public.payments FOR INSERT WITH CHECK (public.is_business_member(business_id));

-- Stock Movements (append-only ledger)
CREATE POLICY "Members view stock_movements" ON public.stock_movements FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Members insert stock_movements" ON public.stock_movements FOR INSERT WITH CHECK (public.is_business_member(business_id));

-- Expenses (Owner only for write, Owner/Stock Manager/Cashier? Owner only for financial privacy)
CREATE POLICY "Owner views expenses" ON public.expenses FOR SELECT USING (public.has_business_role(business_id, ARRAY['owner']));
CREATE POLICY "Owner manages expenses" ON public.expenses FOR ALL USING (public.has_business_role(business_id, ARRAY['owner']));

-- Notifications
CREATE POLICY "Members view notifications" ON public.notifications FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "Members update notifications" ON public.notifications FOR UPDATE USING (public.is_business_member(business_id));
CREATE POLICY "Members insert notifications" ON public.notifications FOR INSERT WITH CHECK (public.is_business_member(business_id));

-- Subscriptions & Audit Logs (Owner only)
CREATE POLICY "Owner views subscription" ON public.subscriptions FOR SELECT USING (public.has_business_role(business_id, ARRAY['owner']));
CREATE POLICY "Owner manages subscription" ON public.subscriptions FOR ALL USING (public.has_business_role(business_id, ARRAY['owner']));

CREATE POLICY "Owner views audit_logs" ON public.audit_logs FOR SELECT USING (public.has_business_role(business_id, ARRAY['owner']));
CREATE POLICY "Members insert audit_logs" ON public.audit_logs FOR INSERT WITH CHECK (public.is_business_member(business_id));
