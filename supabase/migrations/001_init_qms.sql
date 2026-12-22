-- ============================================================================
-- TBS Group QMS v2.3 (Trung tâm Giày Mẫu) — Supabase PostgreSQL Initialization
-- Địa chỉ: 5A Đường Đỗ Mười, Phường Dĩ An, Thành phố Hồ Chí Minh
-- Run this in Supabase SQL Editor AFTER running: npx prisma db push
-- ============================================================================

-- 1. Private storage bucket for watermarked evidence photos & LAB attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('qms-evidence', 'qms-evidence', false)
ON CONFLICT (id) DO NOTHING;

-- 2. Enable Row Level Security (RLS) on ALL QMS tables
ALTER TABLE IF EXISTS users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS user_workshops ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS workshops ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS defect_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS defect_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS style_critical_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS qc_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS cfa_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS quality_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS cap_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS recycle_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS lab_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS smart_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS audit_logs ENABLE ROW LEVEL SECURITY;

-- Note:
-- Our Next.js API Route Handlers connect using DATABASE_URL (Prisma) / SUPABASE_SERVICE_ROLE_KEY
-- with strict server-side RBAC enforcement + immutable edit_history + full Audit Log.
-- Client-side anon access to every table & storage bucket is blocked by default (zero public leak).
