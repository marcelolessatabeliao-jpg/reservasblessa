-- ============================================================================
-- PROGRAMA DE CASHBACK UNIFICADO (MENSALIDADES LESSA CLUB + RESERVAS)
-- Chave unificada: CPF (somente dígitos)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.club_cashback_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cpf text NOT NULL,
  subscription_code text,
  customer_name text NOT NULL DEFAULT '',
  customer_phone text,
  tx_type text NOT NULL CHECK (tx_type IN ('EARN', 'REDEEM', 'ADJUST')),
  source text NOT NULL,
  amount numeric(10, 2) NOT NULL CHECK (amount >= 0),
  reference_id text,
  description text,
  expires_at timestamptz,
  created_by text DEFAULT 'SYSTEM',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cashback_ledger_cpf_created
  ON public.club_cashback_ledger (cpf, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cashback_ledger_sub_code
  ON public.club_cashback_ledger (subscription_code)
  WHERE subscription_code IS NOT NULL;

-- Garante idempotência: a mesma fatura ou reserva nunca gera cashback duplicado
CREATE UNIQUE INDEX IF NOT EXISTS uq_cashback_ledger_reference_id
  ON public.club_cashback_ledger (reference_id)
  WHERE reference_id IS NOT NULL;

ALTER TABLE public.club_cashback_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all cashback ledger access" ON public.club_cashback_ledger;
CREATE POLICY "Allow all cashback ledger access"
  ON public.club_cashback_ledger
  FOR ALL
  USING (true)
  WITH CHECK (true);
