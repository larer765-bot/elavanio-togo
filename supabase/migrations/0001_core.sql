-- DÉJÀ APPLIQUÉ sur le projet Supabase (20/12/2026). Ne pas rejouer ; fichier gardé pour l'historique du dépôt.
-- ELAVANIO TOGO — 0001 : socle (accès sur invitation, rôles, permissions, RLS)
-- Argent en FCFA = bigint (jamais de float). Tout est refusé par défaut (RLS).

create table public.roles (
  code text primary key,
  name text not null,
  all_access boolean not null default false
);

create table public.role_permissions (
  role_code text not null references public.roles(code) on delete cascade,
  module_key text not null,
  actions text[] not null default '{}',
  primary key (role_code, module_key)
);

create table public.staff_invites (
  email text primary key check (email = lower(email)),
  full_name text not null,
  role_code text not null references public.roles(code),
  invited_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  matricule text unique,
  role_code text not null references public.roles(code),
  status text not null default 'ACTIF' check (status in ('ACTIF','SUSPENDU','DEMISSIONNAIRE')),
  created_at timestamptz not null default now()
);

create table public.zones (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  commune text,
  active boolean not null default true,
  description text
);

create table public.loan_products (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  category text not null check (category in ('TONTINE','COMMERCE','ARTISAN','GROUPE_SOLIDAIRE','SCOLAIRE_URGENCE','AUTRE')),
  is_special boolean not null default false,
  description text not null default '',
  active boolean not null default true,
  min_amount_fcfa bigint not null check (min_amount_fcfa >= 0),
  max_amount_fcfa bigint not null,
  interest_rate_percent numeric(6,3) not null check (interest_rate_percent >= 0),
  interest_method text not null check (interest_method in ('FIXE','DEGRESSIF')),
  frequency text not null check (frequency in ('JOURNALIERE','HEBDOMADAIRE','BIMENSUELLE','MENSUELLE')),
  duration_value int not null check (duration_value > 0),
  duration_unit text not null check (duration_unit in ('JOURS','SEMAINES','MOIS')),
  grace_period_periods int not null default 0 check (grace_period_periods >= 0),
  application_fee_percent numeric(5,2) not null default 0,
  penalty_per_late_day_percent numeric(5,2) not null default 0,
  eligibility jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id),
  check (max_amount_fcfa >= min_amount_fcfa)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  actor_id uuid not null references public.profiles(id),
  module text not null,
  action text not null,
  summary text not null,
  details jsonb
);

-- Permission serveur : même logique que src/lib/rbac.ts, mais impossible à contourner depuis le navigateur.
create or replace function public.has_perm(p_module text, p_action text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles p
    join public.roles r on r.code = p.role_code
    where p.id = auth.uid() and p.status = 'ACTIF'
      and (
        r.all_access
        or exists (
          select 1 from public.role_permissions rp
          where rp.role_code = r.code and rp.module_key = p_module and p_action = any (rp.actions)
        )
      )
  );
$$;
revoke all on function public.has_perm(text, text) from public, anon;
grant execute on function public.has_perm(text, text) to authenticated;

-- Accès sur invitation uniquement : un compte non invité ne peut pas être créé.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare inv public.staff_invites%rowtype;
begin
  select * into inv from public.staff_invites where email = lower(new.email);
  if not found then
    raise exception 'Accès sur invitation uniquement';
  end if;
  insert into public.profiles (id, email, full_name, role_code)
  values (new.id, lower(new.email), inv.full_name, inv.role_code);
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.staff_invites enable row level security;
alter table public.profiles enable row level security;
alter table public.zones enable row level security;
alter table public.loan_products enable row level security;
alter table public.audit_logs enable row level security;

create policy roles_read on public.roles for select to authenticated using (true);
create policy roles_write on public.roles for all to authenticated
  using (public.has_perm('permissions','edit')) with check (public.has_perm('permissions','edit'));

create policy rp_read on public.role_permissions for select to authenticated using (true);
create policy rp_write on public.role_permissions for all to authenticated
  using (public.has_perm('permissions','edit')) with check (public.has_perm('permissions','edit'));

create policy invites_read on public.staff_invites for select to authenticated using (public.has_perm('hr','view'));
create policy invites_insert on public.staff_invites for insert to authenticated with check (public.has_perm('hr','create'));
create policy invites_update on public.staff_invites for update to authenticated
  using (public.has_perm('hr','edit')) with check (public.has_perm('hr','edit'));
create policy invites_delete on public.staff_invites for delete to authenticated using (public.has_perm('hr','edit'));

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_perm('hr','view'));
create policy profiles_update on public.profiles for update to authenticated
  using (public.has_perm('hr','edit')) with check (public.has_perm('hr','edit'));

create policy zones_read on public.zones for select to authenticated using (public.has_perm('organization','view'));
create policy zones_insert on public.zones for insert to authenticated with check (public.has_perm('organization','create'));
create policy zones_update on public.zones for update to authenticated
  using (public.has_perm('organization','edit')) with check (public.has_perm('organization','edit'));
create policy zones_delete on public.zones for delete to authenticated using (public.has_perm('organization','delete'));

create policy products_read on public.loan_products for select to authenticated using (public.has_perm('products','view'));
create policy products_insert on public.loan_products for insert to authenticated with check (public.has_perm('products','create'));
create policy products_update on public.loan_products for update to authenticated
  using (public.has_perm('products','edit')) with check (public.has_perm('products','edit'));
create policy products_delete on public.loan_products for delete to authenticated using (public.has_perm('products','delete'));

-- Journal inviolable : lecture selon permission, ajout uniquement, jamais de modification ni suppression.
create policy logs_read on public.audit_logs for select to authenticated using (public.has_perm('logs','view'));
create policy logs_insert on public.audit_logs for insert to authenticated
  with check (actor_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIF'));

-- Rôles (codes repris de seed.ts). Sans ligne dans role_permissions = aucun accès.
insert into public.roles (code, name, all_access) values
  ('DG', 'Direction Générale (DG)', true),
  ('CHEF_AGENCE', 'Chef d''Agence', false),
  ('AGENT_CREDIT', 'Agent de Crédit', false),
  ('COLLECTEUR', 'Collecteur de tontine', false),
  ('AGENT_RECOUVREMENT', 'Agent de Recouvrement', false),
  ('CAISSIER', 'Caissier', false),
  ('CONTROLEUR', 'Contrôleur Interne', false),
  ('RESP_CONFORMITE', 'Responsable Conformité', false);

insert into public.role_permissions (role_code, module_key, actions) values
  ('CHEF_AGENCE','dashboard','{view}'),
  ('CHEF_AGENCE','clients','{view,create,edit,approve}'),
  ('CHEF_AGENCE','products','{view}'),
  ('CHEF_AGENCE','savings','{view,create,edit,approve}'),
  ('CHEF_AGENCE','loans','{view,create,edit,approve}'),
  ('CHEF_AGENCE','operations','{view,create,approve}'),
  ('CHEF_AGENCE','recovery','{view,create,edit,approve}'),
  ('CHEF_AGENCE','organization','{view,create,edit}'),
  ('CHEF_AGENCE','hr','{view,edit}'),
  ('CHEF_AGENCE','validation_policies','{view}'),
  ('CHEF_AGENCE','logs','{view}'),
  ('AGENT_CREDIT','dashboard','{view}'),
  ('AGENT_CREDIT','clients','{view,create,edit}'),
  ('AGENT_CREDIT','products','{view}'),
  ('AGENT_CREDIT','savings','{view,create,edit}'),
  ('AGENT_CREDIT','loans','{view,create,edit}'),
  ('AGENT_CREDIT','recovery','{view,create}'),
  ('AGENT_CREDIT','organization','{view}');
