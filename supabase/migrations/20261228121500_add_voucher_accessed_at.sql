-- Track when and how many times a customer accessed their own voucher
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS voucher_accessed_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS voucher_access_count INTEGER NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.track_voucher_access(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.orders
  SET
    voucher_accessed_at = now(),
    voucher_access_count = COALESCE(voucher_access_count, 0) + 1
  WHERE id = p_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.track_voucher_access(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_voucher_access(UUID) TO anon, authenticated;
