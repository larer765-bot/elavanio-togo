'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Client = { id: string; full_name: string; assigned_agent_id: string; tontine_plans: { mise_fcfa: number; start_date: string }[] };
type Point = { agent_id: string; agent: string; attendu: number; especes: number; mobile: number; non_cotise: number; remis: number | null; ecart: number | null };
const f = (n: number) => `${n.toLocaleString('fr-FR')} F`;
const box = 'rounded-xl border border-slate-200 bg-white p-4 text-slate-900';
const input = 'w-full rounded-lg border border-slate-300 p-3';
const button = 'w-full rounded-lg bg-[#0F2757] p-3 font-bold text-white disabled:opacity-50';

export default function Tontine() {
  const [me, setMe] = useState<{ id: string; role_code: string }>();
  const [clients, setClients] = useState<Client[]>([]);
  const [points, setPoints] = useState<Point[]>([]);
  const [paid, setPaid] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState('Chargement…');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const sb = createClient();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return;
    const today = new Date().toISOString().slice(0, 10); // Togo = UTC
    const [p, c, d, col] = await Promise.all([
      sb.from('profiles').select('id, role_code').eq('id', u.user.id).single(),
      sb.from('clients').select('id, full_name, assigned_agent_id, tontine_plans(mise_fcfa, start_date)').order('full_name'),
      sb.rpc('t_day_point'),
      sb.from('tontine_collections').select('client_id, amount_fcfa').eq('day', today).is('cancelled_by', null),
    ]);
    const err = p.error || c.error || d.error || col.error;
    if (err) return setMsg(`Lecture impossible : ${err.message}`);
    setMe(p.data ?? undefined);
    const only = new URLSearchParams(window.location.search).get('client');
    setClients(((c.data ?? []) as Client[]).filter((x) => !only || x.id === only));
    setPoints((d.data ?? []) as Point[]);
    const sums: Record<string, number> = {};
    for (const x of col.data ?? []) sums[x.client_id] = (sums[x.client_id] ?? 0) + x.amount_fcfa;
    setPaid(sums);
    setMsg('');
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function call(fn: string, args: object) {
    setBusy(true);
    const { error } = await createClient().rpc(fn, args);
    setBusy(false);
    if (error) { setMsg(`Non enregistré : ${error.message}`); return false; }
    await load();
    setMsg('Enregistré ✔');
    return true;
  }

  return (
    <main className="mx-auto max-w-md space-y-3 bg-slate-100 p-3 pb-10 text-slate-900">
      <Link href="/" className="font-bold text-[#0F2757]">← Accueil</Link>
      <h1 className="text-xl font-bold">Tontine du jour</h1>
      {msg && <p role="status" className="sticky top-0 rounded-lg bg-amber-100 p-3 text-sm">{msg}</p>}

      {points.map((p) => (
        <section key={p.agent_id} className={box}>
          <b>{p.agent}</b>
          <p className="text-sm">Attendu {f(p.attendu)} · Non cotisé {f(p.non_cotise)}</p>
          <p className="text-sm">Espèces {f(p.especes)} · Mobile money {f(p.mobile)}</p>
          {p.remis !== null ? (
            <p className="font-bold">Remis {f(p.remis)} · Écart {f(p.ecart ?? 0)}</p>
          ) : me && me.id !== p.agent_id && ['DG', 'CAISSIER'].includes(me.role_code) && (
            <form className="mt-2 space-y-2" onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              if (confirm('Clôturer cette caisse ? Action définitive.'))
                call('t_remit', { p_agent: p.agent_id, p_received: Number(d.get('recu')), p_reason: d.get('motif') });
            }}>
              <input name="recu" type="number" min="0" required placeholder="Espèces comptées" className={input} />
              <input name="motif" placeholder="Motif si écart" className={input} />
              <button disabled={busy} className={button}>Valider la remise</button>
            </form>
          )}
        </section>
      ))}

      {clients.map((c) => {
        const plan = [...c.tontine_plans].sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
        const mine = c.assigned_agent_id === me?.id;
        return (
          <section key={c.id} className={box}>
            <b>{c.full_name}</b>
            <p className="text-sm">{plan ? `Mise ${f(plan.mise_fcfa)} · Payé ${f(paid[c.id] ?? 0)}` : 'Mise non définie'}</p>
            {me?.role_code === 'DG' && (
              <form className="mt-2 flex gap-2" onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                call('t_set_plan', { p_client: c.id, p_mise: Number(d.get('mise')), p_freq: d.get('freq') });
              }}>
                <input name="mise" type="number" min="1" required placeholder="Mise" className={input} />
                <select name="freq" className="rounded-lg border"><option value="JOUR">Jour</option><option value="SEMAINE">Semaine</option></select>
                <button disabled={busy} className="rounded-lg border px-3">OK</button>
              </form>
            )}
            {mine && plan && (
              <form className="mt-2 space-y-2" onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const d = new FormData(form);
                const n = Number(d.get('mises'));
                // Le même identifiant est réutilisé si le réseau coupe : pas de doublon.
                form.dataset.id ||= crypto.randomUUID();
                if (confirm(`Encaisser ${f(n * plan.mise_fcfa)} pour ${c.full_name} ?`) &&
                  await call('t_collect', { p_id: form.dataset.id, p_client: c.id, p_mises: n, p_method: d.get('mode'), p_ref: d.get('ref') })) {
                  delete form.dataset.id;
                  form.reset();
                }
              }}>
                <input name="mises" type="number" min="1" max="100" defaultValue="1" required aria-label="Nombre de mises" className={input} />
                <select name="mode" className={input}><option value="ESPECES">Espèces</option><option value="FLOOZ">Flooz</option><option value="MIXX">Mixx by Yas</option></select>
                <input name="ref" placeholder="Référence (mobile money)" className={input} />
                <button disabled={busy} className={button}>Encaisser</button>
              </form>
            )}
          </section>
        );
      })}
    </main>
  );
}
