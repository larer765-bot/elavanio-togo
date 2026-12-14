'use client';

import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Lock,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  UserCog,
} from 'lucide-react';
import { useElavanio } from '@/context/ElavanioContext';
import {
  ACTION_LABELS,
  ALL_ACTIONS,
  MODULE_CATALOG,
  getEffectivePermissions,
} from '@/lib/rbac';
import type { ActionKey, ModuleKey, RoleProfile } from '@/types/elavanio';

interface PermissionsViewProps {
  initialEmployeeId?: string | null;
}

export function PermissionsView({ initialEmployeeId }: PermissionsViewProps) {
  const { state, can, upsertRoleProfile, updateEmployeeAccess } = useElavanio();

  const [mode, setMode] = useState<'ROLES' | 'INDIVIDUEL'>(
    initialEmployeeId ? 'INDIVIDUEL' : 'ROLES'
  );
  const [selectedRoleId, setSelectedRoleId] = useState<string>(state.roles[2]?.id ?? state.roles[0].id);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(
    initialEmployeeId ?? state.employees[1]?.id ?? state.employees[0].id
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  // Nouveau profil modal
  const [showNewRoleModal, setShowNewRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleCode, setNewRoleCode] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const canEdit = can('permissions', 'edit');
  const selectedRole = state.roles.find((r) => r.id === selectedRoleId) ?? state.roles[0];
  const selectedEmployee =
    state.employees.find((e) => e.id === selectedEmployeeId) ?? state.employees[0];
  const employeeBaseRole = state.roles.find((r) => r.id === selectedEmployee?.roleId);

  const filteredModules = MODULE_CATALOG.filter(
    (m) =>
      m.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.section.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const showToast = (msg: string) => {
    setSavedFeedback(msg);
    setTimeout(() => setSavedFeedback(null), 2500);
  };

  const toggleRolePermission = (moduleKey: ModuleKey, action: ActionKey) => {
    if (!canEdit || !selectedRole) return;
    const current = selectedRole.permissions[moduleKey] ?? [];
    const exists = current.includes(action);
    const updatedActions = exists
      ? current.filter((a) => a !== action)
      : [...current, action];

    const updatedRole: RoleProfile = {
      ...selectedRole,
      permissions: {
        ...selectedRole.permissions,
        [moduleKey]: updatedActions,
      },
      updatedAt: new Date().toISOString(),
    };
    upsertRoleProfile(updatedRole, false);
    showToast(`Permission mise à jour pour ${selectedRole.name}`);
  };

  const toggleRoleAllAccess = () => {
    if (!canEdit || !selectedRole) return;
    upsertRoleProfile(
      {
        ...selectedRole,
        allAccess: !selectedRole.allAccess,
        updatedAt: new Date().toISOString(),
      },
      false
    );
    showToast(`Statut Accès Total mis à jour pour ${selectedRole.name}`);
  };

  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    const id = `role-${Date.now()}`;
    const code =
      newRoleCode.trim().toUpperCase() ||
      newRoleName
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_');

    const role: RoleProfile = {
      id,
      code,
      name: newRoleName.trim(),
      description: newRoleDesc.trim() || 'Profil personnalisé créé depuis l’interface.',
      allAccess: false,
      permissions: { dashboard: ['view'] },
      updatedAt: new Date().toISOString(),
    };
    upsertRoleProfile(role, true);
    setSelectedRoleId(id);
    setShowNewRoleModal(false);
    setNewRoleName('');
    setNewRoleCode('');
    setNewRoleDesc('');
    showToast(`Nouveau profil « ${role.name} » créé`);
  };

  const handleToggleEmployeeAllAccess = () => {
    if (!canEdit || !selectedEmployee) return;
    updateEmployeeAccess(selectedEmployee.id, {
      allAccessOverride: !selectedEmployee.allAccessOverride,
      customGrants: selectedEmployee.customGrants,
      customRevokes: selectedEmployee.customRevokes,
    });
    showToast(
      !selectedEmployee.allAccessOverride
        ? `Accès Total activé pour ${selectedEmployee.fullName}`
        : `Accès Total désactivé pour ${selectedEmployee.fullName}`
    );
  };

  const handleCycleEmployeeAction = (moduleKey: ModuleKey, action: ActionKey) => {
    if (!canEdit || !selectedEmployee) return;

    const baseHas = employeeBaseRole?.permissions[moduleKey]?.includes(action) ?? false;
    const grants = selectedEmployee.customGrants[moduleKey] ?? [];
    const revokes = selectedEmployee.customRevokes[moduleKey] ?? [];

    let nextGrants = [...grants];
    let nextRevokes = [...revokes];

    if (baseHas) {
      // Le profil donne déjà ce droit -> on bascule la révocation individuelle
      if (revokes.includes(action)) {
        nextRevokes = revokes.filter((a) => a !== action);
      } else {
        nextRevokes = [...revokes, action];
      }
    } else {
      // Le profil ne donne pas ce droit -> on bascule l'octroi individuel
      if (grants.includes(action)) {
        nextGrants = grants.filter((a) => a !== action);
      } else {
        nextGrants = [...grants, action];
      }
    }

    updateEmployeeAccess(selectedEmployee.id, {
      allAccessOverride: selectedEmployee.allAccessOverride,
      customGrants: { ...selectedEmployee.customGrants, [moduleKey]: nextGrants },
      customRevokes: { ...selectedEmployee.customRevokes, [moduleKey]: nextRevokes },
    });
    showToast(`Surcharge individuelle enregistrée pour ${selectedEmployee.fullName}`);
  };

  const effectiveForEmployee = getEffectivePermissions(selectedEmployee, state.roles);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:flex-row md:items-center">
        <div>
          <h2 className="text-lg font-bold text-[#0F2757]">
            Administration &gt; Profils & Permissions (RBAC Hybride)
          </h2>
          <p className="text-sm text-slate-500">
            Configurez ce que chaque profil peut voir, puis accordez au besoin des accès individuels ou l’accès total à toute l’application à un employé précis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedFeedback && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {savedFeedback}
            </span>
          )}
          <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setMode('ROLES')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'ROLES' ? 'bg-[#163156] text-white' : 'text-slate-600'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Par Profil (Rôles)
            </button>
            <button
              type="button"
              onClick={() => setMode('INDIVIDUEL')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'INDIVIDUEL' ? 'bg-[#163156] text-white' : 'text-slate-600'
              }`}
            >
              <UserCog className="h-3.5 w-3.5" />
              Par Employé (Accès sur mesure)
            </button>
          </div>
        </div>
      </div>

      {/* Mode 1 : Par Profil (inspiré directement du HTML SmartMifin) */}
      {mode === 'ROLES' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Liste des Profils à gauche */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2757]">Profils</h3>
              {can('permissions', 'create') && (
                <button
                  type="button"
                  onClick={() => setShowNewRoleModal(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-[#0F2757] hover:bg-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nouveau profil
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              {state.roles.map((role) => {
                const isSelected = role.id === selectedRole?.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'bg-[#163156] text-white shadow-xs'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">{role.name}</p>
                      <p
                        className={`truncate font-mono text-[10px] ${
                          isSelected ? 'text-sky-200' : 'text-slate-400'
                        }`}
                      >
                        {role.code}
                      </p>
                    </div>
                    {role.allAccess && (
                      <span className="ml-2 shrink-0 rounded-full bg-[#F5A524] px-2 py-0.5 text-[10px] font-bold text-[#0F2757]">
                        ALL_ACCESS
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Matrice des Permissions à droite */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-bold text-[#0F2757]">
                  Permissions : {selectedRole?.name}
                </h3>
                <p className="text-xs text-slate-500">{selectedRole?.description}</p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={Boolean(selectedRole?.allAccess)}
                  onChange={toggleRoleAllAccess}
                  className="h-4 w-4 accent-[#163156]"
                />
                Accès total (ALL_ACCESS)
              </label>
            </div>

            {/* Recherche module */}
            <div className="relative mt-4">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrer par module ou fonctionnalité..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#163156] focus:bg-white"
              />
            </div>

            {/* Table des permissions */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-3 font-semibold">Module / Fonctionnalité</th>
                    {ALL_ACTIONS.map((act) => (
                      <th key={act} className="px-2 py-2.5 text-center font-semibold">
                        {ACTION_LABELS[act]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredModules.map((mod) => {
                    const rolePerms = selectedRole?.permissions[mod.key] ?? [];
                    return (
                      <tr key={mod.key} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-[#0F2757]">{mod.label}</p>
                          <p className="text-[11px] text-slate-400">
                            {mod.section} · {mod.description}
                          </p>
                        </td>
                        {ALL_ACTIONS.map((action) => {
                          const supported = mod.supportedActions.includes(action);
                          const checked = selectedRole?.allAccess || rolePerms.includes(action);
                          return (
                            <td key={action} className="px-2 py-3 text-center">
                              {supported ? (
                                <input
                                  type="checkbox"
                                  disabled={!canEdit || Boolean(selectedRole?.allAccess)}
                                  checked={checked}
                                  onChange={() => toggleRolePermission(mod.key, action)}
                                  className="h-4 w-4 cursor-pointer accent-[#163156] disabled:cursor-not-allowed"
                                />
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2 : Surcharges Individuelles & Accès Total par Employé */}
      {mode === 'INDIVIDUEL' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Liste des employés à gauche */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
            <h3 className="mb-3 text-sm font-bold text-[#0F2757]">
              Sélectionner un employé actif
            </h3>
            <div className="space-y-1.5">
              {state.employees
                .filter((e) => e.status === 'ACTIF')
                .map((emp) => {
                  const role = state.roles.find((r) => r.id === emp.roleId);
                  const isSel = emp.id === selectedEmployee?.id;
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => setSelectedEmployeeId(emp.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${
                        isSel
                          ? 'bg-[#163156] text-white'
                          : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold">{emp.fullName}</p>
                        <p
                          className={`truncate text-[11px] ${
                            isSel ? 'text-sky-200' : 'text-slate-500'
                          }`}
                        >
                          {role?.name}
                        </p>
                      </div>
                      {(emp.allAccessOverride || role?.allAccess) && (
                        <span className="ml-2 shrink-0 rounded-full bg-[#F5A524] px-2 py-0.5 text-[10px] font-bold text-[#0F2757]">
                          TOUT
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Panneau d'accès sur mesure à droite */}
          {selectedEmployee && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
              <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-bold text-[#0F2757]">
                    Accès individuels : {selectedEmployee.fullName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Profil de base : <strong>{employeeBaseRole?.name}</strong>. Vous pouvez ici étendre ou restreindre ce qu’il voit, ou lui donner accès à toute l’application.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={handleToggleEmployeeAllAccess}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    selectedEmployee.allAccessOverride
                      ? 'bg-[#F5A524] text-[#0F2757] shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Sparkles className="h-4 w-4" />
                  {selectedEmployee.allAccessOverride
                    ? 'Accès Total ACTIVÉ (cliquer pour retirer)'
                    : 'Donner accès à toute l’application'}
                </button>
              </div>

              {selectedEmployee.allAccessOverride || employeeBaseRole?.allAccess ? (
                <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                  <Shield className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-bold">
                      {selectedEmployee.fullName} dispose actuellement de l’ACCÈS TOTAL à 100 % de l’application.
                    </p>
                    <p className="mt-1">
                      Tous les modules, paramètres et validations sont débloqués pour cet utilisateur. Testez sa vue directement avec le sélecteur « Vue active » en haut de l’écran.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-[#163156]" /> Hérité du profil
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Accordé en plus (+)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Retiré individuellement (-)
                    </span>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-semibold">Module</th>
                          {ALL_ACTIONS.map((act) => (
                            <th key={act} className="px-2 py-2 text-center font-semibold">
                              {ACTION_LABELS[act]}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {MODULE_CATALOG.map((mod) => (
                          <tr key={mod.key} className="hover:bg-slate-50/60">
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-[#0F2757]">{mod.label}</p>
                            </td>
                            {ALL_ACTIONS.map((action) => {
                              const supported = mod.supportedActions.includes(action);
                              if (!supported) {
                                return (
                                  <td key={action} className="px-2 py-2.5 text-center text-slate-300">
                                    —
                                  </td>
                                );
                              }

                              const baseHas =
                                employeeBaseRole?.permissions[mod.key]?.includes(action) ?? false;
                              const isGranted =
                                selectedEmployee.customGrants[mod.key]?.includes(action) ?? false;
                              const isRevoked =
                                selectedEmployee.customRevokes[mod.key]?.includes(action) ?? false;
                              const effective = effectiveForEmployee[mod.key]?.includes(action);

                              let badgeStyle = 'border-slate-200 bg-white text-slate-300';
                              if (isGranted) {
                                badgeStyle = 'border-emerald-600 bg-emerald-600 text-white';
                              } else if (isRevoked) {
                                badgeStyle = 'border-rose-400 bg-rose-50 text-rose-600';
                              } else if (baseHas) {
                                badgeStyle = 'border-[#163156] bg-[#163156] text-white';
                              }

                              return (
                                <td key={action} className="px-2 py-2.5 text-center">
                                  <button
                                    type="button"
                                    disabled={!canEdit}
                                    onClick={() => handleCycleEmployeeAction(mod.key, action)}
                                    title={
                                      isGranted
                                        ? 'Accordé en surcharge (+)'
                                        : isRevoked
                                          ? 'Retiré en surcharge (-)'
                                          : baseHas
                                            ? 'Hérité du profil'
                                            : 'Non autorisé'
                                    }
                                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md border text-[11px] font-bold transition ${badgeStyle}`}
                                  >
                                    {effective ? (
                                      <Check className="h-3.5 w-3.5" />
                                    ) : isRevoked ? (
                                      <Lock className="h-3 w-3" />
                                    ) : (
                                      ''
                                    )}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modale Nouveau Profil */}
      {showNewRoleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateRole}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#0F2757]">Créer un nouveau profil</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Nom du profil *</label>
                <input
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="Ex. Superviseur Zone Nord"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Code technique</label>
                <input
                  value={newRoleCode}
                  onChange={(e) => setNewRoleCode(e.target.value)}
                  placeholder="Ex. SUPERVISEUR_NORD"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-[#163156]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewRoleModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163156] px-4 py-2 text-xs font-semibold text-white"
              >
                Créer le profil
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
