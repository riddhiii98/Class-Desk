-- ============================================================================
-- Club Desk (Sync Sphere PS-01) â€” Initial Relational PostgreSQL Schema
-- ============================================================================

create extension if not exists "pgcrypto";

-- Canonical enumerations
create type public.club_role as enum ('admin', 'secretary', 'team_lead', 'member');
create type public.membership_status as enum ('active', 'invited', 'inactive');
create type public.event_status as enum ('planning', 'active', 'completed', 'cancelled');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.task_status as enum ('pending', 'in_progress', 'blocked', 'completed');
create type public.blocker_urgency as enum ('low', 'medium', 'high', 'critical');
create type public.blocker_status as enum ('open', 'under_review', 'in_progress', 'resolved');
create type public.announcement_priority as enum ('normal', 'important', 'urgent');

-- Reusable updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  avatar_url text,
  phone text,
  department text,
  graduation_year integer check (graduation_year is null or (graduation_year >= 2000 and graduation_year <= 2100)),
  bio text,
  notification_preferences jsonb not null default '{"task_assigned": true, "deadline_reminder": true, "blocker_updates": true, "announcements": true}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. clubs
create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  tagline text not null default 'One Platform. Every Club. Everything Organized.',
  description text,
  institution_name text,
  college_name text,
  term_label text not null default 'Academic Year 2026-27',
  logo_url text,
  settings jsonb not null default '{"allow_member_blocker_reports": true, "default_reminder_hours": 24}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3. club_members
create table public.club_members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.club_role not null default 'member',
  status public.membership_status not null default 'active',
  title text,
  invited_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (club_id, user_id)
);

-- 4. teams
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  description text,
  lead_member_id uuid references public.club_members(id) on delete set null,
  color text not null default '#2563EB',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (club_id, name)
);

-- 5. team_members
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  member_id uuid not null references public.club_members(id) on delete cascade,
  joined_at timestamptz not null default timezone('utc', now()),
  unique (team_id, member_id)
);

-- 6. events
create table public.events (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 2),
  description text,
  category text not null default 'General',
  starts_at timestamptz not null,
  ends_at timestamptz,
  venue text,
  organizer_id uuid references public.club_members(id) on delete set null,
  status public.event_status not null default 'planning',
  checklist jsonb not null default '[]'::jsonb,
  created_by uuid references public.club_members(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (ends_at is null or ends_at >= starts_at)
);

-- Relational event-to-team assignments
create table public.event_teams (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  assigned_at timestamptz not null default timezone('utc', now()),
  unique (event_id, team_id)
);

-- 7. tasks
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  assignee_id uuid references public.club_members(id) on delete set null,
  created_by uuid references public.club_members(id) on delete set null,
  title text not null check (char_length(trim(title)) >= 2),
  description text,
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'pending',
  start_date date,
  due_date timestamptz,
  position integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. task_comments
create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid references public.club_members(id) on delete set null,
  body text not null check (char_length(trim(body)) >= 1),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 9. task_attachments
create table public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  uploaded_by uuid references public.club_members(id) on delete set null,
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 26214400),
  created_at timestamptz not null default timezone('utc', now())
);

-- 10. blockers
create table public.blockers (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  reported_by uuid references public.club_members(id) on delete set null,
  owner_id uuid references public.club_members(id) on delete set null,
  title text not null check (char_length(trim(title)) >= 2),
  description text not null,
  urgency public.blocker_urgency not null default 'medium',
  status public.blocker_status not null default 'open',
  resolution_notes text,
  resolved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 11. announcements
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  author_id uuid references public.club_members(id) on delete set null,
  title text not null check (char_length(trim(title)) >= 2),
  body text not null,
  pinned boolean not null default false,
  priority public.announcement_priority not null default 'normal',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 12. notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  entity_type text,
  entity_id uuid,
  dedupe_key text,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create unique index notifications_dedupe_idx
  on public.notifications(user_id, dedupe_key)
  where dedupe_key is not null;

-- 13. activity_logs
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  actor_id uuid references public.club_members(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

-- 14. event_reports
create table public.event_reports (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  generated_by uuid references public.club_members(id) on delete set null,
  health_status text not null check (health_status in ('on_track', 'needs_attention', 'at_risk')),
  metrics jsonb not null default '{}'::jsonb,
  summary_markdown text not null,
  is_ai_generated boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

-- 15. event_templates
create table public.event_templates (
  id uuid primary key default gen_random_uuid(),
  club_id uuid references public.clubs(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  category text not null default 'General',
  description text,
  default_checklist jsonb not null default '[]'::jsonb,
  default_tasks jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

-- Performance indexes
create index idx_club_members_user on public.club_members(user_id, status);
create index idx_club_members_club_role on public.club_members(club_id, role, status);
create index idx_teams_club on public.teams(club_id);
create index idx_team_members_team on public.team_members(team_id);
create index idx_events_club_starts on public.events(club_id, starts_at);
create index idx_events_club_status on public.events(club_id, status);
create index idx_tasks_club_status on public.tasks(club_id, status);
create index idx_tasks_event on public.tasks(event_id);
create index idx_tasks_assignee_due on public.tasks(assignee_id, due_date);
create index idx_blockers_club_status on public.blockers(club_id, status, urgency);
create index idx_announcements_club_pinned on public.announcements(club_id, pinned desc, created_at desc);
create index idx_notifications_user_unread on public.notifications(user_id, is_read, created_at desc);
create index idx_activity_logs_club_created on public.activity_logs(club_id, created_at desc);

-- Updated-at triggers
create trigger trg_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_clubs_updated_at before update on public.clubs for each row execute function public.set_updated_at();
create trigger trg_club_members_updated_at before update on public.club_members for each row execute function public.set_updated_at();
create trigger trg_teams_updated_at before update on public.teams for each row execute function public.set_updated_at();
create trigger trg_events_updated_at before update on public.events for each row execute function public.set_updated_at();
create trigger trg_tasks_updated_at before update on public.tasks for each row execute function public.set_updated_at();
create trigger trg_task_comments_updated_at before update on public.task_comments for each row execute function public.set_updated_at();
create trigger trg_blockers_updated_at before update on public.blockers for each row execute function public.set_updated_at();
create trigger trg_announcements_updated_at before update on public.announcements for each row execute function public.set_updated_at();

-- Auto-create profile row on Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    coalesce(new.email, ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case
          when public.profiles.full_name = '' then excluded.full_name
          else public.profiles.full_name
        end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ============================================================================
-- Club Desk (Sync Sphere PS-01) â€” Row Level Security & Secure Workspace RPCs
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


-- ============================================================================
-- Club Desk (Sync Sphere PS-01) â€” Storage Bucket & Policies
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'task-attachments',
  'task-attachments',
  false,
  26214400,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do nothing;

-- Object path convention: <club_id>/<task_id>/<filename>
create policy "task_attachments_storage_select"
  on storage.objects for select
  using (
    bucket_id = 'task-attachments'
    and public.is_club_member((storage.foldername(name))[1]::uuid)
  );

create policy "task_attachments_storage_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'task-attachments'
    and public.is_club_member((storage.foldername(name))[1]::uuid)
  );

create policy "task_attachments_storage_delete"
  on storage.objects for delete
  using (
    bucket_id = 'task-attachments'
    and public.has_club_role(
      (storage.foldername(name))[1]::uuid,
      array['admin'::public.club_role, 'secretary'::public.club_role, 'team_lead'::public.club_role]
    )
  );


-- ============================================================================
-- Club Desk (Sync Sphere PS-01) â€” Phase 4 Member Invite RPC Helper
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


-- ============================================================================
-- Optional Starter Global Event Templates (Safe non-club-specific templates)
-- ============================================================================

insert into public.event_templates (club_id, name, category, description, default_checklist, default_tasks)
values
  (
    null,
    'College Tech Hackathon',
    'Technical',
    '24-hour student hackathon checklist and core logistics tasks.',
    '["Confirm auditorium & lab booking", "Publish registration form", "Finalize mentor & judge panel", "Arrange Wi-Fi & power strips", "Order participant badges & swag"]'::jsonb,
    '[{"title": "Book main auditorium & breakout rooms", "priority": "high"}, {"title": "Confirm sponsors & prize pool", "priority": "high"}, {"title": "Prepare judging rubric sheet", "priority": "medium"}, {"title": "Coordinate catering & midnight snacks", "priority": "medium"}]'::jsonb
  ),
  (
    null,
    'Guest Speaker Workshop',
    'Workshop',
    'Standard 2-hour hands-on seminar and Q&A event template.',
    '["Confirm speaker bio & slides", "Test projector & mic setup", "Send reminder email to registrants", "Prepare feedback QR form"]'::jsonb,
    '[{"title": "Design event poster & social post", "priority": "medium"}, {"title": "Reserve seminar hall & AV support", "priority": "high"}, {"title": "Print speaker welcome note & certificate", "priority": "low"}]'::jsonb
  )
on conflict do nothing;

