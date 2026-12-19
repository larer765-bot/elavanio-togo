'use client';

import React, { useState } from 'react';
import {
  Activity,
  Bell,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  FileText,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  RotateCcw,
  Settings,
  Shield,
  ShieldCheck,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useElavanio } from '@/context/ElavanioContext';
import type { AppNotification, ModuleKey } from '@/types/elavanio';

export type NavSectionKey =
  | 'dashboard'
  | 'reports'
  | 'clients'
  | 'products'
  | 'savings'
  | 'loans'
  | 'operations'
  | 'recovery'
  | 'accounting'
  | 'hr'
  | 'compliance'
  | 'organization'
  | 'permissions'
  | 'referentials'
  | 'alerts'
  | 'logs'
  | 'regulatory'
  | 'connectors'
  | 'validation_policies'
  | 'zone_control'
  | 'settings'
  | 'ai_assistant';

interface NavItem {
  key: NavSectionKey;
  moduleKey: ModuleKey;
  label: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  heading?: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { key: 'dashboard', moduleKey: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
      { key: 'reports', moduleKey: 'reports', label: 'Rapports', icon: FileText },
    ],
  },
  {
    heading: 'OPÉRATIONS MÉTIER',
    items: [
      { key: 'clients', moduleKey: 'clients', label: 'Gestion des Clients', icon: Users },
      { key: 'products', moduleKey: 'products', label: 'Produits Financiers', icon: Landmark },
      { key: 'savings', moduleKey: 'savings', label: 'Comptes & Épargne', icon: Wallet },
      { key: 'loans', moduleKey: 'loans', label: 'Octroi de Crédit', icon: Coins },
      { key: 'operations', moduleKey: 'operations', label: 'Opérations', icon: Activity },
      { key: 'recovery', moduleKey: 'recovery', label: 'Suivi & Recouvrement', icon: RotateCcw },
    ],
  },
  {
    heading: 'ADMINISTRATION & CONFORMITÉ',
    items: [
      { key: 'accounting', moduleKey: 'accounting', label: 'Comptabilité & Finance', icon: Coins },
      { key: 'hr', moduleKey: 'hr', label: 'Ressources Humaines', icon: Users },
      { key: 'compliance', moduleKey: 'compliance', label: 'Conformité & Risques', icon: Shield, badge: 'Nouveau' },
      { key: 'organization', moduleKey: 'organization', label: 'Organigramme', icon: Building2 },
      { key: 'permissions', moduleKey: 'permissions', label: 'Profils & Permissions', icon: ShieldCheck },
    ],
  },
  {
    heading: 'PARAMÈTRES & SYSTÈME',
    items: [
      { key: 'referentials', moduleKey: 'settings', label: 'Référentiels', icon: BookOpenCheck },
      { key: 'alerts', moduleKey: 'settings', label: 'Alertes', icon: Bell },
      { key: 'logs', moduleKey: 'logs', label: 'Journal (Logs)', icon: FileText },
      { key: 'regulatory', moduleKey: 'settings', label: 'Zone réglementaire', icon: Shield },
      { key: 'connectors', moduleKey: 'settings', label: 'Connecteurs externes', icon: LayoutDashboard },
      { key: 'validation_policies', moduleKey: 'validation_policies', label: 'Politiques de validation', icon: ClipboardCheck },
      { key: 'zone_control', moduleKey: 'settings', label: 'Contrôle des paramètres de zone', icon: MapPin },
      { key: 'settings', moduleKey: 'settings', label: 'Paramétrage', icon: Settings },
      { key: 'ai_assistant', moduleKey: 'dashboard', label: 'Assistant IA', icon: HelpCircle },
    ],
  },
];

interface AppShellProps {
  activeNav: NavSectionKey;
  onSelectNav: (nav: NavSectionKey) => void;
  children: React.ReactNode;
}

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 60_000) return 'À l’instant';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `Il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Il y a ${days} j`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

function NotificationKindIcon({ notification }: { notification: AppNotification }) {
  const cls = 'mt-0.5 h-4 w-4 shrink-0';
  switch (notification.kind) {
    case 'LOAN_DISBURSED':
      return <Wallet className={`${cls} text-emerald-600`} />;
    case 'LOAN_DECISION':
      return notification.title.toLowerCase().includes('refus') ? (
        <XCircle className={`${cls} text-rose-600`} />
      ) : (
        <CheckCircle2 className={`${cls} text-sky-600`} />
      );
    case 'TONTINE':
      return <BookOpenCheck className={`${cls} text-violet-600`} />;
    case 'SYSTEM':
      return <Bell className={`${cls} text-slate-500`} />;
    default:
      return <Coins className={`${cls} text-amber-600`} />;
  }
}

export function AppShell({ activeNav, onSelectNav, children }: AppShellProps) {
  const {
    state,
    currentUser,
    currentRole,
    isCurrentUserFullAccess,
    can,
    switchCurrentEmployee,
    logout,
    resetDemoData,
    markNotificationRead,
    markAllNotificationsRead,
  } = useElavanio();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const activeEmployees = state.employees.filter((e) => e.status === 'ACTIF');
  const unresolvedGreyAreas = state.greyAreas.filter((g) => !g.resolved).length;
  const pendingLoans = state.loans.filter(
    (l) => l.status === 'EN_ATTENTE_VALIDATION' || l.status === 'ENQUETE_TERRAIN'
  ).length;
  const alertsCount = unresolvedGreyAreas + pendingLoans;
  const myNotifications = currentUser
    ? (state.notifications ?? [])
        .filter((n) => n.recipientId === currentUser.id)
        .slice()
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];
  const unreadCount = myNotifications.filter((n) => !n.readAt).length;

  const handleNotificationClick = (notification: AppNotification) => {
    markNotificationRead(notification.id);
    if (notification.loanId || notification.module === 'loans') {
      onSelectNav('loans');
    } else if (notification.module === 'validation_policies') {
      onSelectNav('validation_policies');
    }
    setNotifOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#163156] text-slate-100 select-none">
      {/* Brand header */}
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5A524] to-[#d97706] shadow-md">
          <Building2 className="h-5 w-5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold tracking-wide text-white">ELAVANIO TOGO</p>
          <p className="truncate text-[11px] text-sky-200/80">Microfinance Modulaire</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-300 hover:bg-white/10 lg:hidden"
          aria-label="Fermer le menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="sidebar-scroll flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group, gIdx) => {
          const visibleItems = group.items.filter((item) => can(item.moduleKey, 'view'));
          if (visibleItems.length === 0) return null;

          return (
            <div key={gIdx}>
              {group.heading && (
                <p className="mb-2 px-3 text-[10px] font-semibold tracking-wider text-sky-200/60 uppercase">
                  {group.heading}
                </p>
              )}
              <ul className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.key;
                  const dynamicBadge =
                    item.key === 'validation_policies' && unresolvedGreyAreas > 0
                      ? `${unresolvedGreyAreas}`
                      : item.badge;

                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectNav(item.key);
                          setMobileOpen(false);
                        }}
                        className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${
                          isActive
                            ? 'bg-white/12 text-white shadow-sm'
                            : 'text-slate-200/85 hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        {isActive && (
                          <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#F5A524]" />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-[#F5A524]' : 'text-sky-200/80'
                          }`}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                        {dynamicBadge && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              item.key === 'validation_policies'
                                ? 'bg-[#F5A524]/20 text-[#fbbf24]'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {dynamicBadge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Bottom user summary */}
      <div className="border-t border-white/10 p-3">
        <div className="rounded-xl bg-white/8 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5A524] text-xs font-bold text-[#0F2757]">
                {currentUser?.fullName.slice(0, 2).toUpperCase() ?? 'EL'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">
                  {currentUser?.fullName ?? 'Utilisateur'}
                </p>
                <p className="truncate text-[11px] text-sky-200/80">
                  {isCurrentUserFullAccess
                    ? 'Accès Total'
                    : currentRole?.name ?? 'Profil'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Déconnexion"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f3f4f5]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 shadow-xs lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Ouvrir le menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm font-bold text-[#0F2757] sm:text-base">
                Système de Gestion ELAVANIO
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Direction Générale & Opérations — Lomé, Togo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Session Switcher (Hidden in production) */}
            {process.env.NODE_ENV === 'development' && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                <Shield className="h-4 w-4 text-[#163156]" />
                <select
                  id="session-switcher"
                  value={currentUser?.id ?? ''}
                  onChange={(e) => switchCurrentEmployee(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-[#0F2757] outline-none"
                >
                  {activeEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                title="Notifications & alertes"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F5A524] px-1 text-[10px] font-bold text-[#0F2757]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-[#0F2757]">
                      Notifications ({unreadCount} non lue{unreadCount > 1 ? 's' : ''})
                    </span>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-xs font-medium text-[#163156] hover:underline"
                        >
                          Tout marquer comme lu
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-slate-400 hover:text-slate-600"
                      >
                        Fermer
                      </button>
                    </div>
                  </div>
                  <div className="max-h-80 space-y-1.5 overflow-y-auto text-xs">
                    {myNotifications.length === 0 ? (
                      <p className="px-1 py-3 text-center text-slate-400">
                        Aucune notification pour le moment.
                      </p>
                    ) : (
                      myNotifications.slice(0, 20).map((notification) => {
                        const isUnread = !notification.readAt;
                        return (
                          <button
                            key={notification.id}
                            type="button"
                            onClick={() => handleNotificationClick(notification)}
                            className={`flex w-full items-start gap-2 rounded-lg p-2 text-left transition ${
                              isUnread ? 'bg-amber-50 hover:bg-amber-100' : 'hover:bg-slate-50'
                            }`}
                          >
                            <NotificationKindIcon notification={notification} />
                            <span className="min-w-0 flex-1">
                              <span
                                className={`block truncate font-semibold ${
                                  isUnread ? 'text-slate-900' : 'text-slate-700'
                                }`}
                              >
                                {notification.title}
                              </span>
                              <span className="block truncate text-slate-500">
                                {notification.body}
                              </span>
                              <span className="mt-0.5 block text-[10px] text-slate-400">
                                {formatRelativeTime(notification.createdAt)}
                              </span>
                            </span>
                            {isUnread && (
                              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F5A524]" />
                            )}
                          </button>
                        );
                      })
                    )}

                    {(pendingLoans > 0 || unresolvedGreyAreas > 0) && (
                      <div className="space-y-1.5 border-t border-slate-100 pt-2">
                        {pendingLoans > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectNav('loans');
                              setNotifOpen(false);
                            }}
                            className="flex w-full items-start gap-2 rounded-lg bg-amber-50 p-2 text-left hover:bg-amber-100"
                          >
                            <Activity className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                            <div>
                              <p className="font-semibold text-amber-900">
                                {pendingLoans} dossier(s) de crédit
                              </p>
                              <p className="text-amber-700">En attente de validation.</p>
                            </div>
                          </button>
                        )}
                        {unresolvedGreyAreas > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectNav('validation_policies');
                              setNotifOpen(false);
                            }}
                            className="flex w-full items-start gap-2 rounded-lg bg-sky-50 p-2 text-left hover:bg-sky-100"
                          >
                            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                            <div>
                              <p className="font-semibold text-sky-900">
                                {unresolvedGreyAreas} zone(s) d’ombre
                              </p>
                              <p className="text-sky-700">
                                Questions de cadrage à traiter.
                              </p>
                            </div>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Reset demo (Hidden in production) */}
            {process.env.NODE_ENV === 'development' && (
              <button
                type="button"
                onClick={resetDemoData}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                title="Réinitialiser les données"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Démo</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6">{children}</main>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-6 py-3 text-xs text-slate-500">
          <span>ELAVANIO TOGO — Socle Modulaire v1 (Stockage local prêt pour PostgreSQL / Supabase)</span>
          <span>Connecteurs prêts : Moov Money · Mixx by Yas · SMS / WhatsApp</span>
        </footer>
      </div>
    </div>
  );
}
