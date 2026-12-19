'use client';

import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { AppShell, type NavSectionKey } from '@/components/AppShell';
import { DashboardView } from '@/components/DashboardView';
import { EmployeesView } from '@/components/EmployeesView';
import { LoanProductsView } from '@/components/LoanProductsView';
import {
  ClientsView,
  LoansView,
  LogsView,
  SettingsConnectorsView,
  TontineView,
  ValidationPoliciesView,
  ZonesView,
} from '@/components/OperationalViews';
import { PermissionsView } from '@/components/PermissionsView';
import { LoginScreen } from '@/components/LoginScreen';
import { useElavanio } from '@/context/ElavanioContext';
import type { ModuleKey } from '@/types/elavanio';

const NAV_TO_MODULE: Record<NavSectionKey, ModuleKey> = {
  dashboard: 'dashboard',
  reports: 'reports',
  clients: 'clients',
  products: 'products',
  savings: 'savings',
  loans: 'loans',
  operations: 'operations',
  recovery: 'recovery',
  accounting: 'accounting',
  hr: 'hr',
  compliance: 'compliance',
  organization: 'organization',
  permissions: 'permissions',
  referentials: 'settings',
  alerts: 'settings',
  logs: 'logs',
  regulatory: 'settings',
  connectors: 'settings',
  validation_policies: 'validation_policies',
  zone_control: 'settings',
  settings: 'settings',
  ai_assistant: 'dashboard',
};

export default function HomePage() {
  const { state, hydrated, can } = useElavanio();
  const [activeNav, setActiveNav] = useState<NavSectionKey>('dashboard');
  const [permTargetEmployeeId, setPermTargetEmployeeId] = useState<string | null>(null);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3f4f5]">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-semibold text-[#0F2757] shadow-xs">
          Chargement de la plateforme ELAVANIO TOGO...
        </div>
      </div>
    );
  }

  if (!state.isAuthenticated) {
    return <LoginScreen />;
  }

  const effectiveNav: NavSectionKey = can(NAV_TO_MODULE[activeNav], 'view')
    ? activeNav
    : 'dashboard';
  const requiredModule = NAV_TO_MODULE[effectiveNav];
  const isAllowed = can(requiredModule, 'view');

  const handleOpenPermissionsForEmployee = (employeeId: string) => {
    setPermTargetEmployeeId(employeeId);
    setActiveNav('permissions');
  };

  return (
    <AppShell
      activeNav={effectiveNav}
      onSelectNav={(nav) => {
        if (nav !== 'permissions') {
          setPermTargetEmployeeId(null);
        }
        setActiveNav(nav);
      }}
    >
      {!isAllowed ? (
        <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <Lock className="mx-auto h-8 w-8 text-rose-500" />
          <h2 className="mt-3 text-base font-bold text-[#0F2757]">Accès non autorisé</h2>
          <p className="mt-1 text-xs text-slate-500">
            Votre profil actuel ne dispose pas de la permission pour consulter ce module.
          </p>
          <button
            type="button"
            onClick={() => setActiveNav('dashboard')}
            className="mt-4 rounded-xl bg-[#163156] px-4 py-2 text-xs font-semibold text-white"
          >
            Retour au Tableau de bord
          </button>
        </div>
      ) : (
        <>
          {effectiveNav === 'dashboard' && <DashboardView onNavigate={setActiveNav} />}
          {effectiveNav === 'clients' && <ClientsView />}
          {effectiveNav === 'products' && <LoanProductsView />}
          {(effectiveNav === 'savings' ||
            effectiveNav === 'operations' ||
            effectiveNav === 'recovery' ||
            effectiveNav === 'accounting') && <TontineView />}
          {effectiveNav === 'loans' && <LoansView />}
          {effectiveNav === 'organization' && <ZonesView />}
          {effectiveNav === 'hr' && (
            <EmployeesView
              onOpenPermissionsForEmployee={handleOpenPermissionsForEmployee}
              onNavigate={setActiveNav}
            />
          )}
          {effectiveNav === 'permissions' && (
            <PermissionsView
              key={permTargetEmployeeId ?? 'default'}
              initialEmployeeId={permTargetEmployeeId}
            />
          )}
          {effectiveNav === 'validation_policies' && <ValidationPoliciesView />}
          {effectiveNav === 'compliance' && <ValidationPoliciesView />}
          {effectiveNav === 'logs' && <LogsView />}
          {effectiveNav === 'reports' && <LogsView />}
          {(effectiveNav === 'referentials' ||
            effectiveNav === 'alerts' ||
            effectiveNav === 'regulatory' ||
            effectiveNav === 'connectors' ||
            effectiveNav === 'zone_control' ||
            effectiveNav === 'settings') && <SettingsConnectorsView />}
          {effectiveNav === 'ai_assistant' && <DashboardView onNavigate={setActiveNav} />}
        </>
      )}
    </AppShell>
  );
}
