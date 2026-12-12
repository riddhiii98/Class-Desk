-- ============================================================================
-- Club Desk (Sync Sphere PS-01) — Initial Relational PostgreSQL Schema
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
