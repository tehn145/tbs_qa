-- ============================================================================
-- TBS Group QMS v2.5 — Cloud State Persistence for Vercel Serverless
-- Run this in Supabase SQL Editor to enable zero-data-loss cloud sync
-- (Strictly server-side via SUPABASE_SERVICE_ROLE_KEY; RLS blocks anon access)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.qms_app_state (
  id TEXT PRIMARY KEY,
  state_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.qms_app_state ENABLE ROW LEVEL SECURITY;

-- No public/anon policies => only server-side SUPABASE_SERVICE_ROLE_KEY can read/write.
