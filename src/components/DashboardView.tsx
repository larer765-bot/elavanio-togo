'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Coins, UserCheck, Users, Wallet } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { NavSectionKey } from '@/components/AppShell';

type Row = Record<string, string | number | null>;
type Data = { name: string; clients: Row[]; col: Row[]; loans: Row[]; staff: Row[]; zones: Row[]; points: Row[] };
const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-xs';
const COLORS = ['#15803d', '#3b82f6', '#F5A524', '#7c3aed', '#e11d48', '#0891b2'];
const money = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;
const sum = (rows: Row[], k: string) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);

function Donut({ title, parts }: { title: string; parts: [string, number][] }) {
  const total = parts.reduce((s, p) => s + p[1], 0);
  const C = 2 * Math.PI * 54;
  return (
    <div className={card}>
      <h3 className="text-sm font-bold text-[#0F2757]">{title}</h3>
      {!total ? <p className="mt-4 text-xs text-slate-500">Aucun client pour le moment.</p> : (
        <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
          <svg viewBox="0 0 140 140" className="h-40 w-40 shrink-0 -rotate-90">
            {parts.map(([label, n], i) => (
              <circle key={label} cx="70" cy="70" r="54" fill="transparent" stroke={COLORS[i % 6]} strokeWidth="20"
                strokeDasharray={`${(n / total) * C} ${C}`}
                strokeDashoffset={-(parts.slice(0, i).reduce((s, p) => s + p[1], 0) / total) * C} />
            ))}
          </svg>
          <div className="w-full flex-1 space-y-2 text-xs">
            {parts.map(([label, n], i) => (
              <p key={label} className="flex items-center gap-2 rounded-lg bg-slate-50 p-3">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[i % 6] }} />
                {label}<b className="ml-auto">{n} ({Math.round((n / total) * 100)}%)</b>
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function DashboardView({ onNavigate }: { onNavigate: (nav: NavSectionKey) => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const sb = createClient();
      const { data: u } = await sb.auth.getUser();
      const [me, clients, col, loans, staff, zones, points] = await Promise.all([
        sb.from('profiles').select('full_name').eq('id', u.user?.id ?? '').single(),
        sb.from('clients').select('zone_id, referrer_client_id'),
        sb.from('tontine_collections').select('day, amount_fcfa').is('cancelled_by', null),
        sb.from('loans').select('amount_fcfa, status'),
        sb.from('profiles').select('status'),
        sb.from('zones').select('id, name'),
        sb.rpc('t_day_point'),
      ]);
      if (clients.error || col.error || loans.error || staff.error || points.error)
        return setError('Lecture impossible. Vérifiez votre réseau et vos droits.');
      setD({ name: me.data?.full_name ?? '', clients: clients.data, col: col.data, loans: loans.data,
        staff: staff.data, zones: zones.data ?? [], points: points.data as Row[] });
    })();
  }, []);

  if (error) return <p role="alert" className={card}>{error}</p>;
  if (!d) return <p className={card}>Chargement…</p>;

  const loans = d.loans.filter((l) => l.status !== 'REJETE');
  const active = d.staff.filter((s) => s.status === 'ACTIF').length;
  const kpis = [
    { label: 'Clients enregistrés', value: String(d.clients.length), note: 'Voir tous les dossiers →', icon: Users, to: 'clients', tone: 'bg-sky-50 text-sky-700' },
    { label: 'Épargne & Tontine', value: money(sum(d.col, 'amount_fcfa')), note: `${d.col.length} versement(s) enregistré(s)`, icon: Wallet, to: 'savings', tone: 'bg-emerald-50 text-emerald-700' },
    { label: 'Portefeuille Crédit', value: money(sum(loans, 'amount_fcfa')), note: `${loans.length} dossier(s) non rejeté(s)`, icon: Coins, to: 'loans', tone: 'bg-amber-50 text-amber-700' },
    { label: 'Équipe & Accès', value: `${active} actif(s)`, note: `${d.staff.length - active} inactif(s)`, icon: UserCheck, to: 'hr', tone: 'bg-indigo-50 text-indigo-700' },
  ] as const;

  const months = Array.from({ length: 6 }, (_, i) => {
    const now = new Date();
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    const key = date.toISOString().slice(0, 7);
    return { key, label: date.toLocaleDateString('fr-FR', { month: 'short' }), total: sum(d.col.filter((c) => String(c.day).startsWith(key)), 'amount_fcfa') };
  });
  const max = Math.max(1, ...months.map((m) => m.total));

  const byZone = new Map<string, number>();
  for (const c of d.clients) {
    const zone = String(d.zones.find((z) => z.id === c.zone_id)?.name ?? 'Sans zone');
    byZone.set(zone, (byZone.get(zone) ?? 0) + 1);
  }
  const referred = d.clients.filter((c) => c.referrer_client_id).length;

  return (
    <div className="space-y-6">
      <div className={card}>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> Données réelles
        </span>
        <h2 className="mt-2 text-xl font-bold text-[#0F2757]">Bonjour {d.name}, voici la situation du portefeuille</h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, note, icon: Icon, to, tone }) => (
          <button key={label} type="button" onClick={() => onNavigate(to)} className={`${card} text-left`}>
            <span className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
              <span className={`rounded-lg p-2 ${tone}`}><Icon className="h-4 w-4" /></span>
            </span>
            <span className="mt-3 block text-2xl font-bold text-[#0F2757]">{value}</span>
            <span className="mt-1 block text-xs text-slate-500">{note}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className={`${card} xl:col-span-2`}>
          <h3 className="text-sm font-bold text-[#0F2757]">Évolution mensuelle de la collecte tontine</h3>
          <div className="mt-4 flex h-44 items-end gap-4 border-b border-slate-200 px-4">
            {months.map((m) => (
              <div key={m.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={money(m.total)}>
                <div className="w-8 rounded-t-md bg-emerald-400/90 sm:w-10" style={{ height: `${(m.total / max) * 80}%` }} />
                <span className="text-xs text-slate-500">{m.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-xs">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-amber-800">
            <AlertTriangle className="h-4 w-4" /> Caisse du jour
          </p>
          {([['Attendu', 'attendu'], ['Espèces', 'especes'], ['Mobile money', 'mobile'], ['Non cotisé', 'non_cotise'], ['Écarts', 'ecart']] as const).map(([label, key]) => (
            <p key={key} className="mt-2 flex justify-between rounded-lg bg-white p-2.5 text-xs">
              {label}<b>{money(sum(d.points, key))}</b>
            </p>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Donut title="Répartition par zone" parts={[...byZone]} />
        <Donut title="Origine de la clientèle" parts={d.clients.length ? [['Direct', d.clients.length - referred], ['Parrainé', referred]] : []} />
      </div>
    </div>
  );
}
