export type ModuleKey =
  | 'dashboard'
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
  | 'reports'
  | 'validation_policies'
  | 'logs'
  | 'settings';

export type ActionKey = 'view' | 'create' | 'edit' | 'delete' | 'approve';

export type EmployeeStatus = 'ACTIF' | 'SUSPENDU' | 'DEMISSIONNAIRE';

export interface RoleProfile {
  id: string;
  code: string;
  name: string;
  description: string;
  isSystem?: boolean;
  allAccess: boolean;
  permissions: Partial<Record<ModuleKey, ActionKey[]>>;
  updatedAt: string;
}

export interface Employee {
  id: string;
  matricule: string;
  fullName: string;
  phone: string;
  email?: string;
  title: string;
  roleId: string;
  zoneIds: string[];
  status: EmployeeStatus;
  hiredAt: string;
  leftAt?: string;
  departureReason?: string;
  handedOverToAgentId?: string;
  /** Mot de passe pour la connexion (simulé) */
  password?: string;
  /** Permet à la DG d'accorder un accès complet à toute l'application à cet employé */
  allAccessOverride: boolean;
  /** Permissions supplémentaires accordées individuellement au-delà du profil */
  customGrants: Partial<Record<ModuleKey, ActionKey[]>>;
  /** Permissions retirées individuellement par rapport au profil */
  customRevokes: Partial<Record<ModuleKey, ActionKey[]>>;
  notes?: string;
}

export interface Zone {
  id: string;
  code: string;
  name: string;
  commune: string;
  active: boolean;
  description?: string;
}

export type InterestMethod = 'FIXE' | 'DEGRESSIF';
export type RepaymentFrequency = 'JOURNALIERE' | 'HEBDOMADAIRE' | 'BIMENSUELLE' | 'MENSUELLE';
export type DurationUnit = 'JOURS' | 'SEMAINES' | 'MOIS';
export type LoanCategory =
  | 'TONTINE'
  | 'COMMERCE'
  | 'ARTISAN'
  | 'GROUPE_SOLIDAIRE'
  | 'SCOLAIRE_URGENCE'
  | 'SPECIAL'
  | 'AUTRE';

export interface LoanProductEligibility {
  minPriorSavingsPercent: number;
  minTontineDays: number;
  guarantorRequired: boolean;
  fieldSurveyRequired: boolean;
  groupLoanOnly: boolean;
}

export interface LoanProduct {
  id: string;
  code: string;
  name: string;
  category: LoanCategory;
  description: string;
  active: boolean;
  /** Indique que les règles exactes sont encore en cours de cadrage avec la DG */
  isProvisional: boolean;
  minAmountFcfa: number;
  maxAmountFcfa: number;
  interestRatePercent: number;
  interestMethod: InterestMethod;
  frequency: RepaymentFrequency;
  durationValue: number;
  durationUnit: DurationUnit;
  gracePeriodPeriods: number;
  applicationFeePercent: number;
  penaltyPerLateDayPercent: number;
  eligibility: LoanProductEligibility;
  updatedAt: string;
  updatedBy: string;
}

export type ClientType = 'PERSONNE_PHYSIQUE' | 'PERSONNE_MORALE';
export type ClientSegment =
  | 'Urbain - Informel'
  | 'Groupe Solidaire'
  | 'Artisan'
  | 'Agriculteur/Rural'
  | 'Urbain - Salarié'
  | 'Professionnel/MSME';

export interface Client {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  clientType: ClientType;
  segment: ClientSegment;
  zoneId: string;
  assignedAgentId: string;
  kycStatus: 'COMPLET' | 'EN_ATTENTE' | 'INCOMPLET';
  savingsBalanceFcfa: number;
  customKycValues: Record<string, string>;
  createdAt: string;
}

export interface TontineBooklet {
  id: string;
  code: string;
  clientId: string;
  agentId: string;
  zoneId: string;
  dailyMiseFcfa: number;
  monthLabel: string;
  checkedBoxes: number[];
  status: 'EN_COURS' | 'CLOTURE' | 'RETIRE';
  updatedAt: string;
}

export type LoanStatus =
  | 'BROUILLON'
  | 'ENQUETE_TERRAIN'
  | 'EN_ATTENTE_VALIDATION'
  | 'APPROUVE'
  | 'DECAISSE'
  | 'REJETE';

export interface LoanApplication {
  id: string;
  reference: string;
  clientId: string;
  productId: string;
  agentId: string;
  zoneId: string;
  amountFcfa: number;
  status: LoanStatus;
  surveyDone: boolean;
  surveyOpinion?: string;
  requestedAt: string;
  approvedBy?: string;
}

export interface KycFieldConfig {
  id: string;
  label: string;
  kind: 'TEXTE' | 'DOCUMENT' | 'GARANTIE' | 'ENQUETE';
  required: boolean;
  active: boolean;
}

export interface ApprovalPolicy {
  id: string;
  label: string;
  maxAmountFcfa: number | null;
  approverRoleCode: string;
  requireFourEyes: boolean;
  description: string;
}

export interface GreyAreaTopic {
  id: string;
  domain: 'CRÉDIT' | 'DÉCISIONS' | 'TONTINE' | 'MOBILE_MONEY' | 'EMPLOYÉS';
  title: string;
  question: string;
  currentAssumption: string;
  resolved: boolean;
  resolutionNote?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  module: ModuleKey;
  action: string;
  summary: string;
  details?: string;
}

export type AppNotificationKind = 'LOAN_REQUEST' | 'LOAN_DECISION' | 'LOAN_DISBURSED' | 'TONTINE' | 'SYSTEM';

export interface AppNotification {
  id: string;
  recipientId: string;
  kind: AppNotificationKind;
  title: string;
  body: string;
  module?: ModuleKey;
  loanId?: string;
  createdAt: string;
  readAt?: string;
}

export interface ConnectorConfig {
  id: string;
  name: string;
  provider: 'MOOV_MONEY' | 'MIXX_BY_YAS' | 'SMS_GATEWAY' | 'WHATSAPP_API';
  status: 'PRET_A_BRANCHER' | 'CONFIGURE' | 'ACTIF';
  description: string;
}

export interface ElavanioState {
  isAuthenticated: boolean;
  currentEmployeeId: string;
  roles: RoleProfile[];
  employees: Employee[];
  zones: Zone[];
  loanProducts: LoanProduct[];
  clients: Client[];
  tontineBooklets: TontineBooklet[];
  loans: LoanApplication[];
  kycFields: KycFieldConfig[];
  approvalPolicies: ApprovalPolicy[];
  greyAreas: GreyAreaTopic[];
  connectors: ConnectorConfig[];
  logs: AuditLog[];
  notifications: AppNotification[];
}
