-- CivicFix AI - Supabase Database Table Schema
-- Copy and paste this into your Supabase Dashboard -> SQL Editor and click Run

CREATE TABLE IF NOT EXISTS public.issues (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  severity TEXT NOT NULL,
  description TEXT,
  location JSONB NOT NULL,
  report_count INT DEFAULT 1,
  status TEXT DEFAULT 'reported',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  before_image TEXT,
  after_image TEXT,
  ai_insight TEXT,
  department TEXT
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;

-- Drop policy if already exists to avoid duplication
DROP POLICY IF EXISTS "Allow public read and write access for CivicFix AI" ON public.issues;

-- Create policy allowing anonymous client read/write access
CREATE POLICY "Allow public read and write access for CivicFix AI"
ON public.issues
FOR ALL
USING (true)
WITH CHECK (true);
