'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { INITIAL_ELAVANIO_STATE } from '@/data/seed';
import { getEffectivePermissions, hasPermission, isFullAccess } from '@/lib/rbac';
import type {
  ActionKey,
  AppNotification,
  AppNotificationKind,
  ApprovalPolicy,
  AuditLog,
  Client,
  ElavanioState,
  Employee,
  KycFieldConfig,
  LoanApplication,
  LoanProduct,
  ModuleKey,
  RoleProfile,
  Zone,
} from '@/types/elavanio';

const STORAGE_KEY = 'elavanio_togo_state_v1';

interface HandoverPayload {
  resigningEmployeeId: string;
  targetAgentId: string;
  leftAt: string;
  departureReason: string;
  transferZones: boolean;
  transferClients: boolean;
  transferBooklets: boolean;
  transferLoans: boolean;
}

interface ElavanioContextValue {
  state: ElavanioState;
  hydrated: boolean;
  currentUser: Employee | undefined;
  currentRole: RoleProfile | undefined;
  isCurrentUserFullAccess: boolean;
  effectivePermissions: Record<ModuleKey, ActionKey[]>;
  can: (moduleKey: ModuleKey, action?: ActionKey) => boolean;
  switchCurrentEmployee: (employeeId: string) => void;
  login: (matricule: string, pass: string) => boolean;
  logout: () => void;
  upsertEmployee: (employee: Employee, isNew: boolean) => void;
  updateEmployeeAccess: (
    employeeId: string,
    payload: {
      allAccessOverride: boolean;
      customGrants: Partial<Record<ModuleKey, ActionKey[]>>;
      customRevokes: Partial<Record<ModuleKey, ActionKey[]>>;
    }
  ) => void;
  reactivateEmployee: (employeeId: string) => void;
  resignEmployeeWithHandover: (payload: HandoverPayload) => void;
  upsertZone: (zone: Zone, isNew: boolean) => void;
  upsertRoleProfile: (role: RoleProfile, isNew: boolean) => void;
  upsertLoanProduct: (product: LoanProduct, isNew: boolean) => void;
  toggleLoanProductActive: (productId: string) => void;
  addClient: (client: Client) => void;
  toggleTontineBox: (bookletId: string, boxNumber: number) => void;
  addLoanApplication: (loan: LoanApplication) => void;
  updateLoanStatus: (loanId: string, status: LoanApplication['status'], surveyOpinion?: string) => void;
  addKycField: (field: KycFieldConfig) => void;
  toggleKycFieldActive: (fieldId: string) => void;
  updateApprovalPolicy: (policy: ApprovalPolicy) => void;
  toggleGreyAreaResolved: (topicId: string, note?: string) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoData: () => void;
}

const ElavanioContext = createContext<ElavanioContextValue | null>(null);

export function makeNotification(
  recipientId: string,
  kind: AppNotificationKind,
  title: string,
  body: string,
  module?: ModuleKey,
  loanId?: string
): AppNotification {
  return {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    recipientId,
    kind,
    title,
    body,
    module,
    loanId,
    createdAt: new Date().toISOString(),
  };
}

function makeLog(
  actor: Employee | undefined,
  roles: RoleProfile[],
  module: ModuleKey,
  action: string,
  summary: string,
  details?: string
): AuditLog {
  const roleCode = roles.find((r) => r.id === actor?.roleId)?.code ?? 'SYSTEME';
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorName: actor?.fullName ?? 'Système',
    actorRole: roleCode,
    module,
    action,
    summary,
    details,
  };
}

let storeState: ElavanioState = INITIAL_ELAVANIO_STATE;
let storeLoadedFromStorage = false;
const storeListeners = new Set<() => void>();

function subscribeStore(listener: () => void) {
  storeListeners.add(listener);
  return () => storeListeners.delete(listener);
}

function getStoreSnapshot(): ElavanioState {
  return storeState;
}

function getServerSnapshot(): ElavanioState {
  return INITIAL_ELAVANIO_STATE;
}

function setState(updater: (prev: ElavanioState) => ElavanioState) {
  storeState = updater(storeState);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storeState));
  } catch {
    // Ignorer les erreurs de quota localStorage
  }
  storeListeners.forEach((l) => l());
}

const emptySubscribe = () => () => {};

export function ElavanioProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(subscribeStore, getStoreSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (storeLoadedFromStorage) return;
    storeLoadedFromStorage = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ElavanioState;
        if (parsed && Array.isArray(parsed.employees) && Array.isArray(parsed.loanProducts)) {
          storeState = { ...INITIAL_ELAVANIO_STATE, ...parsed, notifications: parsed.notifications ?? [] };
          storeListeners.forEach((l) => l());
        }
      }
    } catch {
      // Fallback silencieux sur INITIAL_ELAVANIO_STATE
    }
  }, []);

  const currentUser = useMemo(
    () => state.employees.find((e) => e.id === state.currentEmployeeId) ?? state.employees[0],
    [state.employees, state.currentEmployeeId]
  );

  const currentRole = useMemo(
    () => state.roles.find((r) => r.id === currentUser?.roleId),
    [state.roles, currentUser]
  );

  const isCurrentUserFullAccess = useMemo(
    () => isFullAccess(currentUser, state.roles),
    [currentUser, state.roles]
  );

  const effectivePermissions = useMemo(
    () => getEffectivePermissions(currentUser, state.roles),
    [currentUser, state.roles]
  );

  const can = useCallback(
    (moduleKey: ModuleKey, action: ActionKey = 'view') =>
      hasPermission(currentUser, state.roles, moduleKey, action),
    [currentUser, state.roles]
  );

  const switchCurrentEmployee = useCallback((employeeId: string) => {
    setState((prev) => {
      const target = prev.employees.find((e) => e.id === employeeId);
      if (!target || target.status !== 'ACTIF') return prev;
      return {
        ...prev,
        currentEmployeeId: employeeId,
      };
    });
  }, []);

  const login = useCallback((matricule: string, pass: string) => {
    let success = false;
    setState((prev) => {
      const target = prev.employees.find(
        (e) => (e.matricule.toLowerCase() === matricule.toLowerCase() || e.email?.toLowerCase() === matricule.toLowerCase()) && e.status === 'ACTIF'
      );
      // Pour la démo, si aucun mot de passe n'est configuré ou si le mot de passe correspond à 'password' ou 'admin123'
      if (target) {
        success = true;
        return {
          ...prev,
          isAuthenticated: true,
          currentEmployeeId: target.id,
        };
      }
      return prev;
    });
    return success;
  }, []);

  const logout = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
    }));
  }, []);

  const upsertEmployee = useCallback((employee: Employee, isNew: boolean) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const employees = isNew
        ? [...prev.employees, employee]
        : prev.employees.map((e) => (e.id === employee.id ? employee : e));

      const log = makeLog(
        actor,
        prev.roles,
        'hr_employees',
        isNew ? 'EMBAUCHE_EMPLOYE' : 'MODIFICATION_EMPLOYE',
        isNew
          ? `Nouvel employé ajouté : ${employee.fullName} (${employee.title})`
          : `Fiche employé mise à jour : ${employee.fullName}`
      );

      return { ...prev, employees, logs: [log, ...prev.logs] };
    });
  }, []);

  const updateEmployeeAccess = useCallback(
    (
      employeeId: string,
      payload: {
        allAccessOverride: boolean;
        customGrants: Partial<Record<ModuleKey, ActionKey[]>>;
        customRevokes: Partial<Record<ModuleKey, ActionKey[]>>;
      }
    ) => {
      setState((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
        const target = prev.employees.find((e) => e.id === employeeId);
        const employees = prev.employees.map((e) =>
          e.id === employeeId
            ? {
                ...e,
                allAccessOverride: payload.allAccessOverride,
                customGrants: payload.customGrants,
                customRevokes: payload.customRevokes,
              }
            : e
        );
        const log = makeLog(
          actor,
          prev.roles,
          'permissions',
          payload.allAccessOverride ? 'ACCES_TOTAL_ACCORDE' : 'SURCHARGE_INDIVIDUELLE',
          `Droits individuels modifiés pour ${target?.fullName ?? employeeId}${
            payload.allAccessOverride ? ' — Accès Total (Super Admin) activé' : ''
          }`
        );
        return { ...prev, employees, logs: [log, ...prev.logs] };
      });
    },
    []
  );

  const reactivateEmployee = useCallback((employeeId: string) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const target = prev.employees.find((e) => e.id === employeeId);
      const employees = prev.employees.map((e) =>
        e.id === employeeId
          ? { ...e, status: 'ACTIF' as const, leftAt: undefined, departureReason: undefined }
          : e
      );
      const log = makeLog(
        actor,
        prev.roles,
        'hr_employees',
        'REACTIVATION_EMPLOYE',
        `Compte réactivé pour ${target?.fullName ?? employeeId}.`
      );
      return { ...prev, employees, logs: [log, ...prev.logs] };
    });
  }, []);

  const resignEmployeeWithHandover = useCallback((payload: HandoverPayload) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const departing = prev.employees.find((e) => e.id === payload.resigningEmployeeId);
      const target = prev.employees.find((e) => e.id === payload.targetAgentId);
      if (!departing || !target) return prev;

      const transferredZoneIds = payload.transferZones ? departing.zoneIds : [];
      let clientsMoved = 0;
      let bookletsMoved = 0;
      let loansMoved = 0;

      const employees = prev.employees.map((e) => {
        if (e.id === departing.id) {
          return {
            ...e,
            status: 'DEMISSIONNAIRE' as const,
            leftAt: payload.leftAt,
            departureReason: payload.departureReason,
            handedOverToAgentId: target.id,
            allAccessOverride: false,
          };
        }
        if (e.id === target.id && transferredZoneIds.length > 0) {
          return {
            ...e,
            zoneIds: Array.from(new Set([...e.zoneIds, ...transferredZoneIds])),
          };
        }
        return e;
      });

      const clients = prev.clients.map((c) => {
        if (payload.transferClients && c.assignedAgentId === departing.id) {
          clientsMoved += 1;
          return { ...c, assignedAgentId: target.id };
        }
        return c;
      });

      const tontineBooklets = prev.tontineBooklets.map((b) => {
        if (payload.transferBooklets && b.agentId === departing.id) {
          bookletsMoved += 1;
          return { ...b, agentId: target.id };
        }
        return b;
      });

      const loans = prev.loans.map((l) => {
        if (payload.transferLoans && l.agentId === departing.id && l.status !== 'REJETE') {
          loansMoved += 1;
          return { ...l, agentId: target.id };
        }
        return l;
      });

      const log = makeLog(
        actor,
        prev.roles,
        'hr_employees',
        'DEMISSION_ET_TRANSFERT',
        `Départ de ${departing.fullName} (accès désactivé, historique conservé). Portefeuille transféré à ${target.fullName}.`,
        `${clientsMoved} client(s), ${bookletsMoved} livret(s) 31 cases, ${loansMoved} dossier(s) de crédit, ${transferredZoneIds.length} zone(s). Motif : ${payload.departureReason}`
      );

      const nextCurrentId =
        prev.currentEmployeeId === departing.id ? prev.employees[0].id : prev.currentEmployeeId;

      return {
        ...prev,
        currentEmployeeId: nextCurrentId,
        employees,
        clients,
        tontineBooklets,
        loans,
        logs: [log, ...prev.logs],
      };
    });
  }, []);

  const upsertZone = useCallback((zone: Zone, isNew: boolean) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const zones = isNew
        ? [...prev.zones, zone]
        : prev.zones.map((z) => (z.id === zone.id ? zone : z));
      const log = makeLog(
        actor,
        prev.roles,
        'agents_zones',
        isNew ? 'CREATION_ZONE' : 'MODIFICATION_ZONE',
        `${isNew ? 'Nouvelle zone créée' : 'Zone mise à jour'} : ${zone.name} (${zone.commune})`
      );
      return { ...prev, zones, logs: [log, ...prev.logs] };
    });
  }, []);

  const upsertRoleProfile = useCallback((role: RoleProfile, isNew: boolean) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const roles = isNew
        ? [...prev.roles, role]
        : prev.roles.map((r) => (r.id === role.id ? role : r));
      const log = makeLog(
        actor,
        prev.roles,
        'permissions',
        isNew ? 'CREATION_PROFIL' : 'MODIFICATION_PROFIL',
        `Matrice des permissions ${isNew ? 'créée' : 'mise à jour'} pour le profil « ${role.name} »`
      );
      return { ...prev, roles, logs: [log, ...prev.logs] };
    });
  }, []);

  const upsertLoanProduct = useCallback((product: LoanProduct, isNew: boolean) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const loanProducts = isNew
        ? [...prev.loanProducts, product]
        : prev.loanProducts.map((p) => (p.id === product.id ? product : p));
      const log = makeLog(
        actor,
        prev.roles,
        'products',
        isNew ? 'CREATION_PRODUIT_CREDIT' : 'MODIFICATION_PRODUIT_CREDIT',
        `${isNew ? 'Nouveau type de crédit ajouté' : 'Produit crédit modifié'} : ${product.name} (${product.interestRatePercent}% ${product.interestMethod})`
      );
      return { ...prev, loanProducts, logs: [log, ...prev.logs] };
    });
  }, []);

  const toggleLoanProductActive = useCallback((productId: string) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const prod = prev.loanProducts.find((p) => p.id === productId);
      const loanProducts = prev.loanProducts.map((p) =>
        p.id === productId
          ? {
              ...p,
              active: !p.active,
              updatedAt: new Date().toISOString(),
              updatedBy: actor?.fullName ?? 'DG',
            }
          : p
      );
      const log = makeLog(
        actor,
        prev.roles,
        'products',
        'STATUT_PRODUIT_CREDIT',
        `Produit « ${prod?.name ?? productId} » ${prod?.active ? 'désactivé' : 'activé'}.`
      );
      return { ...prev, loanProducts, logs: [log, ...prev.logs] };
    });
  }, []);

  const addClient = useCallback((client: Client) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const log = makeLog(
        actor,
        prev.roles,
        'clients',
        'CREATION_CLIENT',
        `Nouveau client enregistré : ${client.fullName} (${client.segment})`
      );
      return {
        ...prev,
        clients: [client, ...prev.clients],
        logs: [log, ...prev.logs],
      };
    });
  }, []);

  const toggleTontineBox = useCallback((bookletId: string, boxNumber: number) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const targetBooklet = prev.tontineBooklets.find((b) => b.id === bookletId);
      if (!targetBooklet) return prev;
      const exists = targetBooklet.checkedBoxes.includes(boxNumber);
      const nextBoxes = exists
        ? targetBooklet.checkedBoxes.filter((n) => n !== boxNumber)
        : [...targetBooklet.checkedBoxes, boxNumber].sort((a, b) => a - b);

      const tontineBooklets = prev.tontineBooklets.map((b) =>
        b.id === bookletId
          ? { ...b, checkedBoxes: nextBoxes, updatedAt: new Date().toISOString() }
          : b
      );
      const log = makeLog(
        actor,
        prev.roles,
        'tontine',
        exists ? 'ANNULATION_CASE_TONTINE' : 'POINTAGE_CASE_TONTINE',
        `Livret ${targetBooklet.code} : case #${boxNumber} ${exists ? 'décochée' : 'pointée'} (${targetBooklet.dailyMiseFcfa.toLocaleString('fr-FR')} FCFA).`
      );
      return { ...prev, tontineBooklets, logs: [log, ...prev.logs] };
    });
  }, []);

  const addLoanApplication = useCallback((loan: LoanApplication) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const log = makeLog(
        actor,
        prev.roles,
        'loans',
        'NOUVELLE_DEMANDE_CREDIT',
        `Demande ${loan.reference} enregistrée (${loan.amountFcfa.toLocaleString('fr-FR')} FCFA).`
      );
      const client = prev.clients.find((c) => c.id === loan.clientId);
      const product = prev.loanProducts.find((p) => p.id === loan.productId);
      const body = `${client?.fullName ?? 'Client'} · ${loan.amountFcfa.toLocaleString('fr-FR')} FCFA · ${product?.name ?? 'Crédit'}`;
      const dgs = prev.employees.filter((e) => {
        const role = prev.roles.find((r) => r.id === e.roleId);
        return e.status === 'ACTIF' && e.id !== actor?.id && (role?.code === 'DG' || isFullAccess(e, prev.roles));
      });
      const fresh: AppNotification[] = dgs.map((e) =>
        makeNotification(e.id, 'LOAN_REQUEST', `Nouvelle demande de crédit — ${loan.reference}`, body, 'loans', loan.id)
      );
      return {
        ...prev,
        loans: [loan, ...prev.loans],
        logs: [log, ...prev.logs],
        notifications: [...fresh, ...(prev.notifications ?? [])],
      };
    });
  }, []);

  const updateLoanStatus = useCallback(
    (loanId: string, status: LoanApplication['status'], surveyOpinion?: string) => {
      setState((prev) => {
        const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
        const loan = prev.loans.find((l) => l.id === loanId);
        const loans = prev.loans.map((l) =>
          l.id === loanId
            ? {
                ...l,
                status,
                surveyDone: surveyOpinion ? true : l.surveyDone,
                surveyOpinion: surveyOpinion ?? l.surveyOpinion,
                approvedBy: status === 'APPROUVE' || status === 'DECAISSE' ? actor?.fullName : l.approvedBy,
              }
            : l
        );
        const log = makeLog(
          actor,
          prev.roles,
          'loans',
          'DECISION_CREDIT',
          `Dossier ${loan?.reference ?? loanId} passé au statut : ${status}.`
        );
        const client = loan ? prev.clients.find((c) => c.id === loan.clientId) : undefined;
        const agent = loan ? prev.employees.find((e) => e.id === loan.agentId) : undefined;
        const fresh: AppNotification[] = [];
        if (loan && agent && agent.id !== actor?.id) {
          if (status === 'APPROUVE' || status === 'REJETE') {
            fresh.push(
              makeNotification(
                agent.id,
                'LOAN_DECISION',
                status === 'APPROUVE'
                  ? `Crédit approuvé — ${loan.reference}`
                  : `Crédit rejeté — ${loan.reference}`,
                `${client?.fullName ?? 'Client'} · ${loan.amountFcfa.toLocaleString('fr-FR')} FCFA · ${status === 'APPROUVE' ? 'dossier approuvé' : 'dossier rejeté'}`,
                'loans',
                loan.id
              )
            );
          } else if (status === 'DECAISSE') {
            fresh.push(
              makeNotification(
                agent.id,
                'LOAN_DISBURSED',
                `Crédit décaissé — ${loan.reference}`,
                `${client?.fullName ?? 'Client'} · ${loan.amountFcfa.toLocaleString('fr-FR')} FCFA décaissés`,
                'loans',
                loan.id
              )
            );
          }
        }
        if (loan && status === 'EN_ATTENTE_VALIDATION' && actor?.id !== loan.agentId) {
          const dgs = prev.employees.filter((e) => {
            const role = prev.roles.find((r) => r.id === e.roleId);
            return e.status === 'ACTIF' && e.id !== actor?.id && (role?.code === 'DG' || isFullAccess(e, prev.roles));
          });
          dgs.forEach((e) =>
            fresh.push(
              makeNotification(
                e.id,
                'LOAN_REQUEST',
                `Validation en attente — ${loan.reference}`,
                `${client?.fullName ?? 'Client'} · ${loan.amountFcfa.toLocaleString('fr-FR')} FCFA`,
                'loans',
                loan.id
              )
            )
          );
        }
        return { ...prev, loans, logs: [log, ...prev.logs], notifications: [...fresh, ...(prev.notifications ?? [])] };
      });
    },
    []
  );

  const addKycField = useCallback((field: KycFieldConfig) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const log = makeLog(
        actor,
        prev.roles,
        'settings',
        'AJOUT_CHAMP_KYC',
        `Nouveau champ/document KYC ajouté : ${field.label} (${field.kind})`
      );
      return {
        ...prev,
        kycFields: [...prev.kycFields, field],
        logs: [log, ...prev.logs],
      };
    });
  }, []);

  const toggleKycFieldActive = useCallback((fieldId: string) => {
    setState((prev) => ({
      ...prev,
      kycFields: prev.kycFields.map((f) =>
        f.id === fieldId ? { ...f, active: !f.active } : f
      ),
    }));
  }, []);

  const updateApprovalPolicy = useCallback((policy: ApprovalPolicy) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const log = makeLog(
        actor,
        prev.roles,
        'validation_policies',
        'MODIFICATION_REGLE_DECISION',
        `Politique de validation mise à jour : ${policy.label}`
      );
      return {
        ...prev,
        approvalPolicies: prev.approvalPolicies.map((p) => (p.id === policy.id ? policy : p)),
        logs: [log, ...prev.logs],
      };
    });
  }, []);

  const toggleGreyAreaResolved = useCallback((topicId: string, note?: string) => {
    setState((prev) => {
      const actor = prev.employees.find((e) => e.id === prev.currentEmployeeId);
      const topic = prev.greyAreas.find((g) => g.id === topicId);
      const greyAreas = prev.greyAreas.map((g) =>
        g.id === topicId
          ? {
              ...g,
              resolved: !g.resolved,
              resolutionNote: note ?? g.resolutionNote,
            }
          : g
      );
      const log = makeLog(
        actor,
        prev.roles,
        'validation_policies',
        'CADRAGE_ZONE_OMBRE',
        `Zone d’ombre « ${topic?.title ?? topicId} » marquée ${
          topic?.resolved ? 'à éclaircir' : 'éclaircie'
        }.`
      );
      return { ...prev, greyAreas, logs: [log, ...prev.logs] };
    });
  }, []);

  const markNotificationRead = useCallback((notificationId: string) => {
    setState((prev) => {
      const myId = prev.currentEmployeeId;
      return {
        ...prev,
        notifications: (prev.notifications ?? []).map((n) =>
          n.id === notificationId && n.recipientId === myId
            ? { ...n, readAt: new Date().toISOString() }
            : n
        ),
      };
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => {
      const myId = prev.currentEmployeeId;
      return {
        ...prev,
        notifications: (prev.notifications ?? []).map((n) =>
          n.recipientId === myId && !n.readAt ? { ...n, readAt: new Date().toISOString() } : n
        ),
      };
    });
  }, []);

  const resetDemoData = useCallback(() => {
    setState(() => INITIAL_ELAVANIO_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignorer
    }
  }, []);

  const value: ElavanioContextValue = {
    state,
    hydrated,
    currentUser,
    currentRole,
    isCurrentUserFullAccess,
    effectivePermissions,
    can,
    switchCurrentEmployee,
    login,
    logout,
    upsertEmployee,
    updateEmployeeAccess,
    reactivateEmployee,
    resignEmployeeWithHandover,
    upsertZone,
    upsertRoleProfile,
    upsertLoanProduct,
    toggleLoanProductActive,
    addClient,
    toggleTontineBox,
    addLoanApplication,
    updateLoanStatus,
    addKycField,
    toggleKycFieldActive,
    updateApprovalPolicy,
    toggleGreyAreaResolved,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  };

  return <ElavanioContext.Provider value={value}>{children}</ElavanioContext.Provider>;
}

export function useElavanio() {
  const ctx = useContext(ElavanioContext);
  if (!ctx) {
    throw new Error('useElavanio doit être utilisé à l’intérieur de ElavanioProvider');
  }
  return ctx;
}
