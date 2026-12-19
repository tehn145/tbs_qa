-- ============================================================================
-- TBS Group QMS (Trung tâm Giày Mẫu) — Supabase PostgreSQL Initialization SQL
-- Run this in Supabase SQL Editor, or apply via Prisma: npm run db:push
-- ============================================================================

-- Create private storage bucket for watermarked evidence photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('qms-evidence', 'qms-evidence', false)
ON CONFLICT (id) DO NOTHING;

-- Enable Row Level Security (RLS) on core QMS tables when accessed via Supabase client
ALTER TABLE IF EXISTS qc_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS cfa_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS style_critical_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS quality_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS smart_alerts ENABLE ROW LEVEL SECURITY;

-- Note: Our Next.js API Route Handlers connect using SUPABASE_SERVICE_ROLE_KEY / DATABASE_URL
-- with strict server-side RBAC enforcement + immutable edit_history audit logging.
-- Client-side anon access to QMS tables is intentionally blocked by default (zero public leak).
