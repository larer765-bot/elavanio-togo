'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { useElavanio } from '@/context/ElavanioContext';
import { countCustomOverrides, isFullAccess } from '@/lib/rbac';
import type { Employee } from '@/types/elavanio';
import type { NavSectionKey } from '@/components/AppShell';

interface EmployeesViewProps {
  onOpenPermissionsForEmployee: (employeeId: string) => void;
  onNavigate: (nav: NavSectionKey) => void;
}

export function EmployeesView({
  onOpenPermissionsForEmployee,
}: EmployeesViewProps) {
  const {
    state,
    can,
    upsertEmployee,
    resignEmployeeWithHandover,
    reactivateEmployee,
  } = useElavanio();

  const [tab, setTab] = useState<'ACTIFS' | 'ARCHIVES'>('ACTIFS');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [resigningEmployee, setResigningEmployee] = useState<Employee | null>(null);

  // Form state for add/edit employee
  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('+228 ');
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState('role-agent-credit');
  const [zoneIds, setZoneIds] = useState<string[]>(['zone-agoe']);
  const [allAccessOverride, setAllAccessOverride] = useState(false);
  const [notes, setNotes] = useState('');

  // Form state for resignation + handover
  const [targetAgentId, setTargetAgentId] = useState('');
  const [leftAt, setLeftAt] = useState('2026-12-14');
  const [departureReason, setDepartureReason] = useState('Démission volontaire');
  const [transferZones, setTransferZones] = useState(true);
  const [transferClients, setTransferClients] = useState(true);
  const [transferBooklets, setTransferBooklets] = useState(true);
  const [transferLoans, setTransferLoans] = useState(true);

  const canCreate = can('hr_employees', 'create');
  const canEdit = can('hr_employees', 'edit');
  const canApprove = can('hr_employees', 'approve');

  const activeEmployees = state.employees.filter((e) => e.status === 'ACTIF');
  const archivedEmployees = state.employees.filter((e) => e.status !== 'ACTIF');
  const displayedEmployees = tab === 'ACTIFS' ? activeEmployees : archivedEmployees;

  const openNewModal = () => {
    setEditingEmployee(null);
    setFullName('');
    setTitle('Agent Terrain & Crédit');
    setPhone('+228 ');
    setEmail('');
    setRoleId('role-agent-credit');
    setZoneIds(state.zones[0] ? [state.zones[0].id] : []);
    setAllAccessOverride(false);
    setNotes('');
    setShowAddModal(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setFullName(emp.fullName);
    setTitle(emp.title);
    setPhone(emp.phone);
    setEmail(emp.email ?? '');
    setRoleId(emp.roleId);
    setZoneIds(emp.zoneIds);
    setAllAccessOverride(emp.allAccessOverride);
    setNotes(emp.notes ?? '');
    setShowAddModal(true);
  };

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;

    const employee: Employee = editingEmployee
      ? {
          ...editingEmployee,
          fullName: fullName.trim(),
          title: title.trim() || 'Employé',
          phone: phone.trim(),
          email: email.trim() || undefined,
          roleId,
          zoneIds,
          allAccessOverride,
          notes: notes.trim() || undefined,
        }
      : {
          id: `emp-${Date.now()}`,
          matricule: `ELV-${String(state.employees.length + 1).padStart(3, '0')}`,
          fullName: fullName.trim(),
          title: title.trim() || 'Agent Terrain',
          phone: phone.trim(),
          email: email.trim() || undefined,
          roleId,
          zoneIds,
          status: 'ACTIF',
          hiredAt: new Date().toISOString().slice(0, 10),
          allAccessOverride,
          customGrants: {},
          customRevokes: {},
          notes: notes.trim() || undefined,
        };

    upsertEmployee(employee, !editingEmployee);
    setShowAddModal(false);
  };

  const openResignModal = (emp: Employee) => {
    const candidates = activeEmployees.filter((a) => a.id !== emp.id);
    setResigningEmployee(emp);
    setTargetAgentId(candidates[0]?.id ?? '');
    setLeftAt(new Date().toISOString().slice(0, 10));
    setDepartureReason('Démission volontaire');
    setTransferZones(true);
    setTransferClients(true);
    setTransferBooklets(true);
    setTransferLoans(true);
  };

  const handleConfirmResignation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resigningEmployee || !targetAgentId) return;
    resignEmployeeWithHandover({
      resigningEmployeeId: resigningEmployee.id,
      targetAgentId,
      leftAt,
      departureReason,
      transferZones,
      transferClients,
      transferBooklets,
      transferLoans,
    });
    setResigningEmployee(null);
  };

  const toggleZone = (zId: string) => {
    setZoneIds((prev) =>
      prev.includes(zId) ? prev.filter((id) => id !== zId) : [...prev, zId]
    );
  };

  const getPortfolioCounts = (empId: string) => ({
    clients: state.clients.filter((c) => c.assignedAgentId === empId).length,
    booklets: state.tontineBooklets.filter((b) => b.agentId === empId).length,
    loans: state.loans.filter((l) => l.agentId === empId && l.status !== 'REJETE').length,
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-[#0F2757]">
            Administration &gt; Organigramme, Employés & Démissions
          </h2>
          <p className="text-sm text-slate-500">
            Ajoutez de nouveaux agents au fur et à mesure, gérez leurs accès individuels et transférez proprement un portefeuille en cas de démission.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#163156] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#0F2757]"
          >
            <UserPlus className="h-4 w-4 text-[#F5A524]" />
            + Nouvel employé / agent
          </button>
        )}
      </div>

      {/* Tabs Actifs / Archives */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab('ACTIFS')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === 'ACTIFS'
              ? 'bg-[#163156] text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          Équipe active ({activeEmployees.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('ARCHIVES')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === 'ARCHIVES'
              ? 'bg-[#163156] text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          Démissionnaires & Archivés ({archivedEmployees.length})
        </button>
      </div>

      {/* Liste des employés */}
      {displayedEmployees.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Aucun employé démissionnaire archivé pour le moment
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Lorsqu’un employé démissionne, son compte est désactivé ici (jamais supprimé) pour préserver 100 % de l’historique.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {displayedEmployees.map((emp) => {
            const role = state.roles.find((r) => r.id === emp.roleId);
            const fullAccess = isFullAccess(emp, state.roles);
            const overridesCount = countCustomOverrides(emp);
            const counts = getPortfolioCounts(emp.id);
            const assignedZones = state.zones.filter((z) => emp.zoneIds.includes(z.id));
            const handoverTarget = emp.handedOverToAgentId
              ? state.employees.find((e) => e.id === emp.handedOverToAgentId)
              : undefined;

            return (
              <div
                key={emp.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs ${
                  emp.status === 'ACTIF' ? 'border-slate-200' : 'border-rose-200 bg-rose-50/20'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                          emp.status === 'ACTIF'
                            ? 'bg-[#163156] text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {emp.fullName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#0F2757]">{emp.fullName}</h3>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                            {emp.matricule}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {emp.title} · Profil :{' '}
                          <span className="font-semibold text-slate-700">{role?.name}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          emp.status === 'ACTIF'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {emp.status === 'ACTIF' ? 'Actif' : 'Démissionnaire (accès coupé)'}
                      </span>
                      {emp.status === 'ACTIF' && fullAccess && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          <Shield className="h-3 w-3" />
                          Accès Total
                        </span>
                      )}
                      {emp.status === 'ACTIF' && !fullAccess && overridesCount > 0 && (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                          +{overridesCount} surcharge(s)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Coordonnées & Zones */}
                  <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {emp.phone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {assignedZones.length > 0
                        ? assignedZones.map((z) => z.name).join(', ')
                        : 'Aucune zone'}
                    </span>
                  </div>

                  {/* Portefeuille détenu */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                    <div>
                      <p className="text-base font-bold text-[#0F2757]">{counts.clients}</p>
                      <p className="text-[11px] text-slate-500">Clients</p>
                    </div>
                    <div>
                      <p className="text-base font-bold text-[#0F2757]">{counts.booklets}</p>
                      <p className="text-[11px] text-slate-500">Livrets 31 cases</p>
                    </div>
                    <div>
                      <p className="text-base font-bold text-[#0F2757]">{counts.loans}</p>
                      <p className="text-[11px] text-slate-500">Crédits suivis</p>
                    </div>
                  </div>

                  {emp.status !== 'ACTIF' && (
                    <div className="mt-3 rounded-xl border border-rose-200 bg-white p-3 text-xs text-rose-800">
                      <p className="font-semibold">
                        Départ le {emp.leftAt} — Motif : {emp.departureReason}
                      </p>
                      {handoverTarget && (
                        <p className="mt-0.5 text-rose-700">
                          Portefeuille transféré à : <strong>{handoverTarget.fullName}</strong>
                        </p>
                      )}
                    </div>
                  )}

                  {emp.notes && (
                    <p className="mt-3 text-xs italic text-slate-500">{emp.notes}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  {emp.status === 'ACTIF' ? (
                    <>
                      {can('permissions', 'edit') && (
                        <button
                          type="button"
                          onClick={() => onOpenPermissionsForEmployee(emp.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#0F2757] hover:bg-slate-50"
                        >
                          <Shield className="h-3.5 w-3.5 text-amber-600" />
                          Droits & Accès
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Modifier
                        </button>
                      )}
                      {canApprove && emp.id !== 'emp-martine' && (
                        <button
                          type="button"
                          onClick={() => openResignModal(emp)}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Démission & Transfert
                        </button>
                      )}
                    </>
                  ) : (
                    canApprove && (
                      <button
                        type="button"
                        onClick={() => reactivateEmployee(emp.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Réactiver le compte
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modale Ajout / Modification Employé */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveEmployee}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#0F2757]">
              {editingEmployee ? `Modifier ${editingEmployee.fullName}` : 'Ajouter un nouvel employé / agent'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              L’employé hérite de son profil et peut recevoir des zones ou un accès total immédiat.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Nom complet *</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex. Ama Sena"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Fonction / Poste *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex. Agent Terrain Zone Agoè"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Téléphone *</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Profil RBAC *</label>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
                >
                  {state.roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">Zones affectées</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {state.zones.map((z) => {
                  const selected = zoneIds.includes(z.id);
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => toggleZone(z.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        selected
                          ? 'border-[#163156] bg-[#163156] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {z.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={allAccessOverride}
                  onChange={(e) => setAllAccessOverride(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#163156]"
                />
                <div className="text-xs">
                  <span className="font-bold text-amber-900">
                    Donner accès à toute l’application (Super Admin individuel)
                  </span>
                  <p className="text-amber-800">
                    Si coché, cet employé verra et pourra gérer tous les modules, quel que soit son profil.
                  </p>
                </div>
              </label>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">Notes internes</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
              />
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#163156] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F2757]"
              >
                <Plus className="h-4 w-4" />
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assistant Démission & Transfert de Portefeuille */}
      {resigningEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleConfirmResignation}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-rose-100 p-2.5 text-rose-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F2757]">
                  Démission & Transfert de portefeuille — {resigningEmployee.fullName}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Le compte de {resigningEmployee.fullName} sera immédiatement désactivé (jamais supprimé) afin de préserver tout l’historique comptable et les logs.
                </p>
              </div>
            </div>

            {(() => {
              const c = getPortfolioCounts(resigningEmployee.id);
              return (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-bold text-[#0F2757]">Portefeuille actuellement rattaché :</p>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <span className="rounded-md bg-white px-2.5 py-1 font-semibold shadow-2xs">
                      {c.clients} client(s)
                    </span>
                    <span className="rounded-md bg-white px-2.5 py-1 font-semibold shadow-2xs">
                      {c.booklets} livret(s) 31 cases
                    </span>
                    <span className="rounded-md bg-white px-2.5 py-1 font-semibold shadow-2xs">
                      {c.loans} dossier(s) crédit
                    </span>
                    <span className="rounded-md bg-white px-2.5 py-1 font-semibold shadow-2xs">
                      {resigningEmployee.zoneIds.length} zone(s)
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Agent / Responsable repreneur *
                </label>
                <select
                  required
                  value={targetAgentId}
                  onChange={(e) => setTargetAgentId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
                >
                  {activeEmployees
                    .filter((e) => e.id !== resigningEmployee.id)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.title})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Date de départ *</label>
                <input
                  type="date"
                  required
                  value={leftAt}
                  onChange={(e) => setLeftAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">Motif du départ *</label>
              <input
                required
                value={departureReason}
                onChange={(e) => setDepartureReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#163156]"
              />
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-200 p-3 text-xs">
              <p className="font-bold text-[#0F2757]">Éléments à transférer automatiquement :</p>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={transferZones}
                  onChange={(e) => setTransferZones(e.target.checked)}
                />
                Transférer ses zones terrain au repreneur
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={transferClients}
                  onChange={(e) => setTransferClients(e.target.checked)}
                />
                Transférer tous ses clients actifs
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={transferBooklets}
                  onChange={(e) => setTransferBooklets(e.target.checked)}
                />
                Transférer ses livrets tontine 31 cases en cours
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={transferLoans}
                  onChange={(e) => setTransferLoans(e.target.checked)}
                />
                Transférer le suivi de ses crédits en cours
              </label>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Cette opération génère une entrée horodatée dans le Journal (Logs).
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResigningEmployee(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <ArrowRightLeft className="h-4 w-4" />
                Confirmer démission & transférer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
