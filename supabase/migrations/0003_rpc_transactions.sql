-- StockPilot Atomic Transaction RPCs
-- Ensures sales, stock deductions, purchase receipts (WAC), and adjustments are atomic and auditable.

-- 1. Create Business + Owner Membership + Default Branch + Starter Trial
CREATE OR REPLACE FUNCTION public.bootstrap_business(
  p_name text,
  p_business_type text DEFAULT 'cosmetics_beauty',
  p_currency text DEFAULT 'NGN',
  p_opening_date date DEFAULT CURRENT_DATE
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_business_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.businesses (name, business_type, currency, opening_date, created_by)
  VALUES (p_name, p_business_type, p_currency, p_opening_date, v_user_id)
  RETURNING id INTO v_business_id;

  INSERT INTO public.business_members (business_id, user_id, role, status)
  VALUES (v_business_id, v_user_id, 'owner', 'active');

  INSERT INTO public.branches (business_id, name, is_default)
  VALUES (v_business_id, 'Main Shop', true);

  INSERT INTO public.subscriptions (business_id, plan, status, current_period_end)
  VALUES (v_business_id, 'starter', 'trialing', now() + interval '14 days');

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_business_id, v_user_id, 'business.created', 'business', v_business_id, jsonb_build_object('name', p_name));

  RETURN v_business_id;
END;
$$;

-- 2. Atomic Sale Creation (Idempotent + Stock Check + COGS + Ledger + Low-Stock Alert)
CREATE OR REPLACE FUNCTION public.create_sale_atomic(
  p_business_id uuid,
  p_idempotency_key text,
  p_items jsonb, -- [{product_id, variant_id?, quantity, unit_price_kobo, discount_kobo?}]
  p_discount_kobo bigint DEFAULT 0,
  p_payment_method text DEFAULT 'cash',
  p_payment_status text DEFAULT 'paid',
  p_amount_paid_kobo bigint DEFAULT 0,
  p_customer_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_existing_sale_id uuid;
  v_allow_negative boolean;
  v_sale_id uuid;
  v_receipt_no text;
  v_subtotal bigint := 0;
  v_total bigint := 0;
  v_cogs bigint := 0;
  v_item jsonb;
  v_prod record;
  v_qty integer;
  v_unit_price bigint;
  v_item_discount bigint;
  v_line_total bigint;
  v_new_qty integer;
BEGIN
  IF NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Idempotency check
  SELECT id INTO v_existing_sale_id
  FROM public.sales
  WHERE business_id = p_business_id AND idempotency_key = p_idempotency_key;

  IF v_existing_sale_id IS NOT NULL THEN
    RETURN v_existing_sale_id;
  END IF;

  SELECT allow_negative_stock INTO v_allow_negative
  FROM public.businesses WHERE id = p_business_id;

  v_receipt_no := 'SP-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  -- Pre-create sale row (updated with totals after iterating items)
  INSERT INTO public.sales (
    business_id, customer_id, receipt_no, idempotency_key,
    status, payment_status, subtotal_kobo, discount_kobo,
    total_kobo, amount_paid_kobo, cogs_kobo, notes, created_by
  ) VALUES (
    p_business_id, p_customer_id, v_receipt_no, p_idempotency_key,
    'completed', p_payment_status, 0, COALESCE(p_discount_kobo, 0),
    0, COALESCE(p_amount_paid_kobo, 0), 0, p_notes, v_user_id
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::integer;
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be positive';
    END IF;

    SELECT id, name, current_quantity, purchase_cost_kobo, selling_price_kobo, low_stock_threshold
    INTO v_prod
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid AND business_id = p_business_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found';
    END IF;

    v_new_qty := v_prod.current_quantity - v_qty;
    IF NOT v_allow_negative AND v_new_qty < 0 THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %, requested: %)', v_prod.name, v_prod.current_quantity, v_qty;
    END IF;

    v_unit_price := COALESCE((v_item->>'unit_price_kobo')::bigint, v_prod.selling_price_kobo);
    v_item_discount := COALESCE((v_item->>'discount_kobo')::bigint, 0);
    v_line_total := GREATEST(0, (v_unit_price * v_qty) - v_item_discount);

    v_subtotal := v_subtotal + v_line_total;
    v_cogs := v_cogs + (v_prod.purchase_cost_kobo * v_qty);

    INSERT INTO public.sale_items (
      business_id, sale_id, product_id, product_name,
      quantity, unit_price_kobo, unit_cost_kobo, discount_kobo, line_total_kobo
    ) VALUES (
      p_business_id, v_sale_id, v_prod.id, v_prod.name,
      v_qty, v_unit_price, v_prod.purchase_cost_kobo, v_item_discount, v_line_total
    );

    UPDATE public.products
    SET current_quantity = v_new_qty, updated_at = now()
    WHERE id = v_prod.id;

    INSERT INTO public.stock_movements (
      business_id, product_id, movement_type, quantity_delta,
      unit_cost_kobo, reference_type, reference_id, actor_id
    ) VALUES (
      p_business_id, v_prod.id, 'sale', -v_qty,
      v_prod.purchase_cost_kobo, 'sale', v_sale_id, v_user_id
    );

    IF v_new_qty <= v_prod.low_stock_threshold THEN
      INSERT INTO public.notifications (business_id, type, title, body)
      VALUES (
        p_business_id,
        'low_stock',
        'Low stock: ' || v_prod.name,
        v_prod.name || ' now has ' || v_new_qty || ' left (threshold: ' || v_prod.low_stock_threshold || ').'
      );
    END IF;
  END LOOP;

  v_total := GREATEST(0, v_subtotal - COALESCE(p_discount_kobo, 0));

  UPDATE public.sales
  SET subtotal_kobo = v_subtotal,
      total_kobo = v_total,
      cogs_kobo = v_cogs,
      amount_paid_kobo = CASE
        WHEN p_payment_status = 'paid' THEN v_total
        WHEN p_payment_status = 'unpaid' THEN 0
        ELSE LEAST(v_total, GREATEST(0, COALESCE(p_amount_paid_kobo, 0)))
      END
  WHERE id = v_sale_id;

  IF p_payment_status IN ('paid', 'partly_paid') AND COALESCE(p_amount_paid_kobo, v_total) > 0 THEN
    INSERT INTO public.payments (
      business_id, sale_id, customer_id, direction, method, amount_kobo, recorded_by
    ) VALUES (
      p_business_id, v_sale_id, p_customer_id, 'inflow', p_payment_method,
      CASE WHEN p_payment_status = 'paid' THEN v_total ELSE LEAST(v_total, p_amount_paid_kobo) END,
      v_user_id
    );
  END IF;

  -- Update customer balance if unpaid/partly_paid
  IF p_customer_id IS NOT NULL AND p_payment_status IN ('unpaid', 'partly_paid') THEN
    UPDATE public.customers
    SET balance_kobo = balance_kobo + (v_total - CASE WHEN p_payment_status = 'unpaid' THEN 0 ELSE LEAST(v_total, p_amount_paid_kobo) END)
    WHERE id = p_customer_id AND business_id = p_business_id;
  END IF;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_business_id, v_user_id, 'sale.completed', 'sale', v_sale_id, jsonb_build_object('receipt_no', v_receipt_no, 'total_kobo', v_total));

  RETURN v_sale_id;
END;
$$;

-- 3. Atomic Void / Reversal of a Sale (Owner only)
CREATE OR REPLACE FUNCTION public.void_sale_atomic(
  p_business_id uuid,
  p_sale_id uuid,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_sale record;
  v_item record;
  v_unpaid bigint;
BEGIN
  IF NOT public.has_business_role(p_business_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Only business owners can void sales';
  END IF;

  SELECT * INTO v_sale FROM public.sales WHERE id = p_sale_id AND business_id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found';
  END IF;
  IF v_sale.status = 'voided' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT * FROM public.sale_items WHERE sale_id = p_sale_id
  LOOP
    UPDATE public.products
    SET current_quantity = current_quantity + v_item.quantity, updated_at = now()
    WHERE id = v_item.product_id;

    INSERT INTO public.stock_movements (
      business_id, product_id, movement_type, quantity_delta,
      unit_cost_kobo, reference_type, reference_id, note, actor_id
    ) VALUES (
      p_business_id, v_item.product_id, 'sale_reversal', v_item.quantity,
      v_item.unit_cost_kobo, 'sale', p_sale_id, p_reason, v_user_id
    );
  END LOOP;

  v_unpaid := GREATEST(0, v_sale.total_kobo - v_sale.amount_paid_kobo);
  IF v_sale.customer_id IS NOT NULL AND v_unpaid > 0 THEN
    UPDATE public.customers
    SET balance_kobo = GREATEST(0, balance_kobo - v_unpaid)
    WHERE id = v_sale.customer_id;
  END IF;

  UPDATE public.sales
  SET status = 'voided', voided_by = v_user_id, void_reason = p_reason, voided_at = now()
  WHERE id = p_sale_id;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (p_business_id, v_user_id, 'sale.voided', 'sale', p_sale_id, jsonb_build_object('reason', p_reason));
END;
$$;

-- 4. Atomic Purchase Receipt (Updates stock + Weighted-Average Cost)
CREATE OR REPLACE FUNCTION public.receive_purchase_atomic(
  p_business_id uuid,
  p_purchase_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_purchase record;
  v_item record;
  v_prod record;
  v_new_qty integer;
  v_new_wac bigint;
BEGIN
  IF NOT public.has_business_role(p_business_id, ARRAY['owner', 'stock_manager']) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_purchase FROM public.purchases WHERE id = p_purchase_id AND business_id = p_business_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase not found';
  END IF;
  IF v_purchase.status = 'received' THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT * FROM public.purchase_items WHERE purchase_id = p_purchase_id
  LOOP
    SELECT id, current_quantity, purchase_cost_kobo INTO v_prod
    FROM public.products WHERE id = v_item.product_id FOR UPDATE;

    v_new_qty := v_prod.current_quantity + v_item.quantity;
    IF v_prod.current_quantity <= 0 THEN
      v_new_wac := v_item.unit_cost_kobo;
    ELSE
      v_new_wac := ROUND(((v_prod.current_quantity::numeric * v_prod.purchase_cost_kobo) + (v_item.quantity::numeric * v_item.unit_cost_kobo)) / v_new_qty);
    END IF;

    UPDATE public.products
    SET current_quantity = v_new_qty,
        purchase_cost_kobo = v_new_wac,
        updated_at = now()
    WHERE id = v_prod.id;

    INSERT INTO public.stock_movements (
      business_id, product_id, movement_type, quantity_delta,
      unit_cost_kobo, reference_type, reference_id, actor_id
    ) VALUES (
      p_business_id, v_prod.id, 'purchase_received', v_item.quantity,
      v_item.unit_cost_kobo, 'purchase', p_purchase_id, v_user_id
    );
  END LOOP;

  UPDATE public.purchases
  SET status = 'received', received_at = now(), received_by = v_user_id
  WHERE id = p_purchase_id;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_business_id, v_user_id, 'purchase.received', 'purchase', p_purchase_id, jsonb_build_object('total_kobo', v_purchase.total_kobo));
END;
$$;

-- 5. Atomic Stock Adjustment
CREATE OR REPLACE FUNCTION public.adjust_stock_atomic(
  p_business_id uuid,
  p_product_id uuid,
  p_movement_type text,
  p_quantity_delta integer,
  p_note text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_allow_negative boolean;
  v_prod record;
  v_new_qty integer;
BEGIN
  IF NOT public.has_business_role(p_business_id, ARRAY['owner', 'stock_manager']) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT allow_negative_stock INTO v_allow_negative FROM public.businesses WHERE id = p_business_id;
  SELECT id, name, current_quantity, purchase_cost_kobo INTO v_prod
  FROM public.products WHERE id = p_product_id AND business_id = p_business_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  v_new_qty := v_prod.current_quantity + p_quantity_delta;
  IF NOT v_allow_negative AND v_new_qty < 0 THEN
    RAISE EXCEPTION 'Stock adjustment would result in negative quantity for %', v_prod.name;
  END IF;

  UPDATE public.products SET current_quantity = v_new_qty, updated_at = now() WHERE id = v_prod.id;

  INSERT INTO public.stock_movements (
    business_id, product_id, movement_type, quantity_delta,
    unit_cost_kobo, reference_type, note, actor_id
  ) VALUES (
    p_business_id, v_prod.id, p_movement_type, p_quantity_delta,
    v_prod.purchase_cost_kobo, 'adjustment', p_note, v_user_id
  );

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (p_business_id, v_user_id, 'stock.adjusted', 'product', v_prod.id, jsonb_build_object('delta', p_quantity_delta, 'type', p_movement_type, 'note', p_note));
END;
$$;
