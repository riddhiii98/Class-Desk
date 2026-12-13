-- ============================================================================
-- Club Desk (Sync Sphere PS-01) — Row Level Security & Secure Workspace RPCs
-- Policy: Only Admin or Team Lead may mutate club features;
--         Only Team Leaders may create a new club workspace.
-- ============================================================================

create or replace function public.is_club_member(target_club_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.club_members cm
    where cm.club_id = target_club_id
      and cm.user_id = auth.uid()
      and cm.status = 'active'
  );
$$;

create or replace function public.get_club_role(target_club_id uuid)
returns public.club_role
language sql
stable
security definer
set search_path = public
as $$
  select cm.role
  from public.club_members cm
  where cm.club_id = target_club_id
    and cm.user_id = auth.uid()
    and cm.status = 'active'
  limit 1;
$$;

create or replace function public.has_club_role(target_club_id uuid, allowed_roles public.club_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.club_members cm
    where cm.club_id = target_club_id
      and cm.user_id = auth.uid()
      and cm.status = 'active'
      and cm.role = any(allowed_roles)
  );
$$;

create or replace function public.current_club_member_id(target_club_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select cm.id
  from public.club_members cm
  where cm.club_id = target_club_id
    and cm.user_id = auth.uid()
    and cm.status = 'active'
  limit 1;
$$;

-- Atomic workspace creation RPC: restricted strictly to Team Leaders
create or replace function public.create_club_workspace(
  p_name text,
  p_tagline text default 'One Platform. Every Club. Everything Organized.',
  p_institution_name text default null,
  p_term_label text default 'Academic Year 2026-27'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_team_lead boolean;
  v_slug text;
  v_club_id uuid;
  v_member_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select exists (
    select 1
    from public.club_members cm
    where cm.user_id = v_user_id
      and cm.status = 'active'
      and cm.role = 'team_lead'::public.club_role
  )
  into v_is_team_lead;

  if not v_is_team_lead then
    raise exception 'Only Team Leaders can add a new club';
  end if;

  if char_length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'Club name must be at least 2 characters';
  end if;

  v_slug := regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from v_slug);
  if v_slug = '' then
    v_slug := 'club';
  end if;
  v_slug := v_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

  insert into public.clubs (name, slug, tagline, institution_name, term_label, created_by)
  values (
    trim(p_name),
    v_slug,
    coalesce(nullif(trim(p_tagline), ''), 'One Platform. Every Club. Everything Organized.'),
    nullif(trim(p_institution_name), ''),
    coalesce(nullif(trim(p_term_label), ''), 'Academic Year 2026-27'),
    v_user_id
  )
  returning id into v_club_id;

  insert into public.club_members (club_id, user_id, role, status, title)
  values (v_club_id, v_user_id, 'team_lead', 'active', 'Team Leader')
  returning id into v_member_id;

  insert into public.activity_logs (club_id, actor_id, action, entity_type, entity_id, summary)
  values (v_club_id, v_member_id, 'club.created', 'club', v_club_id, 'Created club workspace "' || trim(p_name) || '"');

  return v_club_id;
end;
$$;

-- Enable RLS across all workspace tables
alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.events enable row level security;
alter table public.event_teams enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_attachments enable row level security;
alter table public.blockers enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.event_reports enable row level security;
alter table public.event_templates enable row level security;

-- 1. profiles: users see themselves & fellow club members; only admin/team_lead can edit own profile
create policy "profiles_select_self_or_fellow"
  on public.profiles for select
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.club_members cm1
      join public.club_members cm2 on cm1.club_id = cm2.club_id
      where cm1.user_id = auth.uid()
        and cm1.status = 'active'
        and cm2.user_id = public.profiles.id
    )
  );

create policy "profiles_update_own_privileged"
  on public.profiles for update
  using (
    id = auth.uid()
    and exists (
      select 1
      from public.club_members cm
      where cm.user_id = auth.uid()
        and cm.status = 'active'
        and cm.role in ('admin'::public.club_role, 'team_lead'::public.club_role)
    )
  )
  with check (id = auth.uid());

-- 2. clubs: members read; admin or team_lead manage
create policy "clubs_select_member"
  on public.clubs for select
  using (public.is_club_member(id));

create policy "clubs_update_admin_or_lead"
  on public.clubs for update
  using (public.has_club_role(id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

create policy "clubs_delete_admin_or_lead"
  on public.clubs for delete
  using (public.has_club_role(id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 3. club_members: members read; only admin or team_lead manage
create policy "club_members_select_member"
  on public.club_members for select
  using (public.is_club_member(club_id));

create policy "club_members_insert_admin_or_lead"
  on public.club_members for insert
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

create policy "club_members_update_admin_or_lead"
  on public.club_members for update
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

create policy "club_members_delete_admin_or_lead"
  on public.club_members for delete
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 4 & 5. teams & team_members
create policy "teams_select_member"
  on public.teams for select
  using (public.is_club_member(club_id));

create policy "teams_write_admin_or_lead"
  on public.teams for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

create policy "team_members_select_member"
  on public.team_members for select
  using (public.is_club_member(club_id));

create policy "team_members_write_admin_or_lead"
  on public.team_members for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 6. events & event_teams
create policy "events_select_member"
  on public.events for select
  using (public.is_club_member(club_id));

create policy "events_write_admin_or_lead"
  on public.events for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

create policy "event_teams_select_member"
  on public.event_teams for select
  using (public.is_club_member(club_id));

create policy "event_teams_write_admin_or_lead"
  on public.event_teams for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 7. tasks: members read; only admin or team_lead mutate
create policy "tasks_select_member"
  on public.tasks for select
  using (public.is_club_member(club_id));

create policy "tasks_write_admin_or_lead"
  on public.tasks for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 8 & 9. task_comments & task_attachments: members read; only admin or team_lead write
create policy "task_comments_select_member"
  on public.task_comments for select
  using (public.is_club_member(club_id));

create policy "task_comments_write_admin_or_lead"
  on public.task_comments for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

create policy "task_attachments_select_member"
  on public.task_attachments for select
  using (public.is_club_member(club_id));

create policy "task_attachments_write_admin_or_lead"
  on public.task_attachments for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 10. blockers: members read; only admin or team_lead write
create policy "blockers_select_member"
  on public.blockers for select
  using (public.is_club_member(club_id));

create policy "blockers_write_admin_or_lead"
  on public.blockers for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 11. announcements: members read; only admin or team_lead write
create policy "announcements_select_member"
  on public.announcements for select
  using (public.is_club_member(club_id));

create policy "announcements_write_admin_or_lead"
  on public.announcements for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 12. notifications: user reads own; admin or team_lead can dispatch scoped notifications
create policy "notifications_select_own"
  on public.notifications for select
  using (user_id = auth.uid());

create policy "notifications_update_own"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notifications_insert_admin_or_lead"
  on public.notifications for insert
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 13. activity_logs: club members read; admin or team_lead append
create policy "activity_logs_select_member"
  on public.activity_logs for select
  using (public.is_club_member(club_id));

create policy "activity_logs_insert_admin_or_lead"
  on public.activity_logs for insert
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 14. event_reports: club members read; admin or team_lead create/delete
create policy "event_reports_select_member"
  on public.event_reports for select
  using (public.is_club_member(club_id));

create policy "event_reports_write_admin_or_lead"
  on public.event_reports for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));

-- 15. event_templates: global or own club read; admin or team_lead write
create policy "event_templates_select"
  on public.event_templates for select
  using (club_id is null or public.is_club_member(club_id));

create policy "event_templates_write_admin_or_lead"
  on public.event_templates for all
  using (club_id is not null and public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]))
  with check (club_id is not null and public.has_club_role(club_id, array['admin'::public.club_role, 'team_lead'::public.club_role]));
