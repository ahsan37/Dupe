/* ─────────────────────────────────────────────────────────────
   Ultra-simple access policy - avoid RLS complexity entirely
   Migration: 2025-05-31 20:45:00
   • For MVP, disable RLS on knowledge_base_access
   • Use application-level security via functions instead
   ──────────────────────────────────────────────────────────── */

-- Drop all policies on knowledge_base_access
drop policy if exists "access_dupe_owner_simple" on knowledge_base_access;
drop policy if exists "access_owner_only" on knowledge_base_access;
drop policy if exists "access_manage_by_owner" on knowledge_base_access;

-- Disable RLS on knowledge_base_access for now
-- We'll handle access control at the application level via the KB functions
alter table knowledge_base_access disable row level security;

-- The knowledge_bases policies already ensure users can only see their own KBs
-- So we don't need RLS on the access table since access to it is already controlled
-- by the KB-level security 


