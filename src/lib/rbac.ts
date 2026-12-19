import type { ActionKey, Employee, ModuleKey, RoleProfile } from '@/types/elavanio';

export interface ModuleMetadata {
  key: ModuleKey;
  label: string;
  section: string;
  description: string;
  supportedActions: ActionKey[];
}

export const ALL_ACTIONS: ActionKey[] = ['view', 'create', 'edit', 'delete', 'approve'];

export const ACTION_LABELS: Record<ActionKey, string> = {
  view: 'Consulter',
  create: 'Ajouter',
  edit: 'Modifier',
  delete: 'Supprimer',
  approve: 'Valider (4 yeux)',
};

export const MODULE_CATALOG: ModuleMetadata[] = [
  {
    key: 'dashboard',
    label: 'Tableau de bord',
    section: 'Principal',
    description: 'Vue globale portefeuille, KPIs, répartition par segment et alertes',
    supportedActions: ['view'],
  },
  {
    key: 'clients',
    label: 'Clients, Groupes & KYC',
    section: 'Gestion des Clients',
    description: 'Fiches clients, groupes solidaires et pièces KYC dynamiques',
    supportedActions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'products',
    label: 'Produits Financiers (Crédits & Taux)',
    section: 'Produits Financiers',
    description: 'Catalogue paramétrable des crédits, taux, fréquences et éligibilité',
    supportedActions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'savings',
    label: 'Comptes, Épargne & Tontine (31 cases)',
    section: 'Comptes & Épargne',
    description: 'Livrets 31 cases, collecte journalière et soldes d’épargne',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    key: 'loans',
    label: 'Octroi de Crédit & Enquêtes terrain',
    section: 'Octroi de Crédit',
    description: 'Simulation, montage des dossiers, avis terrain et déblocage',
    supportedActions: ['view', 'create', 'edit', 'delete', 'approve'],
  },
  {
    key: 'operations',
    label: 'Opérations, Caisse & Mobile Money',
    section: 'Opérations',
    description: 'Guichets, clôture de journée, Moov Money & Mixx by Yas',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    key: 'recovery',
    label: 'Suivi & Recouvrement',
    section: 'Suivi & Recouvrement',
    description: 'Échéances, retards, relances SMS/WhatsApp et contentieux',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    key: 'accounting',
    label: 'Comptabilité & Finance',
    section: 'Comptabilité & Finance',
    description: 'Écritures comptables, états financiers et ratios prudentiels',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    key: 'organization',
    label: 'Organisation, Agences & Zones',
    section: 'Agences & Distribution',
    description: 'Affectation des zones (Bauris, Christauble, etc.) et tournées',
    supportedActions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'hr',
    label: 'Organigramme, Employés & Démissions',
    section: 'Administration',
    description: 'Embauche, suspension, démission et réaffectation de portefeuille',
    supportedActions: ['view', 'create', 'edit', 'approve'],
  },
  {
    key: 'compliance',
    label: 'Conformité & Contrôle',
    section: 'Administration',
    description: 'Vérification KYC, seuils réglementaires et contrôles LBC/FT',
    supportedActions: ['view', 'edit', 'approve'],
  },
  {
    key: 'reports',
    label: 'Rapports & Exports',
    section: 'Paramètres & Système',
    description: 'États de portefeuille, exports financiers et rapports réglementaires',
    supportedActions: ['view'],
  },
  {
    key: 'permissions',
    label: 'Profils & Permissions',
    section: 'Administration',
    description: 'Matrice des rôles, surcharges individuelles et accès total',
    supportedActions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'validation_policies',
    label: 'Décisions, Règles & Zones d’ombre',
    section: 'Paramètres & Système',
    description: 'Seuils d’approbation, validation 4 yeux et cahier de cadrage',
    supportedActions: ['view', 'edit', 'approve'],
  },
  {
    key: 'logs',
    label: 'Journal (Logs d’audit)',
    section: 'Paramètres & Système',
    description: 'Traçabilité inviolable des opérations, transferts et modifications',
    supportedActions: ['view'],
  },
  {
    key: 'settings',
    label: 'Paramétrage & Connecteurs externes',
    section: 'Paramètres & Système',
    description: 'Champs KYC personnalisés, API Moov Money, Mixx by Yas, SMS',
    supportedActions: ['view', 'create', 'edit', 'delete'],
  },
];

export function isFullAccess(employee: Employee | undefined, roles: RoleProfile[]): boolean {
  if (!employee || employee.status !== 'ACTIF') return false;
  if (employee.allAccessOverride) return true;
  const role = roles.find((r) => r.id === employee.roleId);
  return Boolean(role?.allAccess);
}

export function getEffectivePermissions(
  employee: Employee | undefined,
  roles: RoleProfile[]
): Record<ModuleKey, ActionKey[]> {
  const result = {} as Record<ModuleKey, ActionKey[]>;
  for (const mod of MODULE_CATALOG) {
    result[mod.key] = [];
  }

  if (!employee || employee.status !== 'ACTIF') {
    return result;
  }

  const role = roles.find((r) => r.id === employee.roleId);

  if (employee.allAccessOverride || role?.allAccess) {
    for (const mod of MODULE_CATALOG) {
      result[mod.key] = [...mod.supportedActions];
    }
    return result;
  }

  for (const mod of MODULE_CATALOG) {
    const base = role?.permissions[mod.key] ?? [];
    const grants = employee.customGrants[mod.key] ?? [];
    const revokes = new Set(employee.customRevokes[mod.key] ?? []);

    const merged = Array.from(new Set([...base, ...grants])).filter(
      (action) => mod.supportedActions.includes(action) && !revokes.has(action)
    );
    result[mod.key] = merged;
  }

  return result;
}

export function hasPermission(
  employee: Employee | undefined,
  roles: RoleProfile[],
  moduleKey: ModuleKey,
  action: ActionKey = 'view'
): boolean {
  const perms = getEffectivePermissions(employee, roles);
  return perms[moduleKey]?.includes(action) ?? false;
}

export function countCustomOverrides(employee: Employee): number {
  const grantsCount = Object.values(employee.customGrants).reduce(
    (acc, list) => acc + (list?.length ?? 0),
    0
  );
  const revokesCount = Object.values(employee.customRevokes).reduce(
    (acc, list) => acc + (list?.length ?? 0),
    0
  );
  return grantsCount + revokesCount;
}
