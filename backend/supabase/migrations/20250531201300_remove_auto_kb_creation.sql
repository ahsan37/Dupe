/* ─────────────────────────────────────────────────────────────
   Updated create_dupe function to remove automatic KB creation
   Migration: 2025-05-31 20:13:00
   • Removed the automatic "Inbox" knowledge base creation
   • Dupe is created clean without any KBs
   ──────────────────────────────────────────────────────────── */
create or replace function public.create_dupe(
  p_display_name text default null
)
returns dupes
language plpgsql
security definer          -- allows INSERT even while RLS is on
set search_path = public  -- so we don't need schema‑qualified names
as $$
declare
  v_dupe dupes;
begin
  if exists (select 1 from dupes d where d.user_id = auth.uid()) then
    raise exception 'dupe_already_exists';
  end if;

  insert into dupes(user_id, display_name)
  values (auth.uid(), coalesce(p_display_name, 'My Dupe'))
  returning * into v_dupe;

  -- No automatic KB creation - user can create KBs as needed

  return v_dupe;
end;
$$; 