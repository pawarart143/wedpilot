-- WedPilot – initial schema
-- Multi-tenant: every business row carries organization_id; Row Level Security isolates organizations,
-- and role-based helpers restrict weddings, finance and client data inside an organization.

create extension if not exists pgcrypto;

-- ───────────────────────────── Enums ─────────────────────────────
create type public.app_role as enum ('super_admin','business_admin','wedding_planner','project_manager','event_coordinator','team_member','vendor','client');
create type public.plan_tier as enum ('free','starter','professional','business');
create type public.wedding_status as enum ('inquiry','planning','in_progress','on_hold','completed','cancelled');
create type public.task_status as enum ('not_started','in_progress','pending_approval','completed','on_hold','cancelled');
create type public.task_priority as enum ('low','medium','high','urgent');
create type public.task_category as enum ('venue','decoration','catering','photography','videography','makeup_styling','bridal_wear','groom_wear','invitations','guest_management','transportation','accommodation','entertainment','lighting_sound','rituals_ceremonies','logistics','finance','other');
create type public.recurrence as enum ('none','daily','weekly','monthly');
create type public.vendor_category as enum ('venue','decorator','caterer','photographer','videographer','makeup_artist','florist','dj','artist','band','transportation','hotel','invitation_designer','lighting_sound','rental_services','other');
create type public.booking_status as enum ('inquiry','quoted','booked','confirmed','completed','cancelled');
create type public.budget_category as enum ('venue','decoration','catering','photography','videography','makeup','clothing','entertainment','accommodation','transportation','invitations','gifts','miscellaneous');
create type public.rsvp_status as enum ('pending','confirmed','declined','maybe');
create type public.invitation_status as enum ('not_sent','sent','delivered');
create type public.run_status as enum ('pending','in_progress','done','delayed');
create type public.approval_status as enum ('pending','approved','rejected');
create type public.notification_channel as enum ('in_app','email','whatsapp');

-- ───────────────────────────── Core tenancy ─────────────────────────────
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text unique,
  currency char(3) not null default 'INR',
  phone text, email text, city text, address text,
  plan plan_tier not null default 'free',
  reminder_days int[] not null default '{7,3,1}',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null default 'team_member',
  active boolean not null default true,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index on public.organization_members(user_id);

create table public.subscriptions (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  plan plan_tier not null default 'free',
  status text not null default 'active',
  provider text,                -- e.g. 'razorpay' | 'stripe' (payment gateway kept modular)
  provider_customer_id text,
  provider_subscription_id text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

-- ───────────────────────────── Weddings ─────────────────────────────
create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  bride_name text not null,
  groom_name text not null,
  bride_phone text, groom_phone text,
  family_contacts text,
  wedding_date date not null,
  end_date date,
  venue text, city text,
  budget numeric(14,2) not null default 0 check (budget >= 0),
  guest_count int check (guest_count >= 0),
  theme text,
  planner_id uuid references auth.users(id) on delete set null,
  status wedding_status not null default 'planning',
  special_instructions text,
  portal_token uuid not null default gen_random_uuid(),
  portal_show_budget boolean not null default false,
  portal_show_vendors boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= wedding_date)
);
create index on public.weddings(organization_id, wedding_date);

create table public.wedding_members (
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wedding_id, user_id)
);
create index on public.wedding_members(user_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  name text not null,
  event_date date not null,
  start_time time, end_time time,
  venue text, venue_address text,
  expected_guests int check (expected_guests >= 0),
  budget numeric(14,2) not null default 0 check (budget >= 0),
  theme text, dress_code text,
  coordinator_id uuid references auth.users(id) on delete set null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.events(wedding_id, event_date);

-- ───────────────────────────── Tasks ─────────────────────────────
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  category task_category not null default 'other',
  priority task_priority not null default 'medium',
  status task_status not null default 'not_started',
  start_date date, due_date date,
  progress int not null default 0 check (progress between 0 and 100),
  recurrence recurrence not null default 'none',
  remind_on date,
  client_visible boolean not null default false,
  position int not null default 0,
  completed_at timestamptz,
  completed_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_date is null or start_date is null or due_date >= start_date)
);
create index on public.tasks(wedding_id, status);
create index on public.tasks(organization_id, due_date);

create table public.task_assignees (
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  primary key (task_id, user_id)
);
create index on public.task_assignees(user_id);

create table public.subtasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null,
  done boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text, size_bytes bigint,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ───────────────────────────── Checklist templates ─────────────────────────────
create table public.checklist_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade, -- null = built-in system template
  name text not null,
  description text,
  is_system boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_system = (organization_id is null))
);

create table public.checklist_template_tasks (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.checklist_templates(id) on delete cascade,
  title text not null,
  description text,
  category task_category not null default 'other',
  priority task_priority not null default 'medium',
  phase text,
  offset_days int not null default 0, -- relative to the wedding date
  position int not null default 0
);

-- ───────────────────────────── Vendors & money ─────────────────────────────
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  company_name text, contact_person text, phone text, email text, address text,
  category vendor_category not null default 'other',
  services text, pricing text, payment_terms text,
  portfolio_url text check (portfolio_url is null or portfolio_url like 'https://%'),
  notes text,
  rating int check (rating between 1 and 5),
  user_id uuid references auth.users(id) on delete set null, -- vendor login, if any
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.vendors(organization_id, category);

create table public.vendor_bookings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete restrict,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  advance_paid numeric(14,2) not null default 0 check (advance_paid >= 0),
  payment_due_date date,
  status booking_status not null default 'booked',
  contract_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (advance_paid <= amount)
);
create index on public.vendor_bookings(wedding_id);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  category budget_category not null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  unique (wedding_id, category)
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  vendor_id uuid references public.vendors(id) on delete set null,
  item text not null,
  category budget_category not null default 'miscellaneous',
  estimated_cost numeric(14,2) not null default 0 check (estimated_cost >= 0),
  actual_cost numeric(14,2) not null default 0 check (actual_cost >= 0),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  due_date date,
  attachment_path text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  booking_id uuid references public.vendor_bookings(id) on delete cascade,
  expense_id uuid references public.expenses(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  paid_on date not null default current_date,
  method text, reference text, note text,
  receipt_path text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (booking_id is not null or expense_id is not null)
);

-- ───────────────────────────── Guests ─────────────────────────────
create table public.guest_groups (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  name text not null,
  unique (wedding_id, name)
);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  group_id uuid references public.guest_groups(id) on delete set null,
  name text not null,
  phone text, email text,
  members int not null default 1 check (members >= 1),
  invitation_status invitation_status not null default 'not_sent',
  rsvp_status rsvp_status not null default 'pending',
  accommodation_required boolean not null default false,
  transport_required boolean not null default false,
  special_requirements text,
  table_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.guests(wedding_id, rsvp_status);

create table public.rsvps (  -- per-event RSVP (the guest row holds the overall status)
  guest_id uuid not null references public.guests(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  status rsvp_status not null default 'pending',
  attending int check (attending >= 0),
  updated_at timestamptz not null default now(),
  primary key (guest_id, event_id)
);

-- ───────────────────────────── Run sheet, documents, notes ─────────────────────────────
create table public.timeline_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  starts_at time not null,
  activity text not null,
  responsible text,
  owner_id uuid references auth.users(id) on delete set null,
  status run_status not null default 'pending',
  position int not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  folder text not null default 'Other',
  file_name text not null,
  storage_path text not null unique,
  mime_type text, size_bytes bigint,
  shared_with_client boolean not null default false,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  title text not null,
  body text,
  internal boolean not null default true,
  pinned boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.client_approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid not null references public.weddings(id) on delete cascade,
  title text not null,
  details text,
  attachment_path text,
  status approval_status not null default 'pending',
  response text,
  responded_by uuid references auth.users(id) on delete set null,
  responded_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,               -- task_assigned | task_due | task_overdue | task_completed | comment | payment_due | event_soon | approval_pending
  title text not null,
  body text,
  link text,
  channel notification_channel not null default 'in_app',
  send_after timestamptz not null default now(),
  sent_at timestamptz,             -- set by the delivery job for email / WhatsApp
  read_at timestamptz,
  dedupe_key text,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index on public.notifications(user_id, read_at);
create index on public.notifications(channel, sent_at, send_after);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  wedding_id uuid references public.weddings(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,             -- insert | update | delete
  entity text not null,             -- table name
  entity_id uuid,
  summary text,
  changes jsonb,
  created_at timestamptz not null default now()
);
create index on public.activity_logs(organization_id, created_at desc);
create index on public.activity_logs(wedding_id, created_at desc);

-- ───────────────────────────── Access helpers ─────────────────────────────
-- security definer so policies can read membership without recursive RLS.
create or replace function public.org_role(org uuid) returns app_role
language sql stable security definer set search_path = public as $$
  select role from organization_members where organization_id = org and user_id = auth.uid() and active
$$;

create or replace function public.is_org_member(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from organization_members where organization_id = org and user_id = auth.uid() and active)
$$;

create or replace function public.has_org_role(org uuid, roles app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.org_role(org) = any(roles), false)
$$;

create or replace function public.is_org_staff(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.org_role(org) not in ('vendor','client'), false)
$$;

-- Staff who see every wedding in the organization.
create or replace function public.sees_all_weddings(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_org_role(org, array['super_admin','business_admin','wedding_planner']::app_role[])
$$;

create or replace function public.can_access_wedding(w uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from weddings x
    where x.id = w and public.is_org_staff(x.organization_id)
      and (public.sees_all_weddings(x.organization_id)
           or exists(select 1 from wedding_members m where m.wedding_id = w and m.user_id = auth.uid()))
  )
$$;

create or replace function public.is_wedding_client(w uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from wedding_members m join weddings x on x.id = m.wedding_id
    where m.wedding_id = w and m.user_id = auth.uid() and public.has_org_role(x.organization_id, array['client','vendor']::app_role[])
  )
$$;

create or replace function public.can_manage_finance(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_org_role(org, array['super_admin','business_admin','wedding_planner','project_manager']::app_role[])
$$;

create or replace function public.is_org_admin(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_org_role(org, array['super_admin','business_admin']::app_role[])
$$;

-- ───────────────────────────── Triggers ─────────────────────────────
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec jsonb := case when TG_OP = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  w uuid;
  label text;
begin
  -- skip rows removed by an organization delete cascade
  if not exists(select 1 from organizations where id = (rec->>'organization_id')::uuid) then return null; end if;
  w := case when TG_TABLE_NAME = 'weddings' then (rec->>'id')::uuid else (rec->>'wedding_id')::uuid end;
  if w is not null and not exists(select 1 from weddings where id = w) then w := null; end if;
  label := coalesce(rec->>'title', rec->>'name', rec->>'activity', rec->>'item', rec->>'file_name');
  insert into activity_logs(organization_id, wedding_id, actor_id, action, entity, entity_id, summary, changes)
  values ((rec->>'organization_id')::uuid, w,
          auth.uid(), lower(TG_OP), TG_TABLE_NAME, (rec->>'id')::uuid, label,
          case when TG_OP = 'UPDATE' then (select jsonb_object_agg(k, v) from jsonb_each(to_jsonb(new)) as e(k, v) where to_jsonb(old)->k is distinct from v and k <> 'updated_at') end);
  return null;
end $$;

-- Completing a task stamps it and, if recurring, schedules the next occurrence.
create or replace function public.on_task_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare step interval;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    new.completed_at := now(); new.completed_by := auth.uid();
    if new.recurrence <> 'none' and new.due_date is not null then
      step := case new.recurrence when 'daily' then interval '1 day' when 'weekly' then interval '7 days' else interval '1 month' end;
      insert into tasks(organization_id, wedding_id, event_id, title, description, category, priority, start_date, due_date, recurrence, client_visible, created_by)
      values (new.organization_id, new.wedding_id, new.event_id, new.title, new.description, new.category, new.priority,
              (new.start_date + step)::date, (new.due_date + step)::date, new.recurrence, new.client_visible, auth.uid());
    end if;
  elsif new.status <> 'completed' then
    new.completed_at := null; new.completed_by := null;
  end if;
  return new;
end $$;
create trigger tasks_status before update of status on public.tasks for each row execute function public.on_task_status();

-- Notify assignees on assignment.
create or replace function public.on_task_assigned() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is distinct from auth.uid() then
    insert into notifications(organization_id, user_id, kind, title, link, dedupe_key)
    select t.organization_id, new.user_id, 'task_assigned', 'New task: ' || t.title, '/weddings/' || t.wedding_id || '?task=' || t.id, 'assigned:' || t.id
    from tasks t where t.id = new.task_id
    on conflict (user_id, dedupe_key) do nothing;
  end if;
  return new;
end $$;
create trigger task_assignees_notify after insert on public.task_assignees for each row execute function public.on_task_assigned();

do $$
declare t text;
begin
  foreach t in array array['organizations','profiles','weddings','events','tasks','checklist_templates','vendors','vendor_bookings','expenses','guests','timeline_items','documents','notes','subscriptions'] loop
    execute format('create trigger %I_updated before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
  foreach t in array array['weddings','events','tasks','vendors','vendor_bookings','expenses','payments','guests','timeline_items','documents','notes','client_approvals','budgets'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.log_activity()', t, t);
  end loop;
end $$;

-- New auth user → profile row.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────────────────────── RPCs ─────────────────────────────
create or replace function public.create_organization(p_name text, p_currency text default 'INR') returns uuid
language plpgsql security definer set search_path = public as $$
declare org uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if char_length(coalesce(trim(p_name), '')) < 2 then raise exception 'organization name is too short'; end if;
  insert into organizations(name, currency, created_by) values (trim(p_name), upper(coalesce(p_currency, 'INR')), auth.uid()) returning id into org;
  insert into organization_members(organization_id, user_id, role) values (org, auth.uid(), 'super_admin');
  insert into subscriptions(organization_id, plan) values (org, 'free');
  return org;
end $$;

-- Copy a template's tasks into a wedding; due dates are offsets from the wedding date.
create or replace function public.apply_template(p_wedding uuid, p_template uuid, p_assignee uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare w weddings; n int;
begin
  select * into w from weddings where id = p_wedding;
  if w.id is null or not public.can_access_wedding(p_wedding) then raise exception 'wedding not found'; end if;
  if not exists(select 1 from checklist_templates where id = p_template and (is_system or organization_id = w.organization_id)) then raise exception 'template not found'; end if;
  with ins as (
    insert into tasks(organization_id, wedding_id, title, description, category, priority, due_date, start_date, position, created_by)
    select w.organization_id, w.id, t.title, t.description, t.category, t.priority,
           w.wedding_date + t.offset_days, w.wedding_date + t.offset_days - 14, t.position, auth.uid()
    from checklist_template_tasks t where t.template_id = p_template order by t.position
    returning id, organization_id
  ), asg as (
    insert into task_assignees(task_id, user_id, organization_id)
    select id, p_assignee, organization_id from ins where p_assignee is not null
  )
  select count(*) into n from ins;
  return n;
end $$;

-- Client responds to an approval request (the only write a client can make on that table).
create or replace function public.respond_to_approval(p_id uuid, p_status approval_status, p_response text) returns void
language plpgsql security definer set search_path = public as $$
declare a client_approvals;
begin
  select * into a from client_approvals where id = p_id;
  if a.id is null or not (public.is_wedding_client(a.wedding_id) or public.can_access_wedding(a.wedding_id)) then raise exception 'not found'; end if;
  if p_status = 'pending' then raise exception 'choose approved or rejected'; end if;
  update client_approvals set status = p_status, response = left(p_response, 2000), responded_by = auth.uid(), responded_at = now() where id = p_id;
end $$;

-- Daily job (pg_cron / Edge Function): create due, overdue, payment and event reminders.
create or replace function public.generate_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; c int;
begin
  insert into notifications(organization_id, user_id, kind, title, link, dedupe_key)
  select t.organization_id, a.user_id,
         case when t.due_date < current_date then 'task_overdue' else 'task_due' end,
         case when t.due_date < current_date then 'Overdue: ' else 'Due in ' || (t.due_date - current_date) || ' day(s): ' end || t.title,
         '/weddings/' || t.wedding_id || '?task=' || t.id,
         'due:' || t.id || ':' || current_date
  from tasks t join task_assignees a on a.task_id = t.id join organizations o on o.id = t.organization_id
  where t.status not in ('completed','cancelled') and t.due_date is not null
    and (t.due_date < current_date or (t.due_date - current_date) = any(o.reminder_days) or t.remind_on = current_date)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; n := n + c;

  insert into notifications(organization_id, user_id, kind, title, link, dedupe_key)
  select b.organization_id, m.user_id, 'payment_due', 'Vendor payment due ' || to_char(b.payment_due_date, 'DD Mon') || ': ' || v.name,
         '/weddings/' || b.wedding_id || '/vendors', 'pay:' || b.id || ':' || current_date
  from vendor_bookings b join vendors v on v.id = b.vendor_id
  join organization_members m on m.organization_id = b.organization_id and m.role in ('super_admin','business_admin','wedding_planner','project_manager') and m.active
  where b.status <> 'cancelled' and b.payment_due_date between current_date and current_date + 7
    and b.amount > b.advance_paid + coalesce((select sum(amount) from payments p where p.booking_id = b.id), 0)
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics c = row_count; n := n + c;
  return n;
end $$;

-- ───────────────────────────── Row Level Security ─────────────────────────────
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.weddings enable row level security;
alter table public.wedding_members enable row level security;
alter table public.events enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignees enable row level security;
alter table public.subtasks enable row level security;
alter table public.task_comments enable row level security;
alter table public.task_attachments enable row level security;
alter table public.checklist_templates enable row level security;
alter table public.checklist_template_tasks enable row level security;
alter table public.vendors enable row level security;
alter table public.vendor_bookings enable row level security;
alter table public.budgets enable row level security;
alter table public.expenses enable row level security;
alter table public.payments enable row level security;
alter table public.guest_groups enable row level security;
alter table public.guests enable row level security;
alter table public.rsvps enable row level security;
alter table public.timeline_items enable row level security;
alter table public.documents enable row level security;
alter table public.notes enable row level security;
alter table public.client_approvals enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- Organizations & membership
create policy org_select on public.organizations for select using (public.is_org_member(id));
create policy org_update on public.organizations for update using (public.is_org_admin(id)) with check (public.is_org_admin(id));
create policy org_delete on public.organizations for delete using (public.has_org_role(id, array['super_admin']::app_role[]));
-- inserts go through create_organization()

create policy profiles_select on public.profiles for select using (
  id = auth.uid() or exists(select 1 from organization_members a join organization_members b on a.organization_id = b.organization_id where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy members_select on public.organization_members for select using (public.is_org_member(organization_id));
create policy members_admin on public.organization_members for all using (public.is_org_admin(organization_id)) with check (public.is_org_admin(organization_id));

create policy subs_select on public.subscriptions for select using (public.is_org_admin(organization_id));

-- Weddings
-- evaluated on the row's own columns so INSERT ... RETURNING works for the creator
create policy weddings_select on public.weddings for select using (
  (public.is_org_staff(organization_id) and (public.sees_all_weddings(organization_id)
     or exists(select 1 from public.wedding_members m where m.wedding_id = id and m.user_id = auth.uid())))
  or public.is_wedding_client(id));
create policy weddings_insert on public.weddings for insert with check (public.sees_all_weddings(organization_id));
create policy weddings_update on public.weddings for update using (public.can_access_wedding(id)) with check (public.can_access_wedding(id));
create policy weddings_delete on public.weddings for delete using (public.sees_all_weddings(organization_id));

create policy wm_select on public.wedding_members for select using (public.can_access_wedding(wedding_id) or user_id = auth.uid());
create policy wm_write on public.wedding_members for all
  using (public.has_org_role(organization_id, array['super_admin','business_admin','wedding_planner','project_manager']::app_role[]) and public.can_access_wedding(wedding_id))
  with check (public.has_org_role(organization_id, array['super_admin','business_admin','wedding_planner','project_manager']::app_role[]) and public.can_access_wedding(wedding_id));

-- Wedding-scoped tables that staff with access can read and write.
do $$
declare t text;
begin
  foreach t in array array['events','tasks','timeline_items','guests','guest_groups','notes','documents','client_approvals'] loop
    execute format('create policy %I_staff on public.%I for all using (public.can_access_wedding(wedding_id)) with check (public.can_access_wedding(wedding_id) and public.is_org_staff(organization_id))', t, t);
  end loop;
end $$;

-- What clients (and vendors linked to a wedding) may read. Internal notes, comments, prices and team data are never exposed.
create policy events_client on public.events for select using (public.is_wedding_client(wedding_id));
create policy timeline_client on public.timeline_items for select using (public.is_wedding_client(wedding_id));
create policy tasks_client on public.tasks for select using (client_visible and public.is_wedding_client(wedding_id));
create policy notes_client on public.notes for select using (not internal and public.is_wedding_client(wedding_id));
create policy documents_client on public.documents for select using (shared_with_client and public.is_wedding_client(wedding_id));
create policy approvals_client on public.client_approvals for select using (public.is_wedding_client(wedding_id));

-- Task children follow their task.
create policy assignees_all on public.task_assignees for all
  using (exists(select 1 from tasks t where t.id = task_id and public.can_access_wedding(t.wedding_id)))
  with check (exists(select 1 from tasks t where t.id = task_id and public.can_access_wedding(t.wedding_id)));
create policy subtasks_all on public.subtasks for all
  using (exists(select 1 from tasks t where t.id = task_id and public.can_access_wedding(t.wedding_id)))
  with check (exists(select 1 from tasks t where t.id = task_id and public.can_access_wedding(t.wedding_id)));
create policy attachments_all on public.task_attachments for all
  using (exists(select 1 from tasks t where t.id = task_id and public.can_access_wedding(t.wedding_id)))
  with check (exists(select 1 from tasks t where t.id = task_id and public.can_access_wedding(t.wedding_id)));
create policy comments_select on public.task_comments for select
  using (exists(select 1 from tasks t where t.id = task_id and public.can_access_wedding(t.wedding_id)));
create policy comments_insert on public.task_comments for insert
  with check (author_id = auth.uid() and exists(select 1 from tasks t where t.id = task_id and public.can_access_wedding(t.wedding_id)));
create policy comments_own on public.task_comments for delete using (author_id = auth.uid());

-- Templates: system templates readable by everyone signed in; org templates by staff.
create policy tpl_select on public.checklist_templates for select using (is_system or public.is_org_staff(organization_id));
create policy tpl_write on public.checklist_templates for all
  using (not is_system and public.can_manage_finance(organization_id))
  with check (not is_system and public.can_manage_finance(organization_id));
create policy tplt_select on public.checklist_template_tasks for select
  using (exists(select 1 from checklist_templates x where x.id = template_id and (x.is_system or public.is_org_staff(x.organization_id))));
create policy tplt_write on public.checklist_template_tasks for all
  using (exists(select 1 from checklist_templates x where x.id = template_id and not x.is_system and public.can_manage_finance(x.organization_id)))
  with check (exists(select 1 from checklist_templates x where x.id = template_id and not x.is_system and public.can_manage_finance(x.organization_id)));

-- Vendors: staff read, managers write.
create policy vendors_select on public.vendors for select using (public.is_org_staff(organization_id));
create policy vendors_write on public.vendors for all using (public.can_manage_finance(organization_id)) with check (public.can_manage_finance(organization_id));

-- Money: finance roles with access to the wedding.
do $$
declare t text;
begin
  foreach t in array array['vendor_bookings','budgets','expenses','payments'] loop
    execute format('create policy %I_finance on public.%I for all using (public.can_manage_finance(organization_id) and public.can_access_wedding(wedding_id)) with check (public.can_manage_finance(organization_id) and public.can_access_wedding(wedding_id))', t, t);
  end loop;
end $$;

create policy rsvps_all on public.rsvps for all
  using (exists(select 1 from guests g where g.id = guest_id and public.can_access_wedding(g.wedding_id)))
  with check (exists(select 1 from guests g where g.id = guest_id and public.can_access_wedding(g.wedding_id)));

create policy notif_own on public.notifications for select using (user_id = auth.uid());
create policy notif_read on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy activity_select on public.activity_logs for select
  using (public.is_org_staff(organization_id) and (wedding_id is null or public.can_access_wedding(wedding_id)));
-- no insert/update/delete policies: written only by the audit trigger.

-- ───────────────────────────── Storage ─────────────────────────────
-- Private bucket; object paths are <organization_id>/<wedding_id>/<uuid>-<file name>.
insert into storage.buckets (id, name, public, file_size_limit)
values ('wedding-files', 'wedding-files', false, 52428800)
on conflict (id) do nothing;

create policy files_read on storage.objects for select
  using (bucket_id = 'wedding-files' and public.can_access_wedding(((storage.foldername(name))[2])::uuid));
create policy files_write on storage.objects for insert
  with check (bucket_id = 'wedding-files' and public.can_access_wedding(((storage.foldername(name))[2])::uuid)
              and public.is_org_member(((storage.foldername(name))[1])::uuid));
create policy files_delete on storage.objects for delete
  using (bucket_id = 'wedding-files' and public.can_access_wedding(((storage.foldername(name))[2])::uuid));

-- Realtime for live dashboards and boards.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.tasks, public.weddings, public.timeline_items, public.notifications;
  end if;
end $$;
