-- TradeDiary Pro — Safe RLS Migration (2026-12-05)
-- Pre-check (read-only): verify 0 rows have user_id IS NULL before applying policies:
--   SELECT 'trades' AS tbl, count(*) AS null_user_ids FROM public.trades WHERE user_id IS NULL
--   UNION ALL
--   SELECT 'traders_diary_meta', count(*) FROM public.traders_diary_meta WHERE user_id IS NULL
--   UNION ALL
--   SELECT 'contact_submissions', count(*) FROM public.contact_submissions WHERE user_id IS NULL;

-- 1. Drop any permissive policies that use USING (true) / WITH CHECK (true)
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('trades', 'traders_diary_meta', 'contact_submissions')
      AND (qual = 'true' OR with_check = 'true')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Enable access to everyone" ON public.trades;
DROP POLICY IF EXISTS "Enable access to everyone" ON public.traders_diary_meta;
DROP POLICY IF EXISTS "Enable access to everyone" ON public.contact_submissions;

-- 2. Enable Row Level Security on all user tables
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traders_diary_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;

-- 3. Strict per-user policies for public.trades
DROP POLICY IF EXISTS "trades_select_own" ON public.trades;
CREATE POLICY "trades_select_own" ON public.trades
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "trades_insert_own" ON public.trades;
CREATE POLICY "trades_insert_own" ON public.trades
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "trades_update_own" ON public.trades;
CREATE POLICY "trades_update_own" ON public.trades
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "trades_delete_own" ON public.trades;
CREATE POLICY "trades_delete_own" ON public.trades
  FOR DELETE USING (auth.uid() = user_id);

-- 4. Strict per-user policies for public.traders_diary_meta
DROP POLICY IF EXISTS "meta_select_own" ON public.traders_diary_meta;
CREATE POLICY "meta_select_own" ON public.traders_diary_meta
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "meta_insert_own" ON public.traders_diary_meta;
CREATE POLICY "meta_insert_own" ON public.traders_diary_meta
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "meta_update_own" ON public.traders_diary_meta;
CREATE POLICY "meta_update_own" ON public.traders_diary_meta
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "meta_delete_own" ON public.traders_diary_meta;
CREATE POLICY "meta_delete_own" ON public.traders_diary_meta
  FOR DELETE USING (auth.uid() = user_id);

-- 5. Strict per-user policies for public.contact_submissions
DROP POLICY IF EXISTS "contact_select_own" ON public.contact_submissions;
CREATE POLICY "contact_select_own" ON public.contact_submissions
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "contact_insert_own" ON public.contact_submissions;
CREATE POLICY "contact_insert_own" ON public.contact_submissions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "contact_update_own" ON public.contact_submissions;
CREATE POLICY "contact_update_own" ON public.contact_submissions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "contact_delete_own" ON public.contact_submissions;
CREATE POLICY "contact_delete_own" ON public.contact_submissions
  FOR DELETE USING (auth.uid() = user_id);
