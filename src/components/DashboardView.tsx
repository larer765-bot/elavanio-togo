'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Banknote, Smartphone, UserX, Users, Wallet } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { NavSectionKey } from '@/components/AppShell';

type Point = { attendu: number; especes: number; mobile: number; non_cotise: number; ecart: number | null };

export function DashboardView({ onNavigate }: { onNavigate: (nav: NavSectionKey) => void }) {
  const [clients, setClients] = useState<number | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [msg, setMsg] = useState('Chargement…');

  useEffect(() => {
    const sb = createClient();
    Promise.all([sb.from('clients').select('id', { count: 'exact', head: true }), sb.rpc('t_day_point')]).then(([c, p]) => {
      if (c.error || p.error) return setMsg('Lecture impossible. Vérifiez votre réseau.');
      setClients(c.count);
      setPoints(p.data as Point[]);
      setMsg('');
    });
  }, []);

  const sum = (k: keyof Point) => points.reduce((s, p) => s + (p[k] ?? 0), 0);
  const money = (n: number) => `${n.toLocaleString('fr-FR')} F`;
  const ready = !msg;
  const cards = [
    { label: 'Clients enregistrés', value: String(clients ?? 0), icon: Users, to: 'clients' },
    { label: 'Attendu aujourd’hui', value: money(sum('attendu')), icon: Wallet, to: 'savings' },
    { label: 'Espèces collectées', value: money(sum('especes')), icon: Banknote, to: 'savings' },
    { label: 'Mobile money', value: money(sum('mobile')), icon: Smartphone, to: 'savings' },
    { label: 'Non cotisé', value: money(sum('non_cotise')), icon: UserX, to: 'savings' },
    { label: 'Écarts de caisse', value: money(sum('ecart')), icon: AlertTriangle, to: 'savings' },
  ] as const;

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-[#0F2757]">Tableau de bord</h2>
      {msg && <p role="status" className="text-sm text-slate-500">{msg}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, icon: Icon, to }) => (
          <button key={label} type="button" onClick={() => onNavigate(to)}
            className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
            <span className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
              <span className="rounded-xl bg-[#163156]/10 p-2"><Icon className="h-4 w-4 text-[#163156]" /></span>
            </span>
            <span className="mt-3 block text-2xl font-bold text-[#0F2757]">{ready ? value : '…'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
