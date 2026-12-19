'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Coins,
  FileText,
  HelpCircle,
  MapPin,
  PlugZap,
  Plus,
  Send,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useElavanio } from '@/context/ElavanioContext';
import { formatFcfa } from '@/lib/finance';
import { exportTontinePDF, exportTontineExcel, exportLoanPDF, exportLoanExcel, exportLogsExcel } from '@/utils/export';
import type { Client, ClientSegment, ClientType, KycFieldConfig } from '@/types/elavanio';

/* 1. CLIENTS & KYC DYNAMIQUE */
export function ClientsView() {
  const { state, currentUser, isCurrentUserFullAccess, can, addClient } = useElavanio();
  const [showAdd, setShowAdd] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+228 ');
  const [clientType, setClientType] = useState<ClientType>('PERSONNE_PHYSIQUE');
  const [segment, setSegment] = useState<ClientSegment>('Urbain - Informel');
  const [zoneId, setZoneId] = useState(state.zones[0]?.id ?? '');
  const [kycValues, setKycValues] = useState<Record<string, string>>({});

  // Visibilité par portefeuille : DG / Accès total voit tout ; un agent voit sa zone/ses clients
  const visibleClients = isCurrentUserFullAccess
    ? state.clients
    : state.clients.filter(
        (c) =>
          c.assignedAgentId === currentUser?.id ||
          (currentUser?.zoneIds.includes(c.zoneId) ?? false)
      );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const client: Client = {
      id: `cli-${Date.now()}`,
      code: `CL-2026-${String(state.clients.length + 1).padStart(3, '0')}`,
      fullName: fullName.trim(),
      phone: phone.trim(),
      clientType,
      segment,
      zoneId,
      assignedAgentId: currentUser?.id ?? 'emp-bauris',
      kycStatus: 'EN_ATTENTE',
      savingsBalanceFcfa: 0,
      customKycValues: kycValues,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    addClient(client);
    setFullName('');
    setKycValues({});
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-[#0F2757]">
            Gestion des Clients & Dossiers KYC
          </h2>
          <p className="text-sm text-slate-500">
            {isCurrentUserFullAccess
              ? 'Vue globale Direction : tous les clients et portefeuilles.'
              : `Vue filtrée pour ${currentUser?.fullName} : uniquement les clients de votre portefeuille / vos zones.`}
          </p>
        </div>
        {can('clients', 'create') && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#163156] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0F2757]"
          >
            <Plus className="h-4 w-4 text-[#F5A524]" />
            + Nouveau client
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Client</th>
              <th className="px-4 py-3 font-semibold">Segment</th>
              <th className="px-4 py-3 font-semibold">Zone & Agent affecté</th>
              <th className="px-4 py-3 font-semibold">Épargne</th>
              <th className="px-4 py-3 font-semibold">Statut KYC</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleClients.map((client) => {
              const zone = state.zones.find((z) => z.id === client.zoneId);
              const agent = state.employees.find((e) => e.id === client.assignedAgentId);
              return (
                <tr key={client.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#0F2757]">{client.fullName}</p>
                    <p className="text-[11px] text-slate-500">
                      {client.code} · {client.phone}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                      {client.segment}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-700">{zone?.name ?? '—'}</p>
                    <p className="text-[11px] text-slate-500">Agent : {agent?.fullName ?? '—'}</p>
                  </td>
                  <td className="px-4 py-3 font-bold text-emerald-700">
                    {formatFcfa(client.savingsBalanceFcfa)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        client.kycStatus === 'COMPLET'
                          ? 'bg-emerald-50 text-emerald-700'
                          : client.kycStatus === 'EN_ATTENTE'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {client.kycStatus}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleAdd} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[#0F2757]">Enregistrer un client</h3>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">Nom / Raison sociale *</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Téléphone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Type</label>
                <select
                  value={clientType}
                  onChange={(e) => setClientType(e.target.value as ClientType)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="PERSONNE_PHYSIQUE">Personne physique</option>
                  <option value="PERSONNE_MORALE">Personne morale / Groupe</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Segment</label>
                <select
                  value={segment}
                  onChange={(e) => setSegment(e.target.value as ClientSegment)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option>Urbain - Informel</option>
                  <option>Groupe Solidaire</option>
                  <option>Artisan</option>
                  <option>Agriculteur/Rural</option>
                  <option>Urbain - Salarié</option>
                  <option>Professionnel/MSME</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Zone</label>
                <select
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {state.zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-bold text-[#0F2757]">Champs KYC personnalisés actifs :</p>
              {state.kycFields
                .filter((f) => f.active)
                .map((field) => (
                  <div key={field.id}>
                    <label className="text-[11px] font-semibold text-slate-600">
                      {field.label} {field.required ? '*' : ''}
                    </label>
                    <input
                      required={field.required}
                      value={kycValues[field.id] ?? ''}
                      onChange={(e) =>
                        setKycValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                      }
                      className="mt-0.5 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                    />
                  </div>
                ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163156] px-4 py-2 text-xs font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* 2. TONTINE LIVRET 31 CASES */
export function TontineView() {
  const { state, can, toggleTontineBox } = useElavanio();
  const canEdit = can('savings', 'edit');

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-[#F5A524]" />
          <h2 className="text-lg font-bold text-[#0F2757]">
            Tontines &gt; Collecte Journalière (Livret 31 Cases)
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Cliquez sur une case (1 à 31) pour pointer ou annuler une cotisation journalière. Chaque mouvement est tracé dans le Journal.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {state.tontineBooklets.map((booklet) => {
          const client = state.clients.find((c) => c.id === booklet.clientId);
          const agent = state.employees.find((e) => e.id === booklet.agentId);
          const totalCollected = booklet.checkedBoxes.length * booklet.dailyMiseFcfa;

          return (
            <div
              key={booklet.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="font-mono text-xs font-bold text-[#163156]">{booklet.code}</span>
                  <h3 className="text-base font-bold text-[#0F2757]">{client?.fullName}</h3>
                  <p className="text-xs text-slate-500">
                    Collecteur : <strong>{agent?.fullName}</strong> · Mise :{' '}
                    <strong>{formatFcfa(booklet.dailyMiseFcfa)}/case</strong>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">{booklet.monthLabel}</p>
                  <p className="text-base font-bold text-emerald-700">{formatFcfa(totalCollected)}</p>
                  <p className="text-[11px] text-slate-500">
                    {booklet.checkedBoxes.length} / 31 cases
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-7 gap-2 sm:grid-cols-8">
                {Array.from({ length: 31 }, (_, i) => i + 1).map((num) => {
                  const checked = booklet.checkedBoxes.includes(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleTontineBox(booklet.id, num)}
                      className={`flex h-9 items-center justify-center rounded-lg border text-xs font-bold transition ${
                        checked
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-[#163156]'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => exportTontinePDF(booklet, client)}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Export PDF
                </button>
                <button
                  type="button"
                  onClick={() => exportTontineExcel(booklet, client)}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Export Excel
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* 3. OCTROI DE CREDIT */
export function LoansView() {
  const { state, currentUser, can, addLoanApplication, updateLoanStatus } = useElavanio();
  const [showNew, setShowNew] = useState(false);
  const [clientId, setClientId] = useState(state.clients[0]?.id ?? '');
  const [productId, setProductId] = useState(state.loanProducts[0]?.id ?? '');
  const [amountFcfa, setAmountFcfa] = useState(150000);
  const [surveyOpinion, setSurveyOpinion] = useState('');

  const canCreate = can('loans', 'create');
  const canApprove = can('loans', 'approve');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const client = state.clients.find((c) => c.id === clientId);
    if (!client) return;
    addLoanApplication({
      id: `loan-${Date.now()}`,
      reference: `DOS-2026-${String(state.loans.length + 17).padStart(3, '0')}`,
      clientId,
      productId,
      agentId: currentUser?.id ?? client.assignedAgentId,
      zoneId: client.zoneId,
      amountFcfa: Number(amountFcfa),
      status: 'ENQUETE_TERRAIN',
      surveyDone: false,
      surveyOpinion: surveyOpinion.trim() || undefined,
      requestedAt: new Date().toISOString().slice(0, 10),
    });
    setShowNew(false);
    setSurveyOpinion('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-[#0F2757]">
            Octroi de Crédit & Enquêtes Terrain
          </h2>
          <p className="text-sm text-slate-500">
            Les demandes de crédit utilisent en direct les produits paramétrés par la DG. Les règles définitives restent modifiables au fur et à mesure.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#163156] px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Coins className="h-4 w-4 text-[#F5A524]" />
            + Nouvelle demande de crédit
          </button>
        )}
      </div>

      <div className="space-y-3">
        {state.loans.map((loan) => {
          const client = state.clients.find((c) => c.id === loan.clientId);
          const product = state.loanProducts.find((p) => p.id === loan.productId);
          const agent = state.employees.find((e) => e.id === loan.agentId);

          return (
            <div
              key={loan.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:flex-row md:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#163156]">
                    {loan.reference}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {loan.status}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-bold text-[#0F2757]">
                  {client?.fullName} — {formatFcfa(loan.amountFcfa)}
                </h3>
                <p className="text-xs text-slate-500">
                  Produit : <strong>{product?.name}</strong> · Agent :{' '}
                  <strong>{agent?.fullName}</strong> · Demandé le {loan.requestedAt}
                </p>
                {loan.surveyOpinion && (
                  <p className="mt-1 text-xs italic text-slate-600">
                    Avis enquête : « {loan.surveyOpinion} »
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {loan.status === 'ENQUETE_TERRAIN' && (
                  <button
                    type="button"
                    onClick={() =>
                      updateLoanStatus(
                        loan.id,
                        'EN_ATTENTE_VALIDATION',
                        'Enquête terrain favorable validée.'
                      )
                    }
                    className="rounded-lg bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                  >
                    Clôturer enquête terrain
                  </button>
                )}
                {canApprove && loan.status === 'EN_ATTENTE_VALIDATION' && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateLoanStatus(loan.id, 'APPROUVE')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Approuver (Décision)
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLoanStatus(loan.id, 'REJETE')}
                      className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Rejeter
                    </button>
                  </>
                )}
                {canApprove && loan.status === 'APPROUVE' && (
                  <button
                    type="button"
                    onClick={() => updateLoanStatus(loan.id, 'DECAISSE')}
                    className="rounded-lg bg-[#163156] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Marquer décaissé
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => exportLoanPDF(loan, client, product)}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => exportLoanExcel(loan, client, product)}
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  Excel
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[#0F2757]">Nouvelle demande de crédit</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Client</label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {state.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Produit de crédit actif</label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {state.loanProducts
                    .filter((p) => p.active)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.interestRatePercent}%)
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Montant (FCFA)</label>
                <input
                  type="number"
                  required
                  value={amountFcfa}
                  onChange={(e) => setAmountFcfa(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Notes préliminaires</label>
                <textarea
                  rows={2}
                  value={surveyOpinion}
                  onChange={(e) => setSurveyOpinion(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163156] px-4 py-2 text-xs font-semibold text-white"
              >
                Soumettre
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

/* 4. AGENCES & ZONES TERRAIN */
export function ZonesView() {
  const { state, can, upsertZone } = useElavanio();
  const [name, setName] = useState('');
  const [commune, setCommune] = useState('');
  const [description, setDescription] = useState('');

  const handleAddZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    upsertZone(
      {
        id: `zone-${Date.now()}`,
        code: `Z-${String(state.zones.length + 1).padStart(2, '0')}`,
        name: name.trim(),
        commune: commune.trim() || 'Lomé',
        active: true,
        description: description.trim(),
      },
      true
    );
    setName('');
    setCommune('');
    setDescription('');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-lg font-bold text-[#0F2757]">
          Agences & Distribution &gt; Zones Terrain
        </h2>
        <p className="text-sm text-slate-500">
          Créez de nouvelles zones au fur et à mesure de la croissance d’ELAVANIO TOGO (en plus de Bauris et Christauble).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="grid grid-cols-1 gap-4 lg:col-span-2">
          {state.zones.map((zone) => {
            const agents = state.employees.filter(
              (e) => e.status === 'ACTIF' && e.zoneIds.includes(zone.id)
            );
            const clientsCount = state.clients.filter((c) => c.zoneId === zone.id).length;
            return (
              <div
                key={zone.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#F5A524]" />
                    <h3 className="text-sm font-bold text-[#0F2757]">{zone.name}</h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold">
                      {zone.code}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{zone.commune}</span>
                </div>
                {zone.description && (
                  <p className="mt-2 text-xs text-slate-600">{zone.description}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                  <span>
                    <Users className="mr-1 inline h-3.5 w-3.5" />
                    {clientsCount} client(s)
                  </span>
                  <span>
                    Agents actifs :{' '}
                    <strong>
                      {agents.length > 0 ? agents.map((a) => a.fullName).join(', ') : 'Aucun'}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {can('organization', 'create') && (
          <form
            onSubmit={handleAddZone}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <h3 className="text-sm font-bold text-[#0F2757]">+ Ajouter une zone</h3>
            <div className="mt-3 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Nom de la zone *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Zone Baguida / Port"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Commune / Préfecture</label>
                <input
                  value={commune}
                  onChange={(e) => setCommune(e.target.value)}
                  placeholder="Ex. Golfe 6"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#163156] py-2.5 text-xs font-semibold text-white"
              >
                Créer la zone
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* 5. DECISIONS & ZONES D'OMBRE */
export function ValidationPoliciesView() {
  const { state, can, updateApprovalPolicy, toggleGreyAreaResolved } = useElavanio();
  const canEdit = can('validation_policies', 'edit');

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#F5A524]" />
          <h2 className="text-lg font-bold text-[#0F2757]">
            Politiques de Décision & Zones d’Ombre à Éclaircir
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Centralisez ici les seuils de validation (règle 4 yeux, qui approuve quel montant) et suivez les points métier à valider avec la DG Martine.
        </p>
      </div>

      {/* Politiques d'approbation */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-sm font-bold text-[#0F2757]">Circuit de décision crédit</h3>
        <div className="mt-4 space-y-3">
          {state.approvalPolicies.map((pol) => (
            <div
              key={pol.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-xs font-bold text-[#0F2757]">{pol.label}</p>
                <p className="text-xs text-slate-600">{pol.description}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  disabled={!canEdit}
                  value={pol.approverRoleCode}
                  onChange={(e) =>
                    updateApprovalPolicy({ ...pol, approverRoleCode: e.target.value })
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F2757]"
                >
                  {state.roles.map((r) => (
                    <option key={r.id} value={r.code}>
                      Décideur : {r.name}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={pol.requireFourEyes}
                    onChange={(e) =>
                      updateApprovalPolicy({ ...pol, requireFourEyes: e.target.checked })
                    }
                  />
                  Double contrôle (4 yeux)
                </label>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Liste des zones d'ombre */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-bold text-[#0F2757]">
            Checklist des Zones d’Ombre ELAVANIO TOGO
          </h3>
        </div>
        <div className="mt-4 space-y-3">
          {state.greyAreas.map((topic) => (
            <div
              key={topic.id}
              className={`rounded-xl border p-4 ${
                topic.resolved
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-amber-200 bg-amber-50/50'
              }`}
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#0F2757]">
                    {topic.domain}
                  </span>
                  <h4 className="text-xs font-bold text-[#0F2757]">{topic.title}</h4>
                </div>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => toggleGreyAreaResolved(topic.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold ${
                    topic.resolved
                      ? 'bg-emerald-600 text-white'
                      : 'border border-amber-300 bg-white text-amber-900'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {topic.resolved ? 'Éclaircie' : 'Marquer comme éclaircie'}
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-700">
                <strong>Question ouverte :</strong> {topic.question}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                <strong>Réglage provisoire actif :</strong> {topic.currentAssumption}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* 6. JOURNAL LOGS */
export function LogsView() {
  const { state } = useElavanio();

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-[#F5A524]" />
          <h2 className="text-lg font-bold text-[#0F2757]">
            Journal (Logs d’Audit)
          </h2>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Historique horodaté des modifications de produits, changements de droits, démissions et opérations terrain.
          </p>
          <button
            type="button"
            onClick={() => exportLogsExcel(state.logs)}
            className="rounded-lg bg-[#163156] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F2757]"
          >
            Exporter en Excel
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Date / Heure</th>
              <th className="px-4 py-3 font-semibold">Acteur</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Résumé</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {state.logs.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                  {new Date(log.timestamp).toLocaleString('fr-FR')}
                </td>
                <td className="px-4 py-3">
                  <p className="font-bold text-[#0F2757]">{log.actorName}</p>
                  <p className="text-[10px] text-slate-500">{log.actorRole}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                    {log.action}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <p className="text-slate-700">{log.summary}</p>
                  {log.details && <p className="text-[11px] text-slate-500">{log.details}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* 7. PARAMETRAGE KYC & CONNECTEURS EXTERNES */
export function SettingsConnectorsView() {
  const { state, can, addKycField, toggleKycFieldActive } = useElavanio();
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<KycFieldConfig['kind']>('DOCUMENT');
  const [required, setRequired] = useState(false);

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    addKycField({
      id: `kyc-${Date.now()}`,
      label: label.trim(),
      kind,
      required,
      active: true,
    });
    setLabel('');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-lg font-bold text-[#0F2757]">
          Paramétrage KYC & Connecteurs Externes
        </h2>
        <p className="text-sm text-slate-500">
          Ajoutez de nouvelles pièces justificatives / champs d’enquête et préparez les intégrations Mobile Money & SMS/WhatsApp.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Champs KYC personnalisés */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[#F5A524]" />
            <h3 className="text-sm font-bold text-[#0F2757]">
              Champs & Pièces KYC personnalisables
            </h3>
          </div>

          <div className="mt-4 space-y-2">
            {state.kycFields.map((field) => (
              <div
                key={field.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#0F2757]">{field.label}</p>
                  <p className="text-[11px] text-slate-500">
                    Type : {field.kind} · {field.required ? 'Obligatoire' : 'Optionnel'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleKycFieldActive(field.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    field.active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {field.active ? 'Actif' : 'Inactif'}
                </button>
              </div>
            ))}
          </div>

          {can('settings', 'create') && (
            <form onSubmit={handleAddField} className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              <p className="text-xs font-bold text-[#0F2757]">+ Ajouter un champ / document KYC</p>
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex. Attestation de résidence ou Photo boutique"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as KycFieldConfig['kind'])}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                >
                  <option value="DOCUMENT">Document</option>
                  <option value="TEXTE">Champ texte</option>
                  <option value="GARANTIE">Garantie</option>
                  <option value="ENQUETE">Enquête terrain</option>
                </select>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={required}
                    onChange={(e) => setRequired(e.target.checked)}
                  />
                  Obligatoire
                </label>
                <button
                  type="submit"
                  className="ml-auto rounded-lg bg-[#163156] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Ajouter
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Connecteurs externes */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <PlugZap className="h-4 w-4 text-[#F5A524]" />
            <h3 className="text-sm font-bold text-[#0F2757]">
              Connecteurs Mobile Money & Notifications
            </h3>
          </div>
          <div className="mt-4 space-y-3">
            {state.connectors.map((con) => (
              <div
                key={con.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F2757]">{con.name}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-semibold text-sky-800">
                    <Send className="h-3 w-3" />
                    Prêt à brancher
                  </span>
                </div>
                <p className="mt-1 text-slate-600">{con.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
