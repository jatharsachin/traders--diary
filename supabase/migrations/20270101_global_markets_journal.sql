-- TradeDiary Pro — Global Markets Journal (Perpetual Futures & Forex)
-- ADDITIVE MIGRATION ONLY — PENDING REVIEW. DO NOT RUN REMOTELY WITHOUT APPROVAL.
-- Strict isolation: ZERO foreign keys, triggers, or cascades touching `trades`,
-- `traders_diary_meta`, `restore_diary_trades`, or any existing Indian-market table.

CREATE TABLE IF NOT EXISTS public.gm_accounts (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id text NOT NULL,
  venue_name text NOT NULL,
  nickname text NOT NULL,
  market_type text NOT NULL CHECK (market_type IN ('perpetual_futures', 'forex')),
  account_currency text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  is_default boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  logo_data_url text,
  active_fee_schedule_id text NOT NULL,
  fee_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  legal_note text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gm_contracts (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id text NOT NULL,
  market_type text NOT NULL CHECK (market_type IN ('perpetual_futures', 'forex')),
  underlying text NOT NULL,
  venue_symbol text NOT NULL,
  contract_type text NOT NULL,
  base_unit text NOT NULL,
  price_currency text NOT NULL,
  settlement_currency text NOT NULL,
  margin_currency text NOT NULL,
  quantity_mode text NOT NULL CHECK (quantity_mode IN ('base_units', 'contracts', 'lots')),
  units_per_contract text NOT NULL,
  tick_size text,
  qty_step text,
  min_qty text,
  price_precision integer NOT NULL DEFAULT 2,
  qty_precision integer NOT NULL DEFAULT 6,
  pip_size text,
  conversion_convention text NOT NULL DEFAULT 'manual_rate',
  settlement_method text NOT NULL DEFAULT 'cash_linear',
  source text NOT NULL DEFAULT '',
  effective_from date NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  missing_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gm_positions (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES public.gm_accounts(id) ON DELETE RESTRICT,
  contract_id text NOT NULL,
  market_type text NOT NULL CHECK (market_type IN ('perpetual_futures', 'forex')),
  direction text NOT NULL CHECK (direction IN ('long', 'short')),
  status text NOT NULL CHECK (status IN ('open', 'closed', 'liquidated')),
  opened_at_utc timestamptz NOT NULL,
  closed_at_utc timestamptz,
  currency text NOT NULL,
  payload jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gm_fills (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  position_id text NOT NULL REFERENCES public.gm_positions(id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES public.gm_accounts(id) ON DELETE RESTRICT,
  execution_id text,
  executed_at_utc timestamptz NOT NULL,
  payload jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS gm_fills_account_exec_uidx
  ON public.gm_fills (account_id, execution_id)
  WHERE execution_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.gm_cash_events (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES public.gm_accounts(id) ON DELETE RESTRICT,
  position_id text,
  type text NOT NULL,
  amount text NOT NULL,
  currency text NOT NULL,
  occurred_at_utc timestamptz NOT NULL,
  execution_id text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gm_fx_rates (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  from_currency text NOT NULL,
  to_currency text NOT NULL,
  rate text NOT NULL,
  as_of_utc timestamptz NOT NULL,
  source text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('settlement', 'reporting'))
);

CREATE TABLE IF NOT EXISTS public.gm_import_batches (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id text NOT NULL REFERENCES public.gm_accounts(id) ON DELETE RESTRICT,
  file_name text NOT NULL,
  imported_at_utc timestamptz NOT NULL DEFAULT now(),
  fill_count integer NOT NULL DEFAULT 0,
  cash_event_count integer NOT NULL DEFAULT 0,
  skipped_duplicates integer NOT NULL DEFAULT 0
);

-- Enable Row Level Security on every new table (deny anonymous access by default)
ALTER TABLE public.gm_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gm_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gm_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gm_fills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gm_cash_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gm_fx_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gm_import_batches ENABLE ROW LEVEL SECURITY;

-- Owner-only policies for gm_accounts
DROP POLICY IF EXISTS gm_accounts_owner_all ON public.gm_accounts;
CREATE POLICY gm_accounts_owner_all ON public.gm_accounts
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Owner-only policies for gm_contracts
DROP POLICY IF EXISTS gm_contracts_owner_all ON public.gm_contracts;
CREATE POLICY gm_contracts_owner_all ON public.gm_contracts
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Owner-only policies for gm_positions (verifies account ownership)
DROP POLICY IF EXISTS gm_positions_owner_all ON public.gm_positions;
CREATE POLICY gm_positions_owner_all ON public.gm_positions
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.gm_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );

-- Owner-only policies for gm_fills (verifies position & account ownership)
DROP POLICY IF EXISTS gm_fills_owner_all ON public.gm_fills;
CREATE POLICY gm_fills_owner_all ON public.gm_fills
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.gm_positions p
      WHERE p.id = position_id AND p.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.gm_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );

-- Owner-only policies for gm_cash_events (verifies account ownership)
DROP POLICY IF EXISTS gm_cash_events_owner_all ON public.gm_cash_events;
CREATE POLICY gm_cash_events_owner_all ON public.gm_cash_events
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.gm_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );

-- Owner-only policies for gm_fx_rates
DROP POLICY IF EXISTS gm_fx_rates_owner_all ON public.gm_fx_rates;
CREATE POLICY gm_fx_rates_owner_all ON public.gm_fx_rates
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Owner-only policies for gm_import_batches
DROP POLICY IF EXISTS gm_import_batches_owner_all ON public.gm_import_batches;
CREATE POLICY gm_import_batches_owner_all ON public.gm_import_batches
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.gm_accounts a
      WHERE a.id = account_id AND a.user_id = auth.uid()
    )
  );
