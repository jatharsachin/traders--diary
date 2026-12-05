import pg from 'pg';

const createTableSQL = `
-- Create trades table matching supabaseClient.ts lowercase schema
CREATE TABLE IF NOT EXISTS public.trades (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  entrytime TEXT NOT NULL,
  exittime TEXT NOT NULL,
  segment TEXT NOT NULL,
  product TEXT NOT NULL,
  action TEXT NOT NULL,
  symbol TEXT NOT NULL,
  qty BIGINT NOT NULL,
  entryprice DOUBLE PRECISION NOT NULL,
  exitprice DOUBLE PRECISION NOT NULL,
  slippagepoints DOUBLE PRECISION DEFAULT 0,
  stoploss DOUBLE PRECISION DEFAULT 0,
  target DOUBLE PRECISION DEFAULT 0,
  strategy TEXT,
  rulesfollowed TEXT[],
  emotion TEXT,
  mistake TEXT,
  notes TEXT,
  isexpiryday BOOLEAN NOT NULL DEFAULT false,
  durationminutes BIGINT NOT NULL DEFAULT 0,
  grosspnl DOUBLE PRECISION NOT NULL DEFAULT 0,
  brokerage DOUBLE PRECISION NOT NULL DEFAULT 0,
  taxes DOUBLE PRECISION NOT NULL DEFAULT 0,
  netpnl DOUBLE PRECISION NOT NULL DEFAULT 0,
  roi DOUBLE PRECISION NOT NULL DEFAULT 0,
  actualrr DOUBLE PRECISION NOT NULL DEFAULT 0,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.traders_diary_meta (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (user_id, key)
);

CREATE TABLE IF NOT EXISTS public.contact_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traders_diary_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;

-- Drop any legacy permissive policies
DROP POLICY IF EXISTS "Enable access to everyone" ON public.trades;

-- Strict per-user RLS policies (auth.uid() = user_id)
DROP POLICY IF EXISTS "trades_select_own" ON public.trades;
CREATE POLICY "trades_select_own" ON public.trades FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "trades_insert_own" ON public.trades;
CREATE POLICY "trades_insert_own" ON public.trades FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "trades_update_own" ON public.trades;
CREATE POLICY "trades_update_own" ON public.trades FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "trades_delete_own" ON public.trades;
CREATE POLICY "trades_delete_own" ON public.trades FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "meta_select_own" ON public.traders_diary_meta;
CREATE POLICY "meta_select_own" ON public.traders_diary_meta FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "meta_insert_own" ON public.traders_diary_meta;
CREATE POLICY "meta_insert_own" ON public.traders_diary_meta FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "meta_update_own" ON public.traders_diary_meta;
CREATE POLICY "meta_update_own" ON public.traders_diary_meta FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "meta_delete_own" ON public.traders_diary_meta;
CREATE POLICY "meta_delete_own" ON public.traders_diary_meta FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "contact_select_own" ON public.contact_submissions;
CREATE POLICY "contact_select_own" ON public.contact_submissions FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "contact_insert_own" ON public.contact_submissions;
CREATE POLICY "contact_insert_own" ON public.contact_submissions FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "contact_update_own" ON public.contact_submissions;
CREATE POLICY "contact_update_own" ON public.contact_submissions FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "contact_delete_own" ON public.contact_submissions;
CREATE POLICY "contact_delete_own" ON public.contact_submissions FOR DELETE USING (auth.uid() = user_id);
`;

async function main() {
  const connectionString = process.argv[2];

  if (!connectionString) {
    console.error("ERROR: Please provide your Supabase PostgreSQL connection string.");
    console.log("Usage: node scripts/setup-db.js \"postgresql://postgres:[YOUR-PASSWORD]@db.xxxx.supabase.co:5432/postgres\"");
    process.exit(1);
  }

  console.log("Connecting to Supabase PostgreSQL database...");
  const client = new pg.Client({
    connectionString: connectionString,
    ssl: {
      rejectUnauthorized: false
    }
  });

  try {
    await client.connect();
    console.log("Connected successfully!");
    console.log("Creating tables and strict RLS policies...");
    await client.query(createTableSQL);
    console.log("SUCCESS: Safe database schema and strict per-user RLS policies deployed.");
  } catch (err) {
    console.error("ERROR: Failed to deploy database schema:");
    console.error(err);
  } finally {
    await client.end();
  }
}

main();
