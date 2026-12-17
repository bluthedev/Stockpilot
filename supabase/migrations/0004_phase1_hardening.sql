-- StockPilot Phase 1 Hardening Migration
-- 1. Restrict subscriptions RLS so owners cannot self-upgrade without server/webhook verification.
-- 2. Fix create_sale_atomic payment insertion bug and enforce authoritative product selling prices.
-- 3. Add atomic RPCs for purchase creation, customer debt payments, and business settings updates.

-- 1. Subscriptions RLS: Owner can view only; mutations happen via service_role or SECURITY DEFINER RPCs.
DROP POLICY IF EXISTS "Owner manages subscription" ON public.subscriptions;

-- 2. Fix create_sale_atomic:
--    - Fix payment row insertion when p_payment_status = 'paid' and p_amount_paid_kobo defaults to 0.
--    - Use authoritative product selling_price_kobo from DB (preventing client price tampering).
CREATE OR REPLACE FUNCTION public.create_sale_atomic(
  p_business_id uuid,
  p_idempotency_key text,
  p_items jsonb, -- [{product_id, variant_id?, quantity, unit_price_kobo?, discount_kobo?}]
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
  v_amount_paid bigint := 0;
  v_cogs bigint := 0;
  v_item jsonb;
  v_prod record;
  v_qty integer;
  v_unit_price bigint;
  v_item_discount bigint;
  v_line_total bigint;
  v_new_qty integer;
BEGIN
  IF v_user_id IS NULL OR NOT public.has_business_role(p_business_id, ARRAY['owner', 'cashier']) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Idempotency check
  SELECT id INTO v_existing_sale_id
  FROM public.sales
  WHERE business_id = p_business_id AND idempotency_key = p_idempotency_key;

  IF v_existing_sale_id IS NOT NULL THEN
    RETURN v_existing_sale_id;
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Sale must include at least one item';
  END IF;

  SELECT allow_negative_stock INTO v_allow_negative
  FROM public.businesses WHERE id = p_business_id;

  v_receipt_no := 'SP-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  INSERT INTO public.sales (
    business_id, customer_id, receipt_no, idempotency_key,
    status, payment_status, subtotal_kobo, discount_kobo,
    total_kobo, amount_paid_kobo, cogs_kobo, notes, created_by
  ) VALUES (
    p_business_id, p_customer_id, v_receipt_no, p_idempotency_key,
    'completed', p_payment_status, 0, GREATEST(0, COALESCE(p_discount_kobo, 0)),
    0, 0, 0, p_notes, v_user_id
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::integer;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be positive';
    END IF;

    SELECT id, name, current_quantity, purchase_cost_kobo, selling_price_kobo, low_stock_threshold
    INTO v_prod
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid
      AND business_id = p_business_id
      AND is_archived = false
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found';
    END IF;

    v_new_qty := v_prod.current_quantity - v_qty;
    IF NOT v_allow_negative AND v_new_qty < 0 THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %, requested: %)', v_prod.name, v_prod.current_quantity, v_qty;
    END IF;

    -- Authoritative server-side price from products table
    v_unit_price := v_prod.selling_price_kobo;
    v_item_discount := GREATEST(0, COALESCE((v_item->>'discount_kobo')::bigint, 0));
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
      unit_cost_kobo, reference_type, reference_id, note, actor_id
    ) VALUES (
      p_business_id, v_prod.id, 'sale', -v_qty,
      v_prod.purchase_cost_kobo, 'sale', v_sale_id, v_receipt_no, v_user_id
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

  v_total := GREATEST(0, v_subtotal - GREATEST(0, COALESCE(p_discount_kobo, 0)));
  v_amount_paid := CASE
    WHEN p_payment_status = 'paid' THEN v_total
    WHEN p_payment_status = 'unpaid' THEN 0
    ELSE LEAST(v_total, GREATEST(0, COALESCE(p_amount_paid_kobo, 0)))
  END;

  UPDATE public.sales
  SET subtotal_kobo = v_subtotal,
      total_kobo = v_total,
      cogs_kobo = v_cogs,
      amount_paid_kobo = v_amount_paid
  WHERE id = v_sale_id;

  IF v_amount_paid > 0 THEN
    INSERT INTO public.payments (
      business_id, sale_id, customer_id, direction, method, amount_kobo, recorded_by
    ) VALUES (
      p_business_id, v_sale_id, p_customer_id, 'inflow', p_payment_method, v_amount_paid, v_user_id
    );
  END IF;

  IF p_customer_id IS NOT NULL AND (v_total - v_amount_paid) > 0 THEN
    UPDATE public.customers
    SET balance_kobo = balance_kobo + (v_total - v_amount_paid)
    WHERE id = p_customer_id AND business_id = p_business_id;
  END IF;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id,
    v_user_id,
    'sale.completed',
    'sale',
    v_sale_id,
    jsonb_build_object('receipt_no', v_receipt_no, 'total_kobo', v_total, 'amount_paid_kobo', v_amount_paid)
  );

  RETURN v_sale_id;
END;
$$;

-- 3. Atomic Purchase Creation (with optional immediate receipt)
CREATE OR REPLACE FUNCTION public.create_purchase_atomic(
  p_business_id uuid,
  p_supplier_id uuid DEFAULT NULL,
  p_reference_no text DEFAULT NULL,
  p_items jsonb DEFAULT '[]'::jsonb, -- [{product_id, quantity, unit_cost_kobo}]
  p_receive_now boolean DEFAULT false,
  p_payment_status text DEFAULT 'unpaid',
  p_amount_paid_kobo bigint DEFAULT 0,
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_purchase_id uuid;
  v_ref_no text;
  v_total bigint := 0;
  v_paid bigint := 0;
  v_item jsonb;
  v_qty integer;
  v_unit_cost bigint;
  v_line_total bigint;
  v_prod_id uuid;
BEGIN
  IF v_user_id IS NULL OR NOT public.has_business_role(p_business_id, ARRAY['owner', 'stock_manager']) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Purchase must include at least one item';
  END IF;

  v_ref_no := COALESCE(NULLIF(trim(p_reference_no), ''), 'PO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)));

  INSERT INTO public.purchases (
    business_id, supplier_id, reference_no, status, payment_status,
    amount_paid_kobo, total_kobo, notes, created_by
  ) VALUES (
    p_business_id, p_supplier_id, v_ref_no, 'ordered', p_payment_status,
    0, 0, p_notes, v_user_id
  )
  RETURNING id INTO v_purchase_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::integer;
    v_unit_cost := GREATEST(0, (v_item->>'unit_cost_kobo')::bigint);
    v_prod_id := (v_item->>'product_id')::uuid;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Purchase item quantity must be positive';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.products WHERE id = v_prod_id AND business_id = p_business_id) THEN
      RAISE EXCEPTION 'Product not found';
    END IF;

    v_line_total := v_qty * v_unit_cost;
    v_total := v_total + v_line_total;

    INSERT INTO public.purchase_items (
      business_id, purchase_id, product_id, quantity, unit_cost_kobo, line_total_kobo
    ) VALUES (
      p_business_id, v_purchase_id, v_prod_id, v_qty, v_unit_cost, v_line_total
    );
  END LOOP;

  v_paid := CASE
    WHEN p_payment_status = 'paid' THEN v_total
    WHEN p_payment_status = 'unpaid' THEN 0
    ELSE LEAST(v_total, GREATEST(0, COALESCE(p_amount_paid_kobo, 0)))
  END;

  UPDATE public.purchases
  SET total_kobo = v_total,
      amount_paid_kobo = v_paid
  WHERE id = v_purchase_id;

  IF p_receive_now THEN
    PERFORM public.receive_purchase_atomic(p_business_id, v_purchase_id);
  END IF;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id,
    v_user_id,
    'purchase.created',
    'purchase',
    v_purchase_id,
    jsonb_build_object('reference_no', v_ref_no, 'total_kobo', v_total, 'receive_now', p_receive_now)
  );

  RETURN v_purchase_id;
END;
$$;

-- 4. Atomic Customer Credit Payment
CREATE OR REPLACE FUNCTION public.record_customer_payment_atomic(
  p_business_id uuid,
  p_customer_id uuid,
  p_amount_kobo bigint,
  p_method text DEFAULT 'cash',
  p_note text DEFAULT NULL
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_cust record;
  v_new_balance bigint;
BEGIN
  IF v_user_id IS NULL OR NOT public.has_business_role(p_business_id, ARRAY['owner', 'cashier']) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_amount_kobo IS NULL OR p_amount_kobo <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  SELECT id, name, balance_kobo INTO v_cust
  FROM public.customers
  WHERE id = p_customer_id AND business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found';
  END IF;

  v_new_balance := GREATEST(0, v_cust.balance_kobo - p_amount_kobo);

  UPDATE public.customers
  SET balance_kobo = v_new_balance
  WHERE id = p_customer_id;

  INSERT INTO public.payments (
    business_id, customer_id, direction, method, amount_kobo, note, recorded_by
  ) VALUES (
    p_business_id, p_customer_id, 'inflow', p_method, p_amount_kobo, COALESCE(p_note, 'Customer credit payment'), v_user_id
  );

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    p_business_id,
    v_user_id,
    'customer.payment_recorded',
    'customer',
    p_customer_id,
    jsonb_build_object('customer', v_cust.name, 'amount_kobo', p_amount_kobo, 'new_balance_kobo', v_new_balance)
  );

  RETURN v_new_balance;
END;
$$;
