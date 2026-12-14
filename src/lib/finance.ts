import type {
  DurationUnit,
  LoanProduct,
  RepaymentFrequency,
} from '@/types/elavanio';

export function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

export const FREQUENCY_LABELS: Record<RepaymentFrequency, string> = {
  JOURNALIERE: 'Journalière',
  HEBDOMADAIRE: 'Hebdomadaire',
  BIMENSUELLE: 'Bimensuelle',
  MENSUELLE: 'Mensuelle',
};

export const DURATION_UNIT_LABELS: Record<DurationUnit, string> = {
  JOURS: 'jours',
  SEMAINES: 'semaines',
  MOIS: 'mois',
};

export interface ScheduleRow {
  installmentNumber: number;
  principalFcfa: number;
  interestFcfa: number;
  totalFcfa: number;
  remainingPrincipalFcfa: number;
}

export interface SimulationResult {
  installmentsCount: number;
  principalFcfa: number;
  totalInterestFcfa: number;
  applicationFeeFcfa: number;
  totalToRepayFcfa: number;
  installmentAverageFcfa: number;
  requiredPriorSavingsFcfa: number;
  rows: ScheduleRow[];
}

function estimateDurationInDays(value: number, unit: DurationUnit): number {
  if (unit === 'JOURS') return Math.max(1, value);
  if (unit === 'SEMAINES') return Math.max(1, value * 7);
  return Math.max(1, value * 30);
}

function frequencyStepDays(frequency: RepaymentFrequency): number {
  switch (frequency) {
    case 'JOURNALIERE':
      return 1;
    case 'HEBDOMADAIRE':
      return 7;
    case 'BIMENSUELLE':
      return 15;
    case 'MENSUELLE':
      return 30;
  }
}

export function simulateLoanSchedule(
  product: LoanProduct,
  principalFcfa: number
): SimulationResult {
  const totalDays = estimateDurationInDays(product.durationValue, product.durationUnit);
  const stepDays = frequencyStepDays(product.frequency);
  const rawInstallments = Math.max(1, Math.round(totalDays / stepDays));
  const activePeriods = Math.max(1, rawInstallments - product.gracePeriodPeriods);

  const monthsEquivalent = totalDays / 30;
  const totalRateFactor = (product.interestRatePercent / 100) * Math.max(0.25, monthsEquivalent);

  const rows: ScheduleRow[] = [];
  let remaining = Math.round(principalFcfa);
  let totalInterest = 0;

  if (product.interestMethod === 'FIXE') {
    totalInterest = Math.round(principalFcfa * totalRateFactor);
    const interestPerPeriod = Math.round(totalInterest / activePeriods);
    const principalPerPeriod = Math.round(principalFcfa / activePeriods);

    for (let i = 1; i <= rawInstallments; i++) {
      if (i <= product.gracePeriodPeriods) {
        rows.push({
          installmentNumber: i,
          principalFcfa: 0,
          interestFcfa: 0,
          totalFcfa: 0,
          remainingPrincipalFcfa: remaining,
        });
        continue;
      }

      const isLast = i === rawInstallments;
      const p = isLast ? remaining : Math.min(remaining, principalPerPeriod);
      const interest = interestPerPeriod;
      remaining = Math.max(0, remaining - p);

      rows.push({
        installmentNumber: i,
        principalFcfa: p,
        interestFcfa: interest,
        totalFcfa: p + interest,
        remainingPrincipalFcfa: remaining,
      });
    }
  } else {
    // Mode dégressif : intérêt calculé sur le capital restant dû à chaque période
    const periodRate = totalRateFactor / activePeriods;
    const principalPerPeriod = Math.round(principalFcfa / activePeriods);

    for (let i = 1; i <= rawInstallments; i++) {
      if (i <= product.gracePeriodPeriods) {
        rows.push({
          installmentNumber: i,
          principalFcfa: 0,
          interestFcfa: 0,
          totalFcfa: 0,
          remainingPrincipalFcfa: remaining,
        });
        continue;
      }

      const isLast = i === rawInstallments;
      const interest = Math.round(remaining * periodRate);
      const p = isLast ? remaining : Math.min(remaining, principalPerPeriod);
      remaining = Math.max(0, remaining - p);
      totalInterest += interest;

      rows.push({
        installmentNumber: i,
        principalFcfa: p,
        interestFcfa: interest,
        totalFcfa: p + interest,
        remainingPrincipalFcfa: remaining,
      });
    }
  }

  const applicationFeeFcfa = Math.round(
    principalFcfa * (product.applicationFeePercent / 100)
  );
  const totalToRepayFcfa = Math.round(principalFcfa + totalInterest);
  const requiredPriorSavingsFcfa = Math.round(
    principalFcfa * (product.eligibility.minPriorSavingsPercent / 100)
  );

  return {
    installmentsCount: rawInstallments,
    principalFcfa: Math.round(principalFcfa),
    totalInterestFcfa: totalInterest,
    applicationFeeFcfa,
    totalToRepayFcfa,
    installmentAverageFcfa: Math.round(totalToRepayFcfa / activePeriods),
    requiredPriorSavingsFcfa,
    rows,
  };
}
