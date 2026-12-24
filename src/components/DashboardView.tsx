'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useElavanio } from '@/context/ElavanioContext';
import { formatFcfa } from '@/lib/finance';
import type { NavSectionKey } from '@/components/AppShell';

interface DashboardViewProps {
  onNavigate: (nav: NavSectionKey) => void;
}

const SEGMENT_COLORS: Record<string, string> = {
  'Urbain - Informel': '#15803d',
  'Groupe Solidaire': '#f59e0b',
  Artisan: '#8b5cf6',
  'Agriculteur/Rural': '#14b8a6',
  'Urbain - Salarié': '#f97316',
  'Professionnel/MSME': '#ec4899',
};

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { state, currentUser, can } = useElavanio();

  const [clientCount, setClientCount] = useState<number | null>(null);
  useEffect(() => {
    createClient().from('clients').select('id', { count: 'exact', head: true })
      .then(({ count }) => setClientCount(count));
  }, []);

  const activeEmployees = state.employees.filter((e) => e.status === 'ACTIF');
  const resignedEmployees = state.employees.filter((e) => e.status === 'DEMISSIONNAIRE');
  const totalSavings = state.clients.reduce((s, c) => s + c.savingsBalanceFcfa, 0);
  const totalLoansVolume = state.loans
    .filter((l) => l.status !== 'REJETE')
    .reduce((s, l) => s + l.amountFcfa, 0);
  const unresolvedGreyAreas = state.greyAreas.filter((g) => !g.resolved);

  // Calcul dynamique de la répartition par segment
  const totalClients = Math.max(1, state.clients.length);
  const segmentEntries = Object.entries(
    state.clients.reduce<Record<string, number>>((acc, client) => {
      acc[client.segment] = (acc[client.segment] ?? 0) + 1;
      return acc;
    }, {})
  );

  // Calcul du type de clientèle (Personne physique vs Personne morale)
  const physicalCount = state.clients.filter((c) => c.clientType === 'PERSONNE_PHYSIQUE').length;
  const moralCount = state.clients.filter((c) => c.clientType === 'PERSONNE_MORALE').length;
  const physicalPct = Math.round((physicalCount / totalClients) * 100);
  const moralPct = 100 - physicalPct;

  // Données mensuelles inspirées du tableau de bord SmartMifin
  const monthlySeries = [
    { label: 'Juil', bars: 62, line: 48 },
    { label: 'Août', bars: 74, line: 58 },
    { label: 'Sept', bars: 68, line: 66 },
    { label: 'Oct', bars: 80, line: 72 },
    { label: 'Nov', bars: 86, line: 79 },
    { label: 'Déc', bars: 94, line: 88 },
  ];

  // Calcul des arcs SVG pour le donut des segments
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="space-y-6">
      {/* Bandeau d'accueil & statut cadrage */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:flex-row md:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Socle ELAVANIO TOGO opérationnel
          </span>
          <h2 className="mt-2 text-xl font-bold text-[#0F2757]">
            Bonjour {currentUser?.fullName ?? 'Martine'}, voici la situation du portefeuille
          </h2>
          <p className="text-sm text-slate-500">
            Toutes les règles (produits de crédit, agents, zones, permissions et champs KYC) sont pilotables sans modifier le code.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {can('hr', 'view') && (
            <button
              type="button"
              onClick={() => onNavigate('hr')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#163156] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F2757]"
            >
              <UserCheck className="h-4 w-4 text-[#F5A524]" />
              Gérer Employés & Démissions
            </button>
          )}
          {can('permissions', 'view') && (
            <button
              type="button"
              onClick={() => onNavigate('permissions')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F2757] hover:bg-slate-50"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Profils & Permissions
            </button>
          )}
        </div>
      </div>

      {/* KPIs principaux */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div role="button" tabIndex={0} onClick={() => onNavigate('clients')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('clients')}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Clients enregistrés
            </span>
            <span className="rounded-lg bg-sky-50 p-2 text-sky-700">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#0F2757]">{clientCount ?? '…'}</p>
          <p className="mt-1 text-xs text-slate-500">
            Voir tous les dossiers →
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Épargne & Tontine (31 cases)
            </span>
            <span className="rounded-lg bg-emerald-50 p-2 text-emerald-700">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#0F2757]">{formatFcfa(totalSavings)}</p>
          <p className="mt-1 text-xs text-slate-500">
            {state.tontineBooklets.length} livret(s) 31 cases suivis
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Portefeuille Crédit
            </span>
            <span className="rounded-lg bg-amber-50 p-2 text-amber-700">
              <Coins className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#0F2757]">{formatFcfa(totalLoansVolume)}</p>
          <p className="mt-1 text-xs text-slate-500">
            {state.loanProducts.filter((p) => p.active).length} types de crédit actifs
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Équipe & Accès
            </span>
            <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-[#0F2757]">
            {activeEmployees.length} actif(s)
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {resignedEmployees.length} démissionnaire(s) archivé(s)
          </p>
        </div>
      </div>

      {/* Graphique d'évolution mensuelle + Zones d'ombre à éclaircir */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Évolution mensuelle (style SmartMifin) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0F2757]">
                Évolution mensuelle (Collecte Tontine & Crédits)
              </h3>
              <p className="text-xs text-slate-500">
                Barres : volume collecté · Courbe : progression des dossiers actifs
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              +18 % ce semestre
            </span>
          </div>

          <div className="relative h-56 w-full pt-4">
            <div className="flex h-44 items-end justify-between gap-4 border-b border-slate-200 px-4">
              {monthlySeries.map((pt) => (
                <div key={pt.label} className="flex flex-1 flex-col items-center gap-2">
                  <div className="relative flex h-36 w-full items-end justify-center">
                    <div
                      className="w-8 rounded-t-md bg-emerald-400/90 transition-all sm:w-10"
                      style={{ height: `${pt.bars}%` }}
                      title={`${pt.label} : indice ${pt.bars}`}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-500">{pt.label}</span>
                </div>
              ))}
            </div>
            {/* Courbe bleue superposée */}
            <svg
              className="pointer-events-none absolute inset-x-0 top-4 h-36 w-full"
              viewBox="0 0 600 140"
              preserveAspectRatio="none"
            >
              <polyline
                fill="none"
                stroke="#2563eb"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={monthlySeries
                  .map((pt, idx) => `${50 + idx * 100},${135 - pt.line * 1.2}`)
                  .join(' ')}
              />
            </svg>
          </div>
        </div>

        {/* Zones d'ombre à éclaircir */}
        <div className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-800">
                <AlertTriangle className="h-4 w-4" />
                Zones d’ombre à éclaircir
              </span>
              <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-xs font-bold text-amber-900">
                {unresolvedGreyAreas.length} en attente
              </span>
            </div>
            <p className="mt-1 text-xs text-amber-900/80">
              Points en cours de collecte avec la DG Martine (les paramètres provisoires restent modifiables à tout moment).
            </p>
            <ul className="mt-4 space-y-2.5">
              {state.greyAreas.slice(0, 4).map((topic) => (
                <li
                  key={topic.id}
                  className="flex items-start gap-2 rounded-lg bg-white/90 p-2.5 text-xs shadow-2xs"
                >
                  <span
                    className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${
                      topic.resolved ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-800">{topic.title}</p>
                    <p className="text-[11px] text-slate-500">{topic.domain}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {can('validation_policies', 'view') && (
            <button
              type="button"
              onClick={() => onNavigate('validation_policies')}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#163156] py-2 text-xs font-semibold text-white hover:bg-[#0F2757]"
            >
              Ouvrir l’atelier Décisions & Zones d’ombre
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Anneaux SmartMifin : Par segment + Type de clientèle */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Donut par segment */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#0F2757]">Répartition par segment</h3>
          <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative h-40 w-40 shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                {segmentEntries.map(([segment, count]) => {
                  const pct = count / totalClients;
                  const dashLength = pct * circumference;
                  const dashOffset = -cumulativeOffset;
                  cumulativeOffset += dashLength;
                  return (
                    <circle
                      key={segment}
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="transparent"
                      stroke={SEGMENT_COLORS[segment] ?? '#3b82f6'}
                      strokeWidth="20"
                      strokeDasharray={`${dashLength} ${circumference}`}
                      strokeDashoffset={dashOffset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-medium text-amber-600">Total</span>
                <span className="text-2xl font-bold text-[#0F2757]">{state.clients.length}</span>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
              {segmentEntries.map(([segment, count]) => (
                <div key={segment} className="flex items-center gap-2 text-xs">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: SEGMENT_COLORS[segment] ?? '#3b82f6' }}
                  />
                  <span className="truncate text-slate-700">{segment}</span>
                  <span className="ml-auto font-semibold text-slate-900">
                    {Math.round((count / totalClients) * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Donut Type de clientèle */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#0F2757]">Type de clientèle</h3>
          <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
            <div className="relative h-40 w-40 shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke="#15803d"
                  strokeWidth="20"
                  strokeDasharray={`${(physicalPct / 100) * circumference} ${circumference}`}
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke="#3b82f6"
                  strokeWidth="20"
                  strokeDasharray={`${(moralPct / 100) * circumference} ${circumference}`}
                  strokeDashoffset={-((physicalPct / 100) * circumference)}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-medium text-slate-500">Total</span>
                <span className="text-2xl font-bold text-[#0F2757]">{state.clients.length}</span>
              </div>
            </div>

            <div className="flex-1 space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-[#15803d]" />
                  <span className="font-medium text-slate-700">Personne physique</span>
                </div>
                <span className="font-bold text-slate-900">
                  {physicalCount} ({physicalPct}%)
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-[#3b82f6]" />
                  <span className="font-medium text-slate-700">Personne morale / Groupes</span>
                </div>
                <span className="font-bold text-slate-900">
                  {moralCount} ({moralPct}%)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
