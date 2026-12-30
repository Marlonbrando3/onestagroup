create table if not exists public.crm_contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text not null default 'Bez firmy',
  email text not null default '',
  phone text not null default '',
  owner text not null default 'Marco',
  value numeric not null default 0,
  status text not null default 'Zakwalifikowano',
  source text not null default 'CRM',
  last_contact date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists crm_contacts_status_idx on public.crm_contacts (status);
create index if not exists crm_contacts_created_at_idx on public.crm_contacts (created_at desc);

alter table public.crm_contacts add column if not exists country text not null default '';
alter table public.crm_contacts add column if not exists max_budget numeric not null default 0;
alter table public.crm_contacts add column if not exists bedrooms text not null default '';
alter table public.crm_contacts add column if not exists bathrooms text not null default '';
alter table public.crm_contacts add column if not exists coast text not null default '';
alter table public.crm_contacts add column if not exists purchase_timeline text not null default '';
alter table public.crm_contacts add column if not exists note text not null default '';
alter table public.crm_contacts add column if not exists pipeline_owner text not null default 'marek.marszalek@onesta.com.pl';
alter table public.crm_contacts add column if not exists pipeline_id uuid;

create index if not exists crm_contacts_pipeline_owner_idx on public.crm_contacts (pipeline_owner);
create index if not exists crm_contacts_pipeline_id_idx on public.crm_contacts (pipeline_id);

create table if not exists public.crm_pipelines (
  id uuid primary key default gen_random_uuid(),
  owner_email text not null,
  name text not null,
  stages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists crm_pipelines_owner_email_idx on public.crm_pipelines (owner_email);

create table if not exists public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  type text not null,
  title text not null,
  note text not null default '',
  due_date date,
  due_time time,
  status text not null default 'planned',
  created_by text not null default 'CRM',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists crm_activities_contact_id_idx on public.crm_activities (contact_id);
create index if not exists crm_activities_status_idx on public.crm_activities (status);
create index if not exists crm_activities_due_date_idx on public.crm_activities (due_date);

-- Notatki na osi historii kontaktu (karta klienta)
create table if not exists public.crm_notes (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.crm_contacts(id) on delete cascade,
  body text not null default '',
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_notes_contact_id_created_at_idx on public.crm_notes (contact_id, created_at desc);
alter table public.crm_notes enable row level security;

-- Aktywność klientów w prezentacjach (/oferty) widoczna w CRM
alter table public.agent_offer_lists add column if not exists crm_contact_id uuid references public.crm_contacts(id) on delete set null;
create index if not exists agent_offer_lists_crm_contact_id_idx on public.agent_offer_lists (crm_contact_id);
alter table public.crm_contacts add column if not exists presentation_seen_at timestamptz;
create table if not exists public.presentation_events (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.agent_offer_lists(id) on delete cascade,
  event_type text not null check (event_type in ('open','offer_view','interest')),
  offer_external_id text,
  offer_title text,
  created_at timestamptz not null default now()
);
create index if not exists presentation_events_list_id_created_at_idx on public.presentation_events (list_id, created_at desc);
alter table public.presentation_events enable row level security;
create table if not exists public.crm_event_reads (
  user_email text primary key,
  last_seen_at timestamptz not null default now()
);
alter table public.crm_event_reads enable row level security;

-- Flagi rekordów (27.11.2026): katalog flag (systemowe + tworzone przez użytkowników) i przypięcia na kontakcie.
create table if not exists public.crm_flags (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  label text not null,
  color text not null default '#64748b',
  owner_email text,
  is_system boolean not null default false
);
alter table public.crm_flags enable row level security;
revoke all on table public.crm_flags from anon, authenticated;
grant all on table public.crm_flags to service_role;
alter table public.crm_contacts add column if not exists flag_ids uuid[] not null default '{}';
alter table public.crm_contacts add column if not exists high_potential boolean not null default false;
insert into public.crm_flags (label, color, is_system)
select v.label, v.color, true from (values ('Niski budżet', '#d63b3b')) as v(label, color)
where not exists (select 1 from public.crm_flags f where f.is_system and f.label = v.label);

-- „Zarejestrowano u partnera” (01.12.2026): osobny przełącznik zamiast flagi (karta klienta + checkbox na kafelku w lejku).
alter table public.crm_contacts add column if not exists partner_registered boolean not null default false;
alter table public.crm_contacts add column if not exists partner_registered_at timestamptz;

-- „Nowe leady” (02.12.2026): leady z Lead Managera trafiają na osobną listę (/crm/leady), nie do lejka.
alter table public.crm_contacts add column if not exists lead_inbox boolean not null default false;
alter table public.crm_contacts add column if not exists lead_inbox_at timestamptz;
create index if not exists crm_contacts_lead_inbox_idx on public.crm_contacts (lead_inbox) where lead_inbox;
alter table public.crm_contacts add column if not exists lead_assigned_at timestamptz;
alter table public.crm_contacts add column if not exists lead_assigned_by text;
create index if not exists crm_contacts_lead_inbox_at_idx on public.crm_contacts (lead_inbox_at desc) where lead_inbox_at is not null;
-- Pierwsze przypisanie leada z listy „Nowe leady” – stałe, nie zmienia się przy przenoszeniu między lejkami.
alter table public.crm_contacts add column if not exists lead_assigned_to text;
-- Właściciel leada zmieniony ręcznie na liście „Nowe leady” (28.12.2026); NULL = lead_assigned_to; niezależny od lejka.
alter table public.crm_contacts add column if not exists lead_owner text;
-- Lead oznaczony ręcznie jako dubel na liście „Nowe leady” (30.12.2026).
alter table public.crm_contacts add column if not exists lead_marked_duplicate boolean not null default false;
-- „Odebrany dubel”: lead dany właścicielowi w zamian za wcześniejszy dubel (30.12.2026).
alter table public.crm_contacts add column if not exists lead_duplicate_recovered boolean not null default false;
create index if not exists crm_contacts_lead_assigned_at_idx on public.crm_contacts (lead_assigned_at desc) where lead_assigned_at is not null;
