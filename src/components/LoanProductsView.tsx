'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Edit3,
  Plus,
  Power,
  SlidersHorizontal,
} from 'lucide-react';
import { useElavanio } from '@/context/ElavanioContext';
import {
  DURATION_UNIT_LABELS,
  FREQUENCY_LABELS,
  formatFcfa,
  simulateLoanSchedule,
} from '@/lib/finance';
import type {
  DurationUnit,
  InterestMethod,
  LoanCategory,
  LoanProduct,
  RepaymentFrequency,
} from '@/types/elavanio';

const CATEGORY_LABELS: Record<LoanCategory, string> = {
  TONTINE: 'Tontine / Épargne Journalière',
  COMMERCE: 'Commerce / Fonds de roulement',
  ARTISAN: 'Artisan / Équipement',
  GROUPE_SOLIDAIRE: 'Groupe Solidaire',
  SCOLAIRE_URGENCE: 'Scolaire / Urgence',
  SPECIAL: 'Crédit spécial',
  AUTRE: 'Autre produit sur mesure',
};

export function LoanProductsView({ onlySpecial = false }: { onlySpecial?: boolean }) {
  const { state, currentUser, can, upsertLoanProduct, toggleLoanProductActive } = useElavanio();
  const canCreate = can('products', 'create');
  const canEdit = can('products', 'edit');
  const visibleProducts = state.loanProducts.filter((p) =>
    onlySpecial ? p.category === 'SPECIAL' : p.category !== 'SPECIAL'
  );

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<LoanProduct | null>(null);
  const [simProductId, setSimProductId] = useState<string>(state.loanProducts[0]?.id ?? '');
  const [simAmount, setSimAmount] = useState<number>(200000);

  // Form state
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState<LoanCategory>('AUTRE');
  const [description, setDescription] = useState('');
  const [isProvisional, setIsProvisional] = useState(true);
  const [minAmountFcfa, setMinAmountFcfa] = useState(25000);
  const [maxAmountFcfa, setMaxAmountFcfa] = useState(500000);
  const [interestRatePercent, setInterestRatePercent] = useState(4);
  const [interestMethod, setInterestMethod] = useState<InterestMethod>('FIXE');
  const [frequency, setFrequency] = useState<RepaymentFrequency>('MENSUELLE');
  const [durationValue, setDurationValue] = useState(6);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('MOIS');
  const [gracePeriodPeriods, setGracePeriodPeriods] = useState(0);
  const [applicationFeePercent, setApplicationFeePercent] = useState(1);
  const [penaltyPerLateDayPercent, setPenaltyPerLateDayPercent] = useState(0.5);
  const [minPriorSavingsPercent, setMinPriorSavingsPercent] = useState(15);
  const [minTontineDays, setMinTontineDays] = useState(0);
  const [guarantorRequired, setGuarantorRequired] = useState(true);
  const [fieldSurveyRequired, setFieldSurveyRequired] = useState(true);
  const [groupLoanOnly, setGroupLoanOnly] = useState(false);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setCode(`CRD-${state.loanProducts.length + 1}`);
    setCategory(onlySpecial ? 'SPECIAL' : 'COMMERCE');
    setDescription('');
    setIsProvisional(true);
    setMinAmountFcfa(50000);
    setMaxAmountFcfa(1000000);
    setInterestRatePercent(3.5);
    setInterestMethod('FIXE');
    setFrequency('HEBDOMADAIRE');
    setDurationValue(12);
    setDurationUnit('SEMAINES');
    setGracePeriodPeriods(0);
    setApplicationFeePercent(1);
    setPenaltyPerLateDayPercent(0.5);
    setMinPriorSavingsPercent(15);
    setMinTontineDays(0);
    setGuarantorRequired(true);
    setFieldSurveyRequired(true);
    setGroupLoanOnly(false);
    setShowModal(true);
  };

  const openEditModal = (p: LoanProduct) => {
    setEditing(p);
    setName(p.name);
    setCode(p.code);
    setCategory(p.category);
    setDescription(p.description);
    setIsProvisional(p.isProvisional);
    setMinAmountFcfa(p.minAmountFcfa);
    setMaxAmountFcfa(p.maxAmountFcfa);
    setInterestRatePercent(p.interestRatePercent);
    setInterestMethod(p.interestMethod);
    setFrequency(p.frequency);
    setDurationValue(p.durationValue);
    setDurationUnit(p.durationUnit);
    setGracePeriodPeriods(p.gracePeriodPeriods);
    setApplicationFeePercent(p.applicationFeePercent);
    setPenaltyPerLateDayPercent(p.penaltyPerLateDayPercent);
    setMinPriorSavingsPercent(p.eligibility.minPriorSavingsPercent);
    setMinTontineDays(p.eligibility.minTontineDays);
    setGuarantorRequired(p.eligibility.guarantorRequired);
    setFieldSurveyRequired(p.eligibility.fieldSurveyRequired);
    setGroupLoanOnly(p.eligibility.groupLoanOnly);
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const product: LoanProduct = {
      id: editing?.id ?? `prod-${Date.now()}`,
      code: code.trim() || `CRD-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      category,
      description: description.trim(),
      active: editing?.active ?? true,
      isProvisional,
      minAmountFcfa: Number(minAmountFcfa),
      maxAmountFcfa: Number(maxAmountFcfa),
      interestRatePercent: Number(interestRatePercent),
      interestMethod,
      frequency,
      durationValue: Number(durationValue),
      durationUnit,
      gracePeriodPeriods: Number(gracePeriodPeriods),
      applicationFeePercent: Number(applicationFeePercent),
      penaltyPerLateDayPercent: Number(penaltyPerLateDayPercent),
      eligibility: {
        minPriorSavingsPercent: Number(minPriorSavingsPercent),
        minTontineDays: Number(minTontineDays),
        guarantorRequired,
        fieldSurveyRequired,
        groupLoanOnly,
      },
      updatedAt: new Date().toISOString(),
      updatedBy: currentUser?.fullName ?? 'Martine (DG)',
    };

    upsertLoanProduct(product, !editing);
    setSimProductId(product.id);
    setShowModal(false);
  };

  const simProduct =
    state.loanProducts.find((p) => p.id === simProductId) ?? state.loanProducts[0];

  const simulation = useMemo(() => {
    if (!simProduct) return null;
    const boundedAmount = Math.min(
      Math.max(simAmount, simProduct.minAmountFcfa),
      simProduct.maxAmountFcfa
    );
    return simulateLoanSchedule(simProduct, boundedAmount);
  }, [simProduct, simAmount]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-[#0F2757]">
            Produits Financiers &gt; Crédits & Taux (Catalogue Paramétrable)
          </h2>
          <p className="text-sm text-slate-500">
            Table dynamique <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">loan_products</code> : toute modification effectuée par la DG Martine s’applique immédiatement aux simulations et nouvelles demandes.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#163156] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#0F2757]"
          >
            <Plus className="h-4 w-4 text-[#F5A524]" />
            + Nouveau type de crédit
          </button>
        )}
      </div>

      {/* Info cadrage crédit */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <p className="font-bold">Règles de crédit modulaires (aucune valeur en dur)</p>
          <p className="mt-0.5">
            Les produits marqués <strong>« À confirmer DG »</strong> contiennent des valeurs de démarrage modifiables en 1 clic dès que vous aurez finalisé toutes les conditions exactes de crédit d’ELAVANIO TOGO.
          </p>
        </div>
      </div>

      {/* Grille des produits */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {visibleProducts.map((product) => (
          <div
            key={product.id}
            className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs ${
              product.active ? 'border-slate-200' : 'border-slate-200 opacity-65'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F2757]">
                      {product.code}
                    </span>
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                      {CATEGORY_LABELS[product.category]}
                    </span>
                    {product.isProvisional ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        À confirmer DG
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Validé
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-base font-bold text-[#0F2757]">{product.name}</h3>
                </div>

                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    product.active
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {product.active ? 'Actif' : 'Désactivé'}
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-600">{product.description}</p>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-[10px] text-slate-500 uppercase">Plafond</p>
                  <p className="font-bold text-[#0F2757]">
                    {product.minAmountFcfa.toLocaleString('fr-FR')} –{' '}
                    {product.maxAmountFcfa.toLocaleString('fr-FR')} F
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase">Taux & Mode</p>
                  <p className="font-bold text-[#0F2757]">
                    {product.interestRatePercent}% ({product.interestMethod === 'FIXE' ? 'Fixe' : 'Dégressif'})
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase">Fréquence</p>
                  <p className="font-bold text-[#0F2757]">{FREQUENCY_LABELS[product.frequency]}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase">Durée</p>
                  <p className="font-bold text-[#0F2757]">
                    {product.durationValue} {DURATION_UNIT_LABELS[product.durationUnit]}
                  </p>
                </div>
              </div>

              {/* Conditions d'éligibilité */}
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-md border border-slate-200 px-2 py-0.5 text-slate-600">
                  Épargne préalable : {product.eligibility.minPriorSavingsPercent}%
                </span>
                {product.eligibility.minTontineDays > 0 && (
                  <span className="rounded-md border border-slate-200 px-2 py-0.5 text-slate-600">
                    Min {product.eligibility.minTontineDays} jours tontine
                  </span>
                )}
                {product.eligibility.guarantorRequired && (
                  <span className="rounded-md border border-slate-200 px-2 py-0.5 text-slate-600">
                    Caution obligatoire
                  </span>
                )}
                {product.eligibility.fieldSurveyRequired && (
                  <span className="rounded-md border border-slate-200 px-2 py-0.5 text-slate-600">
                    Enquête terrain requise
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  setSimProductId(product.id);
                  setSimAmount(Math.round((product.minAmountFcfa + product.maxAmountFcfa) / 2));
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#163156] hover:underline"
              >
                <Calculator className="h-3.5 w-3.5" />
                Simuler cet échéancier
              </button>

              {canEdit && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(product)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Paramétrer
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLoanProductActive(product.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Power className="h-3.5 w-3.5" />
                    {product.active ? 'Désactiver' : 'Activer'}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Simulateur dynamique branché sur le catalogue */}
      {simProduct && simulation && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-[#F5A524]" />
              <div>
                <h3 className="text-sm font-bold text-[#0F2757]">
                  Simulateur d’échéancier en temps réel
                </h3>
                <p className="text-xs text-slate-500">
                  Lit directement les paramètres enregistrés dans <code className="font-mono">loan_products</code>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={simProduct.id}
                onChange={(e) => setSimProductId(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#0F2757]"
              >
                {state.loanProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step={5000}
                min={simProduct.minAmountFcfa}
                max={simProduct.maxAmountFcfa}
                value={simAmount}
                onChange={(e) => setSimAmount(Number(e.target.value))}
                className="w-36 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-[#0F2757]"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Capital simulé</p>
              <p className="text-sm font-bold text-[#0F2757]">{formatFcfa(simulation.principalFcfa)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Intérêts totaux</p>
              <p className="text-sm font-bold text-[#0F2757]">{formatFcfa(simulation.totalInterestFcfa)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Frais de dossier</p>
              <p className="text-sm font-bold text-[#0F2757]">{formatFcfa(simulation.applicationFeeFcfa)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Épargne préalable exigée</p>
              <p className="text-sm font-bold text-amber-700">
                {formatFcfa(simulation.requiredPriorSavingsFcfa)}
              </p>
            </div>
            <div className="rounded-xl bg-[#163156] p-3 text-white">
              <p className="text-[11px] text-sky-200">
                Échéance moyenne ({simulation.installmentsCount}x)
              </p>
              <p className="text-sm font-bold text-[#F5A524]">
                {formatFcfa(simulation.installmentAverageFcfa)}
              </p>
            </div>
          </div>

          <div className="mt-4 max-h-56 overflow-y-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2"># Échéance</th>
                  <th className="px-3 py-2">Capital</th>
                  <th className="px-3 py-2">Intérêt</th>
                  <th className="px-3 py-2">Total à payer</th>
                  <th className="px-3 py-2">Capital restant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {simulation.rows.slice(0, 12).map((row) => (
                  <tr key={row.installmentNumber}>
                    <td className="px-3 py-2 font-semibold">#{row.installmentNumber}</td>
                    <td className="px-3 py-2">{formatFcfa(row.principalFcfa)}</td>
                    <td className="px-3 py-2">{formatFcfa(row.interestFcfa)}</td>
                    <td className="px-3 py-2 font-bold text-[#0F2757]">{formatFcfa(row.totalFcfa)}</td>
                    <td className="px-3 py-2 text-slate-500">
                      {formatFcfa(row.remainingPrincipalFcfa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modale Création / Modification Produit Crédit */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#0F2757]">
              {editing ? `Modifier : ${editing.name}` : '+ Nouveau type de crédit (Paramétrage DG)'}
            </h3>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Nom du produit *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Crédit Moto-Taxi Zémidjan"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Code produit</label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Catégorie</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as LoanCategory)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Mode de calcul des intérêts</label>
                <select
                  value={interestMethod}
                  onChange={(e) => setInterestMethod(e.target.value as InterestMethod)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="FIXE">Taux fixe</option>
                  <option value="DEGRESSIF">Taux dégressif</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Montant minimum (FCFA)</label>
                <input
                  type="number"
                  required
                  value={minAmountFcfa}
                  onChange={(e) => setMinAmountFcfa(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Montant maximum (FCFA)</label>
                <input
                  type="number"
                  required
                  value={maxAmountFcfa}
                  onChange={(e) => setMaxAmountFcfa(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Taux d’intérêt (%)</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={interestRatePercent}
                  onChange={(e) => setInterestRatePercent(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Fréquence de remboursement</label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as RepaymentFrequency)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {Object.entries(FREQUENCY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Durée</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="number"
                    min={1}
                    required
                    value={durationValue}
                    onChange={(e) => setDurationValue(Number(e.target.value))}
                    className="w-1/2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                  <select
                    value={durationUnit}
                    onChange={(e) => setDurationUnit(e.target.value as DurationUnit)}
                    className="w-1/2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="JOURS">Jours</option>
                    <option value="SEMAINES">Semaines</option>
                    <option value="MOIS">Mois</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Épargne préalable (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={minPriorSavingsPercent}
                  onChange={(e) => setMinPriorSavingsPercent(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="text-xs font-semibold text-slate-700">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={guarantorRequired}
                  onChange={(e) => setGuarantorRequired(e.target.checked)}
                />
                Caution / garant obligatoire
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fieldSurveyRequired}
                  onChange={(e) => setFieldSurveyRequired(e.target.checked)}
                />
                Enquête terrain obligatoire
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={groupLoanOnly}
                  onChange={(e) => setGroupLoanOnly(e.target.checked)}
                />
                Réservé aux Groupes Solidaires
              </label>
              <label className="flex items-center gap-2 font-semibold text-amber-800">
                <input
                  type="checkbox"
                  checked={isProvisional}
                  onChange={(e) => setIsProvisional(e.target.checked)}
                />
                Règles provisoires (en attente validation DG)
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#163156] px-4 py-2 text-xs font-semibold text-white"
              >
                Enregistrer le produit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
