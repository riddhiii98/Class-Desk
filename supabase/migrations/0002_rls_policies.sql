-- ============================================================================
-- Club Desk (Sync Sphere PS-01) — Row Level Security & Secure Workspace RPCs
-- ============================================================================

-- Helper functions (SECURITY DEFINER to avoid recursive RLS lookups)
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

-- Atomic workspace creation RPC: prevents self-assigning admin on arbitrary clubs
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
  v_slug text;
  v_club_id uuid;
  v_member_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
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
  values (v_club_id, v_user_id, 'admin', 'active', 'Club Administrator')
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

-- 1. profiles: users see themselves & fellow club members; only edit own profile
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

create policy "profiles_update_own"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- 2. clubs: members can read; only admins can update/delete
create policy "clubs_select_member"
  on public.clubs for select
  using (public.is_club_member(id));

create policy "clubs_update_admin"
  on public.clubs for update
  using (public.has_club_role(id, array['admin'::public.club_role]))
  with check (public.has_club_role(id, array['admin'::public.club_role]));

create policy "clubs_delete_admin"
  on public.clubs for delete
  using (public.has_club_role(id, array['admin'::public.club_role]));

-- 3. club_members: members read; only admin/secretary manage (users cannot elevate own role)
create policy "club_members_select_member"
  on public.club_members for select
  using (public.is_club_member(club_id));

create policy "club_members_insert_admin_or_secretary"
  on public.club_members for insert
  with check (
    public.has_club_role(club_id, array['admin'::public.club_role])
    or (
      public.has_club_role(club_id, array['secretary'::public.club_role])
      and role in ('team_lead'::public.club_role, 'member'::public.club_role)
    )
  );

create policy "club_members_update_admin_only"
  on public.club_members for update
  using (public.has_club_role(club_id, array['admin'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role]));

create policy "club_members_delete_admin_only"
  on public.club_members for delete
  using (public.has_club_role(club_id, array['admin'::public.club_role]));

-- 4 & 5. teams & team_members
create policy "teams_select_member"
  on public.teams for select
  using (public.is_club_member(club_id));

create policy "teams_write_leads"
  on public.teams for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role]));

create policy "team_members_select_member"
  on public.team_members for select
  using (public.is_club_member(club_id));

create policy "team_members_write_leads"
  on public.team_members for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role]));

-- 6. events & event_teams
create policy "events_select_member"
  on public.events for select
  using (public.is_club_member(club_id));

create policy "events_write_secretary_admin"
  on public.events for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]));

create policy "event_teams_select_member"
  on public.event_teams for select
  using (public.is_club_member(club_id));

create policy "event_teams_write_secretary_admin"
  on public.event_teams for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]));

-- 7. tasks: members read club tasks; leads+ create/assign/delete; assignee can update status on own tasks
create policy "tasks_select_member"
  on public.tasks for select
  using (public.is_club_member(club_id));

create policy "tasks_insert_leads"
  on public.tasks for insert
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role]));

create policy "tasks_update_leads_or_assignee"
  on public.tasks for update
  using (
    public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role])
    or assignee_id = public.current_club_member_id(club_id)
  )
  with check (
    public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role])
    or assignee_id = public.current_club_member_id(club_id)
  );

create policy "tasks_delete_leads"
  on public.tasks for delete
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role]));

-- 8 & 9. task_comments & task_attachments
create policy "task_comments_select_member"
  on public.task_comments for select
  using (public.is_club_member(club_id));

create policy "task_comments_insert_member"
  on public.task_comments for insert
  with check (
    public.is_club_member(club_id)
    and author_id = public.current_club_member_id(club_id)
  );

create policy "task_comments_delete_author_or_admin"
  on public.task_comments for delete
  using (
    author_id = public.current_club_member_id(club_id)
    or public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role])
  );

create policy "task_attachments_select_member"
  on public.task_attachments for select
  using (public.is_club_member(club_id));

create policy "task_attachments_insert_member"
  on public.task_attachments for insert
  with check (
    public.is_club_member(club_id)
    and uploaded_by = public.current_club_member_id(club_id)
  );

-- 10. blockers: any club member can report; leads/secretaries/admins manage & resolve
create policy "blockers_select_member"
  on public.blockers for select
  using (public.is_club_member(club_id));

create policy "blockers_insert_member"
  on public.blockers for insert
  with check (
    public.is_club_member(club_id)
    and reported_by = public.current_club_member_id(club_id)
  );

create policy "blockers_update_leads_or_reporter"
  on public.blockers for update
  using (
    public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role])
    or reported_by = public.current_club_member_id(club_id)
  )
  with check (
    public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role])
    or reported_by = public.current_club_member_id(club_id)
  );

-- 11. announcements: members read; secretary/admin publish & manage
create policy "announcements_select_member"
  on public.announcements for select
  using (public.is_club_member(club_id));

create policy "announcements_write_secretary_admin"
  on public.announcements for all
  using (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]))
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]));

-- 12. notifications: user sees & marks only their own notifications
create policy "notifications_select_own"
  on public.notifications for select
  using (user_id = auth.uid());

create policy "notifications_update_own"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notifications_insert_member_scoped"
  on public.notifications for insert
  with check (public.is_club_member(club_id));

-- 13. activity_logs: club members read & append
create policy "activity_logs_select_member"
  on public.activity_logs for select
  using (public.is_club_member(club_id));

create policy "activity_logs_insert_member"
  on public.activity_logs for insert
  with check (public.is_club_member(club_id));

-- 14. event_reports: club members read; secretary/admin create
create policy "event_reports_select_member"
  on public.event_reports for select
  using (public.is_club_member(club_id));

create policy "event_reports_insert_secretary_admin"
  on public.event_reports for insert
  with check (public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]));

-- 15. event_templates: global (club_id is null) or own club templates
create policy "event_templates_select"
  on public.event_templates for select
  using (club_id is null or public.is_club_member(club_id));

create policy "event_templates_write_secretary_admin"
  on public.event_templates for all
  using (club_id is not null and public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]))
  with check (club_id is not null and public.has_club_role(club_id, array['admin'::public.club_role, 'secretary'::public.club_role]));
