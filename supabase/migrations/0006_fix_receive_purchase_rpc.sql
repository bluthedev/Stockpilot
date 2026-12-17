-- Fix typo in receive_purchase_atomic (v_business_id -> p_business_id in audit_logs insert).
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
  VALUES (p_business_id, v_user_id, 'purchase.received', 'purchase', p_purchase_id, jsonb_build_object('total_kobo', v_purchase.total_kobo));
END;
$$;
