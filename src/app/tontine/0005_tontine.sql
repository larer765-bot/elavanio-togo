-- Lot 1 tontine : ajout seul, aucune table existante modifiée.
create table public.tontine_plans(
  client_id uuid not null references public.clients(id), start_date date not null default current_date,
  mise_fcfa bigint not null check (mise_fcfa > 0),
  frequency text not null default 'JOUR' check (frequency in ('JOUR','SEMAINE')),
  primary key (client_id, start_date));
create table public.tontine_collections(
  id uuid primary key, client_id uuid not null references public.clients(id),
  agent_id uuid not null references public.profiles(id), day date not null default current_date,
  mises int not null check (mises between 1 and 100), amount_fcfa bigint not null,
  method text not null check (method in ('ESPECES','FLOOZ','MIXX')),
  reference text unique, verified_by uuid, cancelled_by uuid, cancel_reason text,
  created_at timestamptz not null default now(),
  check (method = 'ESPECES' or length(trim(reference)) > 3));
create table public.tontine_remittances(
  agent_id uuid not null references public.profiles(id), day date not null,
  expected_fcfa bigint not null, received_fcfa bigint not null check (received_fcfa >= 0),
  reason text, cashier_id uuid not null, created_at timestamptz not null default now(),
  primary key (agent_id, day));

-- Vrai si l'utilisateur actif est la Direction/caisse de l'agence, ou l'agent lui-même.
create function public.t_can(p_agency uuid, p_agent uuid, p_roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from profiles me where me.id = auth.uid() and me.status = 'ACTIF'
    and me.agency_id = p_agency and (me.role_code = any(p_roles) or me.id = p_agent)) $$;

alter table public.tontine_plans enable row level security;
alter table public.tontine_collections enable row level security;
alter table public.tontine_remittances enable row level security;
-- Lecture seule : toutes les écritures passent par les fonctions ci-dessous.
create policy p_read on public.tontine_plans for select to authenticated using (exists(
  select 1 from public.clients c where c.id = client_id and public.t_can(c.agency_id, c.assigned_agent_id, '{DG,CAISSIER}')));
create policy c_read on public.tontine_collections for select to authenticated using (exists(
  select 1 from public.clients c where c.id = client_id and public.t_can(c.agency_id, agent_id, '{DG,CAISSIER}')));
create policy r_read on public.tontine_remittances for select to authenticated using (exists(
  select 1 from public.profiles a where a.id = agent_id and public.t_can(a.agency_id, a.id, '{DG,CAISSIER}')));

create function public.t_set_plan(p_client uuid, p_mise bigint, p_freq text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists(select 1 from clients c where c.id = p_client and t_can(c.agency_id, null, '{DG}'))
    then raise exception 'Réservé à la Direction'; end if;
  insert into tontine_plans(client_id, mise_fcfa, frequency) values (p_client, p_mise, p_freq)
  on conflict (client_id, start_date) do update set mise_fcfa = excluded.mise_fcfa, frequency = excluded.frequency;
end $$;

create function public.t_collect(p_id uuid, p_client uuid, p_mises int, p_method text, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare v_mise bigint;
begin
  if not exists(select 1 from clients c where c.id = p_client and c.assigned_agent_id = auth.uid()
      and t_can(c.agency_id, c.assigned_agent_id, '{}')) then raise exception 'Client non attribué à vous'; end if;
  if exists(select 1 from tontine_collections where id = p_id) then return; end if; -- double envoi
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text || current_date));
  if exists(select 1 from tontine_remittances where agent_id = auth.uid() and day = current_date)
    then raise exception 'Caisse du jour déjà clôturée'; end if;
  select mise_fcfa into v_mise from tontine_plans where client_id = p_client and start_date <= current_date
    order by start_date desc limit 1;
  if v_mise is null then raise exception 'Mise non définie'; end if;
  insert into tontine_collections(id, client_id, agent_id, mises, amount_fcfa, method, reference)
  values (p_id, p_client, auth.uid(), p_mises, v_mise * p_mises, p_method, nullif(upper(trim(p_ref)), ''));
end $$;

create function public.t_remit(p_agent uuid, p_received bigint, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_exp bigint;
begin
  if p_agent = auth.uid() or not exists(select 1 from profiles a where a.id = p_agent and t_can(a.agency_id, null, '{DG,CAISSIER}'))
    then raise exception 'Validation interdite'; end if;
  perform pg_advisory_xact_lock(hashtext(p_agent::text || current_date));
  select coalesce(sum(amount_fcfa), 0) into v_exp from tontine_collections
    where agent_id = p_agent and day = current_date and method = 'ESPECES' and cancelled_by is null;
  if p_received <> v_exp and coalesce(length(trim(p_reason)), 0) < 3 then raise exception 'Écart : motif obligatoire'; end if;
  insert into tontine_remittances values (p_agent, current_date, v_exp, p_received, p_reason, auth.uid());
end $$;

-- Point du jour par agent. Une avance d'un client ne masque pas le retard d'un autre.
create function public.t_day_point()
returns table(agent_id uuid, agent text, attendu bigint, especes bigint, mobile bigint, non_cotise bigint, remis bigint, ecart bigint)
language sql stable security definer set search_path = public as $$
  with plan as (
    select distinct on (p.client_id) p.* from tontine_plans p where p.start_date <= current_date
    order by p.client_id, p.start_date desc),
  col as (
    select client_id, agent_id, sum(amount_fcfa) filter (where method = 'ESPECES') e,
      sum(amount_fcfa) filter (where method <> 'ESPECES') m, sum(amount_fcfa) t
    from tontine_collections where day = current_date and cancelled_by is null group by 1, 2),
  due as (
    select c.assigned_agent_id a, sum(p.mise_fcfa) att,
      sum(greatest(p.mise_fcfa - coalesce((select sum(t) from col where col.client_id = c.id), 0), 0)) non
    from plan p join clients c on c.id = p.client_id
    where p.frequency = 'JOUR' or extract(isodow from current_date) = extract(isodow from p.start_date)
    group by 1)
  select a.id, a.full_name, coalesce(d.att, 0)::bigint,
    coalesce((select sum(e) from col where col.agent_id = a.id), 0)::bigint,
    coalesce((select sum(m) from col where col.agent_id = a.id), 0)::bigint,
    coalesce(d.non, 0)::bigint, r.received_fcfa, r.received_fcfa - r.expected_fcfa
  from profiles a left join due d on d.a = a.id
  left join tontine_remittances r on r.agent_id = a.id and r.day = current_date
  where t_can(a.agency_id, a.id, '{DG,CAISSIER}')
    and (d.a is not null or exists(select 1 from col where col.agent_id = a.id)) $$;

revoke execute on function public.t_can, public.t_set_plan, public.t_collect, public.t_remit, public.t_day_point from public, anon;
grant execute on function public.t_can, public.t_set_plan, public.t_collect, public.t_remit, public.t_day_point to authenticated;

revoke all on public.tontine_plans, public.tontine_collections, public.tontine_remittances from anon, authenticated;
grant select on public.tontine_plans, public.tontine_collections, public.tontine_remittances to authenticated;
