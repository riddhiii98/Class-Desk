-- ============================================================================
-- Club Desk (Sync Sphere PS-01) — Phase 4 Member Invite RPC Helper
-- ============================================================================

create or replace function public.add_club_member_by_email(
  p_club_id uuid,
  p_email text,
  p_role public.club_role default 'member',
  p_title text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_role public.club_role;
  v_caller_member_id uuid;
  v_target_user_id uuid;
  v_target_name text;
  v_member_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  v_caller_role := public.get_club_role(p_club_id);
  if v_caller_role is null or v_caller_role not in ('admin', 'secretary') then
    raise exception 'Only club admins or secretaries can add members';
  end if;

  if v_caller_role = 'secretary' and p_role in ('admin', 'secretary') then
    raise exception 'Secretaries can only assign Team Lead or Member roles';
  end if;

  select p.id, p.full_name
  into v_target_user_id, v_target_name
  from public.profiles p
  where lower(p.email) = lower(trim(p_email))
  limit 1;

  if v_target_user_id is null then
    raise exception 'No registered Club Desk user found with email "%". Ask them to register first.', trim(p_email);
  end if;

  insert into public.club_members (club_id, user_id, role, status, title, invited_by)
  values (p_club_id, v_target_user_id, p_role, 'active', nullif(trim(p_title), ''), auth.uid())
  on conflict (club_id, user_id) do update
    set status = 'active',
        role = case
          when v_caller_role = 'admin' then excluded.role
          else public.club_members.role
        end,
        title = coalesce(excluded.title, public.club_members.title)
  returning id into v_member_id;

  v_caller_member_id := public.current_club_member_id(p_club_id);
  insert into public.activity_logs (club_id, actor_id, action, entity_type, entity_id, summary)
  values (
    p_club_id,
    v_caller_member_id,
    'member.added',
    'club_member',
    v_member_id,
    'Added ' || coalesce(nullif(v_target_name, ''), trim(p_email)) || ' as ' || p_role::text
  );

  return v_member_id;
end;
$$;
