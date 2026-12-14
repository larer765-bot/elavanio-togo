-- ELAVANIO TOGO — Schéma PostgreSQL initial pour Supabase
-- Montants stockés en entiers (bigint FCFA), RLS activé sur chaque table publique.

create extension if not exists pgcrypto;

-- 1. Profils & Permissions (RBAC)
create table if not exists public.roles (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  name text not null,
  description text not null default '',
  is_system boolean not null default false,
  all_access boolean not null default false,
  permissions jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Zones géographiques
create table if not exists public.zones (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  name text not null,
  commune text not null default '',
  active boolean not null default true,
  description text,
  created_at timestamptz not null default now()
);

-- 3. Employés & Agents terrain (jamais supprimés : statut ACTIF / SUSPENDU / DEMISSIONNAIRE)
create table if not exists public.employees (
  id text primary key default gen_random_uuid()::text,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  matricule text not null unique,
  full_name text not null,
  phone text not null,
  email text,
  title text not null,
  role_id text not null references public.roles(id),
  zone_ids text[] not null default '{}',
  status text not null default 'ACTIF' check (status in ('ACTIF', 'SUSPENDU', 'DEMISSIONNAIRE')),
  hired_at date not null default current_date,
  left_at date,
  departure_reason text,
  handed_over_to_agent_id text references public.employees(id),
  all_access_override boolean not null default false,
  custom_grants jsonb not null default '{}'::jsonb,
  custom_revokes jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_employees_role_id on public.employees(role_id);
create index if not exists idx_employees_status on public.employees(status);

-- 4. Catalogue dynamique des produits de crédit
create table if not exists public.loan_products (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  name text not null,
  category text not null,
  description text not null default '',
  active boolean not null default true,
  is_provisional boolean not null default true,
  min_amount_fcfa bigint not null check (min_amount_fcfa >= 0),
  max_amount_fcfa bigint not null check (max_amount_fcfa >= min_amount_fcfa),
  interest_rate_percent numeric(6, 2) not null check (interest_rate_percent >= 0),
  interest_method text not null check (interest_method in ('FIXE', 'DEGRESSIF')),
  frequency text not null check (frequency in ('JOURNALIERE', 'HEBDOMADAIRE', 'BIMENSUELLE', 'MENSUELLE')),
  duration_value integer not null check (duration_value > 0),
  duration_unit text not null check (duration_unit in ('JOURS', 'SEMAINES', 'MOIS')),
  grace_period_periods integer not null default 0,
  application_fee_percent numeric(6, 2) not null default 0,
  penalty_per_late_day_percent numeric(6, 2) not null default 0,
  eligibility jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text not null default 'DG'
);

-- 5. Clients & KYC dynamique
create table if not exists public.clients (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  full_name text not null,
  phone text not null,
  client_type text not null check (client_type in ('PERSONNE_PHYSIQUE', 'PERSONNE_MORALE')),
  segment text not null,
  zone_id text not null references public.zones(id),
  assigned_agent_id text not null references public.employees(id),
  kyc_status text not null default 'EN_ATTENTE' check (kyc_status in ('COMPLET', 'EN_ATTENTE', 'INCOMPLET')),
  savings_balance_fcfa bigint not null default 0,
  custom_kyc_values jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_clients_zone_id on public.clients(zone_id);
create index if not exists idx_clients_assigned_agent_id on public.clients(assigned_agent_id);

-- 6. Livrets Tontine 31 cases
create table if not exists public.tontine_booklets (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  client_id text not null references public.clients(id),
  agent_id text not null references public.employees(id),
  zone_id text not null references public.zones(id),
  daily_mise_fcfa bigint not null check (daily_mise_fcfa > 0),
  month_label text not null,
  checked_boxes integer[] not null default '{}',
  status text not null default 'EN_COURS' check (status in ('EN_COURS', 'CLOTURE', 'RETIRE')),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tontine_client_id on public.tontine_booklets(client_id);
create index if not exists idx_tontine_agent_id on public.tontine_booklets(agent_id);

-- 7. Dossiers de crédit & enquêtes terrain
create table if not exists public.loans (
  id text primary key default gen_random_uuid()::text,
  reference text not null unique,
  client_id text not null references public.clients(id),
  product_id text not null references public.loan_products(id),
  agent_id text not null references public.employees(id),
  zone_id text not null references public.zones(id),
  amount_fcfa bigint not null check (amount_fcfa > 0),
  status text not null default 'BROUILLON' check (status in ('BROUILLON', 'ENQUETE_TERRAIN', 'EN_ATTENTE_VALIDATION', 'APPROUVE', 'DECAISSE', 'REJETE')),
  survey_done boolean not null default false,
  survey_opinion text,
  requested_at date not null default current_date,
  approved_by text,
  created_at timestamptz not null default now()
);

create index if not exists idx_loans_client_id on public.loans(client_id);
create index if not exists idx_loans_product_id on public.loans(product_id);
create index if not exists idx_loans_agent_id on public.loans(agent_id);

-- 8. Configuration extensible (Champs KYC, Règles de décision, Zones d'ombre, Journal)
create table if not exists public.kyc_fields (
  id text primary key default gen_random_uuid()::text,
  label text not null,
  kind text not null check (kind in ('TEXTE', 'DOCUMENT', 'GARANTIE', 'ENQUETE')),
  required boolean not null default false,
  active boolean not null default true
);

create table if not exists public.approval_policies (
  id text primary key default gen_random_uuid()::text,
  label text not null,
  max_amount_fcfa bigint,
  approver_role_code text not null,
  require_four_eyes boolean not null default false,
  description text not null default ''
);

create table if not exists public.grey_areas (
  id text primary key default gen_random_uuid()::text,
  domain text not null,
  title text not null,
  question text not null,
  current_assumption text not null,
  resolved boolean not null default false,
  resolution_note text
);

create table if not exists public.audit_logs (
  id text primary key default gen_random_uuid()::text,
  timestamp timestamptz not null default now(),
  actor_name text not null,
  actor_role text not null,
  module text not null,
  action text not null,
  summary text not null,
  details text
);

create index if not exists idx_audit_logs_timestamp on public.audit_logs(timestamp desc);

-- 9. Sécurité RLS (Row Level Security) sur toutes les tables publiques
alter table public.roles enable row level security;
alter table public.zones enable row level security;
alter table public.employees enable row level security;
alter table public.loan_products enable row level security;
alter table public.clients enable row level security;
alter table public.tontine_booklets enable row level security;
alter table public.loans enable row level security;
alter table public.kyc_fields enable row level security;
alter table public.approval_policies enable row level security;
alter table public.grey_areas enable row level security;
alter table public.audit_logs enable row level security;

-- Politiques de base pour utilisateurs authentifiés actifs (à affiner par rôle via app_metadata)
create policy "authenticated_read_roles" on public.roles for select to authenticated using (true);
create policy "authenticated_read_zones" on public.zones for select to authenticated using (true);
create policy "authenticated_read_products" on public.loan_products for select to authenticated using (true);
create policy "authenticated_read_kyc_fields" on public.kyc_fields for select to authenticated using (true);
create policy "authenticated_read_policies" on public.approval_policies for select to authenticated using (true);
create policy "authenticated_read_grey_areas" on public.grey_areas for select to authenticated using (true);

create policy "dg_manage_products" on public.loan_products
  for all to authenticated
  using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'all_access')::boolean, false) = true)
  with check (coalesce((select auth.jwt() -> 'app_metadata' ->> 'all_access')::boolean, false) = true);

create policy "employees_view_self_or_admin" on public.employees
  for select to authenticated
  using (
    auth_user_id = (select auth.uid())
    or coalesce((select auth.jwt() -> 'app_metadata' ->> 'all_access')::boolean, false) = true
  );

create policy "clients_scoped_to_agent_or_admin" on public.clients
  for select to authenticated
  using (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'all_access')::boolean, false) = true
    or exists (
      select 1 from public.employees e
      where e.auth_user_id = (select auth.uid())
        and e.status = 'ACTIF'
        and (e.id = clients.assigned_agent_id or clients.zone_id = any(e.zone_ids))
    )
  );

create policy "booklets_scoped_to_agent_or_admin" on public.tontine_booklets
  for select to authenticated
  using (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'all_access')::boolean, false) = true
    or exists (
      select 1 from public.employees e
      where e.auth_user_id = (select auth.uid())
        and e.status = 'ACTIF'
        and (e.id = tontine_booklets.agent_id or tontine_booklets.zone_id = any(e.zone_ids))
    )
  );

create policy "loans_scoped_to_agent_or_admin" on public.loans
  for select to authenticated
  using (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'all_access')::boolean, false) = true
    or exists (
      select 1 from public.employees e
      where e.auth_user_id = (select auth.uid())
        and e.status = 'ACTIF'
        and (e.id = loans.agent_id or loans.zone_id = any(e.zone_ids))
    )
  );

create policy "audit_logs_read_authenticated" on public.audit_logs
  for select to authenticated
  using (
    coalesce((select auth.jwt() -> 'app_metadata' ->> 'all_access')::boolean, false) = true
  );

create policy "audit_logs_insert_authenticated" on public.audit_logs
  for insert to authenticated
  with check ((select auth.uid()) is not null);
