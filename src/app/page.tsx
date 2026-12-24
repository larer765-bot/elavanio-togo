'use client';

import { useState } from 'react';
import { Hammer } from 'lucide-react';
import { AppShell, type NavSectionKey } from '@/components/AppShell';
import { ClientsLive } from '@/components/ClientsLive';
import { DashboardView } from '@/components/DashboardView';
import Tontine from './tontine/page';

export default function HomePage() {
  const [activeNav, setActiveNav] = useState<NavSectionKey>('dashboard');
  const ready = ['dashboard', 'clients', 'savings'].includes(activeNav);

  return (
    <AppShell activeNav={activeNav} onSelectNav={setActiveNav}>
      <div key={activeNav} className="view-enter">
        {activeNav === 'dashboard' && <DashboardView onNavigate={setActiveNav} />}
        {activeNav === 'clients' && <ClientsLive />}
        {activeNav === 'savings' && <Tontine />}
        {!ready && (
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <Hammer className="mx-auto h-8 w-8 text-[#F5A524]" />
            <h2 className="mt-3 text-base font-bold text-[#0F2757]">Module en construction</h2>
            <p className="mt-1 text-sm text-slate-500">Aucune opération ne peut encore y être enregistrée.</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
