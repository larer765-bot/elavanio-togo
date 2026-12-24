'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ClientsLive } from '@/components/ClientsLive';
import Tontine from './tontine/page';

type Me = { full_name: string; role_code: string; status: string };
type Point = { attendu: number; especes: number; mobile: number; non_cotise: number; ecart: number | null };

// Chaque rôle ne voit que ses outils. Les droits réels sont bloqués par la base (RLS).
const MENUS: Record<string, { key: string; label: string }[]> = {
  COLLECTEUR: [{ key: 'tontine', label: 'Ma tournée' }, { key: 'clients', label: 'Mes clients' }],
  CAISSIER: [{ key: 'tontine', label: 'Remises' }],
  DG: [{ key: 'vue', label: 'Vue du jour' }, { key: 'clients', label: 'Clients' }, { key: 'tontine', label: 'Tontine' }],
};

function Vue() {
  const [points, setPoints] = useState<Point[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    createClient().rpc('t_day_point').then(({ data, error }) => {
      if (error) setFailed(true);
      else setPoints(data as Point[]);
    });
  }, []);
  if (failed) return <p>Lecture impossible. Vérifiez votre réseau.</p>;
  if (!points) return <p>Chargement…</p>;
  const sum = (k: keyof Point) => points.reduce((s, p) => s + (p[k] ?? 0), 0);
  const cards = [
    ['Attendu', sum('attendu')], ['Espèces collectées', sum('especes')], ['Mobile money', sum('mobile')],
    ['Non cotisé', sum('non_cotise')], ['Écarts de caisse', sum('ecart')],
  ] as const;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {cards.map(([label, value]) => (
        <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">{label}</p>
          <p className="text-2xl font-bold text-[#0F2757]">{value.toLocaleString('fr-FR')} F</p>
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');
  const [nav, setNav] = useState('');

  useEffect(() => {
    (async () => {
      const sb = createClient();
      const { data: u } = await sb.auth.getUser();
      if (!u.user) return setError('Session expirée. Reconnectez-vous.');
      const { data, error: err } = await sb.from('profiles').select('full_name, role_code, status').eq('id', u.user.id).single();
      if (err) return setError('Profil illisible. Vérifiez votre réseau.');
      setMe(data);
    })();
  }, []);

  async function logout() {
    await createClient().auth.signOut();
    window.location.assign('/login');
  }

  const menu = me && me.status === 'ACTIF' ? MENUS[me.role_code] : undefined;
  const current = menu?.find((m) => m.key === nav) ?? menu?.[0];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 md:flex">
      {menu && (
        <nav className="fixed inset-x-0 bottom-0 z-20 flex gap-1 border-t border-slate-200 bg-white p-2 md:static md:w-56 md:flex-col md:border-r md:border-t-0 md:p-4">
          <p className="hidden pb-4 font-extrabold text-[#0F2757] md:block">ELAVANIO TOGO</p>
          {menu.map((m) => (
            <button key={m.key} type="button" onClick={() => setNav(m.key)}
              className={`flex-1 rounded-xl p-3 text-sm font-bold md:flex-none md:text-left ${current?.key === m.key ? 'bg-[#0F2757] text-white' : 'text-[#0F2757]'}`}>
              {m.label}
            </button>
          ))}
        </nav>
      )}
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 p-4 pb-28 md:pb-4">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">{me?.full_name}</p>
            <h1 className="text-xl font-bold text-[#0F2757]">{current?.label ?? 'ELAVANIO TOGO'}</h1>
          </div>
          <button type="button" onClick={logout} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Se déconnecter</button>
        </header>
        {error && <p role="alert">{error}</p>}
        {!error && !me && <p>Chargement…</p>}
        {me && !menu && <p>Votre espace n’est pas encore ouvert. Contactez la Direction.</p>}
        {current?.key === 'vue' && <Vue />}
        {current?.key === 'clients' && <ClientsLive />}
        {current?.key === 'tontine' && <Tontine />}
      </main>
    </div>
  );
}
