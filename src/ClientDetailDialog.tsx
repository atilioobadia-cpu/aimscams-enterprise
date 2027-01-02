import {
  ArrowLeftRight,
  Ban,
  Briefcase,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Inbox,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import './client-preview-dialog.css';
import { apiGet, apiGetCached, apiSend, isApiError } from './api/client';
import { useRouter } from './routing/router';
import { DatePicker } from './ui/DatePicker';
import { SearchableSelect } from './ui/SearchableSelect';
import { RowActionsMenu } from './ui/RowActionsMenu';
import { PageTabs } from './ui/PageTabs';
import { useAuth } from './session/AuthProvider';
import ClientProfileDepthSection from './accounts/ClientProfileDepthSection';
import { RecordDetailFields } from './ui/RecordDetailFields';
import { closeDialogWithMotion } from './ui/dialogMotion';
import { downloadCsv } from './ui/download';
import { formatEnum } from './ui/enumLabels';
import { formatDate as formatSharedDate, formatDateTime as formatSharedDateTime } from './ui/format';
import { notify } from './ui/notify';

type ClientDetail = {
  id: string;
  fullName: string;
  clientType: string;
  status: string;
  referenceNo: string;
  phone: string | null;
  email: string | null;
  nationalId: string | null;
  kycStatus: string;
  memberNo: string | null;
  groupId: string | null;
  membershipPolicyId: string | null;
  joinedAt: string;
  phoneVerified: boolean;
  emailVerified: boolean;
  clientManagerUserId: string | null;
  branchId: string | null;
  profileJson: string | null;
};

type Props = {
  clientId: string;
  onClose: () => void;
  onUpdated?: () => void;
  onEdit?: (clientId: string) => void;
};

type ClientTransaction = {
  id: string;
  number: string;
  type: string;
  status: string;
  amountMinorUnits: number;
  currency: string;
  reference: string;
  narration: string;
  valueDate: string;
};

type AuditEventView = {
  id?: string;
  action?: string;
  outcome?: string;
  entityId?: string;
  targetUserId?: string;
  correlationId?: string;
  error?: string;
  occurredAt?: string;
};

type StaffUserView = {
  id: string;
  email: string;
  fullName: string | null;
  countryCode: string | null;
  phoneNumber: string | null;
  isActive: boolean;
  roleNames: string[];
};

type SavingsAccountView = {
  id: string;
  accountNumber: string;
  accountName: string | null;
  clientId: string;
  productId: string;
  type: string;
  status: string;
  balanceMinorUnits: number;
};

type SavingsProductView = { id: string; name: string; type: string };

type LoanAccountSummary = {
  id: string;
  accountNumber: string;
  clientId: string;
  groupId?: string | null;
  productName: string;
  status: string;
  tenure: number;
  tenureUnit: string;
  loanAmount: number;
  balance: number;
  interestRate?: number;
  interestRatePeriod?: string | null;
  disbursedPrincipalMinorUnits?: number;
  repaidPrincipalMinorUnits?: number;
  accruedInterestMinorUnits?: number;
  managementFeeChargedMinorUnits?: number;
};

type LoanApplicationSummary = {
  id: string;
  applicationNumber?: string;
  clientId: string;
  productName: string;
  status: string;
  stage?: string;
  principalAmount: number;
  tenure: number;
  tenurePeriod: string;
};

type PolicyLookupOption = { id: string; name: string; memberType?: string };
type LookupOption = { id: string; name: string };
type ClientManagerOption = { id: string; name: string; email?: string | null };

type Lookups = {
  branches: LookupOption[];
  membershipPolicies: PolicyLookupOption[];
  groups: LookupOption[];
  clientManagers: ClientManagerOption[];
};

type Entry = Record<string, string>;

type ProfileLists = {
  residences: Entry[];
  kycDocuments: Entry[];
  incomes: Entry[];
  assets: Entry[];
  bankAccounts: Entry[];
  charges: Entry[];
};

type ProfileData = {
  gender: string;
  dateOfBirth: string;
  nationality: string;
  maritalStatus: string;
  phoneCountryCode: string;
  phone: string;
  email: string;
  physicalLocation: string;
  mno: string;
  nationalIdNumber: string;
  taxNumber: string;
  houseNumber: string;
  addressLine1: string;
  addressLine2: string;
  addressLine3: string;
  areaWard: string;
  districtCity: string;
  regionState: string;
  country: string;
  pincodeZip: string;
  companyName: string;
  companyAddress: string;
  contractType: string;
  monthlyIncome: string;
  businessAddress: string;
  brelaNumber: string;
  businessLicenseNumber: string;
  tinNumber: string;
  businessTurnover: string;
  fatherName: string;
  spouseName: string;
  personWithDisability: string;
  numberOfDependents: string;
  standingInstructions: string;
  quickLoanCreditLimit: string;
  restrictedFromQuickLoan: string;
  groupName: string;
  groupType: string;
  frequency: string;
  weekday: string;
  meetingDate: string;
} & ProfileLists;

type DetailField = {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'number' | 'select' | 'file';
  options?: string[];
  required?: boolean;
  group?: 'employment' | 'business';
};

type ProfileCollectionKey = keyof ProfileLists;
type ProfileFormKind = 'residence' | 'kyc' | 'income' | 'asset' | 'bank' | 'charge' | 'nextOfKin';
type FormKind = ProfileFormKind | 'saving' | 'share' | 'mno' | 'groupMember';

type TabKey =
  | 'details'
  | 'members'
  | 'users'
  | 'accounts'
  | 'charges'
  | 'residence'
  | 'kyc'
  | 'income'
  | 'assets'
  | 'bank'
  | 'verification'
  | 'history'
  | 'statement';

type ProfileFormConfig = {
  title: string;
  collection: ProfileCollectionKey;
  fields: DetailField[];
};

const kycDocumentTypes = ['National ID', 'Nida Id', 'Voter ID', 'Military ID', 'Identity', 'Passport', 'Affidavit'];
const mnoProviders = ['Vodacom (M-Pesa)', 'Airtel (Airtel Money)', 'Tigo (Tigo Pesa)', 'Halotel (Halopesa)', 'TTCL (T-Pesa)', 'Other'];
const countryCodeOptions = ['+255', '+254', '+256', '+250', '+257', '+27', '+44', '+1'];

export const bankNames = [
  'ABSA BANK (ABSA)',
  'ACCESS BANK (ACCESS)',
  'AFRICAN BANKING COOPERATION (ABC)',
  'AKIBA BANK LTD (AKIBA)',
  'AMANA BANK (AMANA)',
  'AZANIA BANKCORP LIMITED (AZANIA)',
  'BANK OF AFRICA (BOA)',
  'BANK OF BARODA (BOB)',
  'BANK OF BARODA (TANZANIA) LIMITED (BOB)',
  'BANK OF INDIA (BOI)',
  'BANK OF TANZANIA (BOT)',
  'BARCLAYS BANK TANZANIA (BARCLAYS)',
  'BRAC BANK UGANDA (BRAC)',
  'CAIRO INTERNATIONAL BANK (CIB)',
  'CANARA BANK (CANARA)',
  'CENTENARY RURAL DEVELOPMENT (CENTENARY)',
  'CHINA DASHENG BANK LIMITED (CDB)',
  'CITIBANK (CITI)',
  'COMMERCIAL BANK OF AFRICA (CBA)',
  'COMMERCIAL BANK OF CHINA (CBC)',
  'COOPERATIVE BANK OF KENYA (COOP)',
  'CRDB BANK LIMITED (CRDB)',
  'DAR ES SALAAM COMMUNITY BANK (DCB)',
  'DFCU BANK (DFCU)',
  'DIAMOND TRUST BANK (DTB)',
  'ECO BANK TANZANIA LTD (ECOBANK)',
  'EQUITY BANK (EQUITY)',
  'EQUITY BANK TANZANIA (EQUITY)',
  'EXIM BANK (EXIM)',
  'FAMILY BANK (FAMILY)',
  'FINANCE TRUST BANK (FTB)',
  'FIRST NATIONAL BANK TANZANIA (FNB)',
  'GLOBAL TRUST BANK (GTB)',
  'GT BANK (T) LTD (GTBANK)',
  'GUARDIAN BANK LIMITED (GUARDIAN)',
  'HABIB AFRICAN LTD (HABIB)',
  'HOUSING FINANCE (HF)',
  'I & M BANK (I&M)',
  'INTERNATIONAL COMMERCIAL BANK (TANZANIA) LTD (ICB)',
  'KENYA COMMERCIAL BANK (KCB)',
  'KILIMANJARO COOPERATIVE BANK (KILIMANJARO)',
  'KINGDOM BANK (KINGDOM)',
  'MAENDELEO BANK PLC (MAENDELEO)',
  'MKOMBOZI BANK (MKOMBOZI)',
  'MWALIMU COMMERCIAL BANK (MCB)',
  'MWANGA COMMUNITY BANK (MWANGA)',
  'NATIONAL BANK OF KENYA (NBK)',
  'NATIONAL MICROFINANCE BANK (NMB)',
  'NBC BANK LIMITED (NBC)',
  'NCBA BANK KENYA PLC (NCBA)',
  'NCBA BANK UGANDA LIMITED (NCBA)',
  'NIC BANK (NIC)',
  'OPPORTUNITY BANK (OPPORTUNITY)',
  'PEOPLE BANK OF ZANZIBAR (PBZ)',
  'POST BANK KENYA (POSTBANK)',
  'POST BANK UGANDA LTD (POSTBANK)',
  'PRIDE MICROFINANCE LTD (PRIDE)',
  'SELCOM MICROFINANCE BANK TANZANIA LIMITED (SELCOM)',
  'STANBIC BANK (STANBIC)',
  'STANDARD CHARTERED (STANCHART)',
  'TANZANIA INVESTMENTS BANK (TIB)',
  'TOP FINANCE BANK (TFB)',
  'TPB BANK PLC (TPB)',
  'TROPICAL AFRICA BANK (TAB)',
  'UBL BANK (TANZANIA) LTD (UBL)',
  'UCHUMI BANK LTD (UCHUMI)',
  'UGAFODE MICRO FINANCE (UGAFODE)',
  'UNITED BANK FOR AFRICA (UBA)',
];

const chargeTypes = ['LOAN PENALTY', 'LOAN RESTRUCTURING FEE', 'INSURANCE', 'LOAN MANAGEMENT FEE', 'SERVICE FEE', 'OTHER'];
const chargeStatuses = ['Active', 'Paid', 'Waived'];
const assetTypes = ['Current', 'Physical', 'Intangible', 'Operating'];
const contractTypes = ['Permanent', 'Part-Time', 'Freelance', 'Internship'];
const relationshipOptions = ['Father', 'Mother', 'Wife', 'Husband', 'Sister', 'Brother', 'Son', 'Daughter', 'Others'];

const profileForms: Record<ProfileFormKind, ProfileFormConfig> = {
  residence: {
    title: 'Add Residence',
    collection: 'residences',
    fields: [
      { key: 'houseNumber', label: 'House Number' },
      { key: 'addressLine1', label: 'Address Line 1' },
      { key: 'addressLine2', label: 'Address Line 2' },
      { key: 'addressLine3', label: 'Address Line 3' },
      { key: 'areaWard', label: 'Area / Ward' },
      { key: 'districtCity', label: 'District / City' },
      { key: 'regionState', label: 'Region / State', required: true },
      { key: 'country', label: 'Country', required: true },
      { key: 'pincodeZip', label: 'Pincode / Zip' },
    ],
  },
  kyc: {
    title: 'Add KYC Document',
    collection: 'kycDocuments',
    fields: [
      { key: 'documentType', label: 'Document Type', type: 'select', options: kycDocumentTypes, required: true },
      { key: 'documentName', label: 'Attach Document', type: 'file', required: true },
      { key: 'uploadedDate', label: 'Uploaded Date', type: 'date' },
      { key: 'comments', label: 'Comments' },
    ],
  },
  income: {
    title: 'Add Income',
    collection: 'incomes',
    fields: [
      { key: 'companyName', label: 'Company Name', group: 'employment' },
      { key: 'companyAddress', label: 'Company Address', group: 'employment' },
      { key: 'monthlyIncome', label: 'Monthly Income', type: 'number', group: 'employment' },
      { key: 'contractType', label: 'Contract Type', type: 'select', options: contractTypes, group: 'employment' },
      { key: 'businessAddress', label: 'Business Address', group: 'business' },
      { key: 'brelaNumber', label: 'Business Registration Number (Brela)', group: 'business' },
      { key: 'businessLicenseNumber', label: 'Business License Number', group: 'business' },
      { key: 'tinNumber', label: 'TIN Number', group: 'business' },
      { key: 'businessTurnover', label: 'Business Turn Over (weekly, yearly)', group: 'business' },
    ],
  },
  asset: {
    title: 'Add Asset',
    collection: 'assets',
    fields: [
      { key: 'type', label: 'Type', type: 'select', options: assetTypes, required: true },
      { key: 'value', label: 'Value', type: 'number', required: true },
      { key: 'location', label: 'Location' },
      { key: 'comments', label: 'Comments / Notes' },
    ],
  },
  bank: {
    title: 'Add Bank',
    collection: 'bankAccounts',
    fields: [
      { key: 'bankName', label: 'Bank Name', type: 'select', options: bankNames, required: true },
      { key: 'accountNumber', label: 'Account Number', required: true },
      { key: 'bicSwiftCode', label: 'BIC/Swift Code' },
      { key: 'branchAddress', label: 'Branch Address' },
    ],
  },
  charge: {
    title: 'Add Charge',
    collection: 'charges',
    fields: [
      { key: 'chargesType', label: 'Charges Type', type: 'select', options: chargeTypes, required: true },
      { key: 'amount', label: 'Amount (TZS)', type: 'number', required: true },
      { key: 'creationDate', label: 'Creation Date', type: 'date' },
      { key: 'dueDate', label: 'Due Date', type: 'date' },
      { key: 'outstandingAmount', label: 'Outstanding Amount (TZS)', type: 'number' },
      { key: 'status', label: 'Status', type: 'select', options: chargeStatuses },
    ],
  },
  nextOfKin: {
    title: 'Edit Next of Kin',
    collection: 'residences',
    fields: [
      { key: 'fullName', label: 'Full Name', required: true },
      { key: 'relationship', label: 'Relationship', type: 'select', options: relationshipOptions, required: true },
      { key: 'gender', label: 'Gender' },
      { key: 'dateOfBirth', label: 'Date of Birth', type: 'date' },
      { key: 'phone', label: 'Phone Number' },
      { key: 'email', label: 'Email' },
    ],
  },
};

const emptyLookups: Lookups = { branches: [], membershipPolicies: [], groups: [], clientManagers: [] };

const scalarKeys = [
  'gender', 'dateOfBirth', 'nationality', 'maritalStatus', 'phoneCountryCode', 'phone', 'email',
  'physicalLocation', 'mno', 'nationalIdNumber', 'taxNumber', 'houseNumber', 'addressLine1',
  'addressLine2', 'addressLine3', 'areaWard', 'districtCity', 'regionState', 'country', 'pincodeZip',
  'companyName', 'companyAddress', 'contractType', 'monthlyIncome', 'businessAddress', 'brelaNumber',
  'businessLicenseNumber', 'tinNumber', 'businessTurnover', 'fatherName', 'spouseName',
  'personWithDisability', 'numberOfDependents', 'standingInstructions', 'quickLoanCreditLimit',
  'restrictedFromQuickLoan', 'groupName', 'groupType', 'frequency', 'weekday', 'meetingDate',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function toEntry(value: unknown): Entry {
  const source = isRecord(value) ? value : {};
  const entry: Entry = {};
  for (const [key, item] of Object.entries(source)) {
    if (typeof item === 'string' || typeof item === 'number') entry[key] = String(item);
  }
  return entry;
}

function toEntries(value: unknown): Entry[] {
  return Array.isArray(value) ? value.filter(isRecord).map(toEntry) : [];
}

function parseProfile(value: string | null): unknown {
  if (!value) return {};
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function normalizeProfile(raw: unknown): ProfileData {
  const source = isRecord(raw) ? raw : {};
  const scalars = {} as Record<(typeof scalarKeys)[number], string>;
  for (const key of scalarKeys) scalars[key] = text(source[key]);
  return {
    ...scalars,
    residences: toEntries(source.residences),
    kycDocuments: toEntries(source.kycDocuments),
    incomes: toEntries(source.incomes),
    assets: toEntries(source.assets),
    bankAccounts: toEntries(source.bankAccounts),
    charges: toEntries(source.charges),
  };
}

function nextOfKinProfile(raw: unknown): Entry {
  const source = isRecord(raw) ? raw : {};
  return toEntry(source.nextOfKin);
}

function formatDate(value: string | null | undefined): string {
  if (!value) return 'N/A';
  const date = new Date(value);
  return formatSharedDate(date);
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'N/A';
  const date = new Date(value);
  return formatSharedDateTime(date);
}

function ageFromDate(value: string): string {
  if (!value) return 'N/A';
  const birth = new Date(value);
  if (Number.isNaN(birth.getTime())) return 'N/A';
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDelta = now.getMonth() - birth.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? String(age) : 'N/A';
}

function outstandingDays(dueDate: string | undefined, status: string | undefined): string {
  if (!dueDate) return 'N/A';
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return 'N/A';
  const normalized = (status ?? '').toLowerCase();
  if (normalized === 'paid' || normalized === 'waived') return '0';
  const days = Math.floor((Date.now() - due.getTime()) / 86_400_000);
  return String(Math.max(0, days));
}

function formatMoney(minorUnits: number): string {
  return `TZS ${(minorUnits / 100).toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatMajorMoney(amount: number | null | undefined): string {
  return `TZS ${Number(amount ?? 0).toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function display(value: string | null | undefined): string {
  return value?.trim() ? value : 'N/A';
}

function normalizePhone(countryCode: string, entered: string): string | null {
  const calling = countryCode.replace(/\D/g, '');
  let national = entered.replace(/\D/g, '');
  if (!calling || !national) return null;
  if (national.startsWith(calling)) national = national.slice(calling.length);
  national = national.replace(/^0+/, '');
  return national ? `+${calling}${national}` : null;
}

function CopyButton({ value, label }: { value: string | null | undefined; label: string }) {
  const [copied, setCopied] = useState(false);
  if (!value?.trim()) return null;
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value ?? '');
      setCopied(true);
      notify.success({ title: 'Copied', message: `${label} copied to clipboard.` });
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      notify.error({ title: 'Copy failed', message: `Could not copy ${label.toLowerCase()}.` });
    }
  }
  return (
    <button type="button" className="client-copy-btn" aria-label={`Copy ${label}`} title={`Copy ${label}`} onClick={() => { void handleCopy(); }}>
      {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
    </button>
  );
}

function EmptyTableState({ message = 'No data available' }: { message?: string }) {
  return (
    <div className="client-empty-state" role="status">
      <Inbox size={28} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export default function ClientDetailDialog({ clientId, onClose, onUpdated, onEdit }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { navigate } = useRouter();
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [groupMembers, setGroupMembers] = useState<ClientDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('details');
  const [lookups, setLookups] = useState<Lookups>(emptyLookups);
  const [savingsAccounts, setSavingsAccounts] = useState<SavingsAccountView[]>([]);
  const [savingsProducts, setSavingsProducts] = useState<SavingsProductView[]>([]);
  const [loanAccounts, setLoanAccounts] = useState<LoanAccountSummary[]>([]);
  const [loanApplications, setLoanApplications] = useState<LoanApplicationSummary[]>([]);
  const [showAllAccounts, setShowAllAccounts] = useState(false);
  const [expandedBalances, setExpandedBalances] = useState<Set<string>>(new Set());
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set(['applications', 'loans', 'savings', 'shares']));
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsError, setAccountsError] = useState('');
  const [staffUsers, setStaffUsers] = useState<StaffUserView[]>([]);
  const [staffUsersError, setStaffUsersError] = useState('');
  const [history, setHistory] = useState<ClientTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [statementRows, setStatementRows] = useState<ClientTransaction[]>([]);
  const [statementStartDate, setStatementStartDate] = useState('');
  const [statementEndDate, setStatementEndDate] = useState('');
  const [statementLoading, setStatementLoading] = useState(false);
  const [statementLoaded, setStatementLoaded] = useState(false);
  const [statementError, setStatementError] = useState<string | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEventView[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [branchName, setBranchName] = useState<string | null>(null);
  const [managerName, setManagerName] = useState<string | null>(null);
  const [activeForm, setActiveForm] = useState<FormKind | null>(null);
  const [formDraft, setFormDraft] = useState<Entry>({});
  const [incomeEmployment, setIncomeEmployment] = useState(true);
  const [incomeBusiness, setIncomeBusiness] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [statusChanging, setStatusChanging] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');
  const detailTabsRef = useRef<HTMLDivElement | null>(null);
  const loadedTabsRef = useRef<Set<TabKey>>(new Set());
  const loadedClientIdRef = useRef<string>('');
  if (loadedClientIdRef.current !== clientId) {
    loadedClientIdRef.current = clientId;
    loadedTabsRef.current = new Set();
  }
  const [tabScrollState, setTabScrollState] = useState({ back: false, forward: false });
  const { can } = useAuth();
  const canEditClient = can('clients.edit');

  const profile = normalizeProfile(parseProfile(client?.profileJson ?? null));
  const nextOfKin = nextOfKinProfile(parseProfile(client?.profileJson ?? null));
  const isGroup = client?.clientType === 'GROUP';

  const tabOptions: Array<{ value: TabKey; label: string }> = [
    { value: 'details', label: 'Details' },
    ...(isGroup ? [{ value: 'members' as TabKey, label: 'Members' }] : []),
    { value: 'users', label: 'Users' },
    { value: 'accounts', label: 'Accounts' },
    { value: 'charges', label: 'Charges' },
    { value: 'residence', label: 'Residence' },
    { value: 'kyc', label: 'KYC' },
    { value: 'income', label: 'Income' },
    { value: 'assets', label: 'Assets' },
    { value: 'bank', label: 'Bank / MNO' },
    { value: 'verification', label: 'Verification History' },
    { value: 'history', label: 'History' },
    { value: 'statement', label: 'Statement' },
  ];

  function scrollDetailTabs(direction: -1 | 1) {
    detailTabsRef.current?.querySelector<HTMLDivElement>('.client-detail-tabs')?.scrollBy({ left: direction * 260, behavior: 'smooth' });
  }

  function toggleAccountGroup(key: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleLoanBalance(loanId: string) {
    setExpandedBalances((prev) => {
      const next = new Set(prev);
      if (next.has(loanId)) next.delete(loanId);
      else next.add(loanId);
      return next;
    });
  }

  const refreshGroupMembers = useCallback(async (signal?: AbortSignal) => {
    try {
      const members = await apiGet<ClientDetail[]>(`/api/clients?groupId=${encodeURIComponent(clientId)}`, signal);
      if (signal?.aborted || !Array.isArray(members)) return;
      setGroupMembers(members);
    } catch {
      // Ignore secondary refresh errors.
    }
  }, [clientId]);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    const wrapper = detailTabsRef.current;
    const element = wrapper?.querySelector<HTMLDivElement>('.client-detail-tabs');
    if (!element) return;
    const syncScroll = () => {
      setTabScrollState({
        back: element.scrollLeft > 2,
        forward: element.scrollLeft + element.clientWidth < element.scrollWidth - 2,
      });
    };
    void client;
    syncScroll();
    const resizeObserver = new ResizeObserver(syncScroll);
    resizeObserver.observe(element);
    element.addEventListener('scroll', syncScroll, { passive: true });
    return () => {
      resizeObserver.disconnect();
      element.removeEventListener('scroll', syncScroll);
    };
  }, [client]);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const data = await apiGet<ClientDetail>(`/api/clients/${clientId}`, controller.signal);
        if (controller.signal.aborted) return;
        setClient(data);
        setLoading(false);
        if (data.clientType === 'GROUP') {
          void refreshGroupMembers(controller.signal);
        }
        apiGetCached<Partial<Lookups>>('/api/clients/registration-options', 60_000, controller.signal)
          .then((options) => {
            if (controller.signal.aborted) return;
            const branches = Array.isArray(options.branches) ? options.branches : [];
            const membershipPolicies = Array.isArray(options.membershipPolicies) ? options.membershipPolicies : [];
            const groups = Array.isArray(options.groups) ? options.groups : [];
            const clientManagers = Array.isArray(options.clientManagers) ? options.clientManagers : [];
            setLookups({ branches, membershipPolicies, groups, clientManagers });
            if (data.branchId) {
              const matchedBranch = branches.find((b) => b.id === data.branchId);
              if (matchedBranch?.name) {
                setBranchName(matchedBranch.name);
              } else {
                apiGet<{ name?: string; branchName?: string }>(`/api/settings/branches/${data.branchId}`, controller.signal)
                  .then((branch) => { if (!controller.signal.aborted) setBranchName(branch.name ?? branch.branchName ?? null); })
                  .catch(() => {});
              }
            }
            if (data.clientManagerUserId) {
              const matchedManager = clientManagers.find((m) => m.id === data.clientManagerUserId);
              if (matchedManager?.name) {
                setManagerName(matchedManager.name);
              } else {
                apiGet<{ fullName?: string; name?: string }>(`/api/settings/users/${data.clientManagerUserId}`, controller.signal)
                  .then((user) => { if (!controller.signal.aborted) setManagerName(user.fullName ?? user.name ?? null); })
                  .catch(() => {});
              }
            }
          })
          .catch(() => {
            if (data.branchId) {
              apiGet<{ name?: string; branchName?: string }>(`/api/settings/branches/${data.branchId}`, controller.signal)
                .then((branch) => { if (!controller.signal.aborted) setBranchName(branch.name ?? branch.branchName ?? null); })
                .catch(() => {});
            }
            if (data.clientManagerUserId) {
              apiGet<{ fullName?: string; name?: string }>(`/api/settings/users/${data.clientManagerUserId}`, controller.signal)
                .then((user) => { if (!controller.signal.aborted) setManagerName(user.fullName ?? user.name ?? null); })
                .catch(() => {});
            }
          });
      } catch (cause) {
        if (controller.signal.aborted) return;
        setError(isApiError(cause) ? cause.message : 'Could not load client details.');
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [clientId, refreshGroupMembers]);

  useEffect(() => {
    if (!client || activeTab !== 'accounts' || loadedTabsRef.current.has('accounts')) return;
    const controller = new AbortController();
    setAccountsLoading(true);
    setAccountsError('');
    Promise.all([
      apiGet<SavingsAccountView[]>(`/api/access/savings-accounts?clientId=${encodeURIComponent(clientId)}`, controller.signal),
      apiGetCached<SavingsProductView[]>('/api/settings/savings-products', 60_000, controller.signal),
      apiGet<LoanAccountSummary[]>(`/api/access/loan-accounts?clientId=${encodeURIComponent(clientId)}`, controller.signal).catch(() => [] as LoanAccountSummary[]),
      apiGet<LoanApplicationSummary[]>(`/api/access/loan-applications?clientId=${encodeURIComponent(clientId)}`, controller.signal).catch(() => [] as LoanApplicationSummary[]),
    ])
      .then(([accounts, products, loans, applications]) => {
        if (controller.signal.aborted) return;
        loadedTabsRef.current.add('accounts');
        setSavingsAccounts(Array.isArray(accounts) ? accounts : []);
        setSavingsProducts(Array.isArray(products) ? products : []);
        setLoanAccounts(Array.isArray(loans) ? loans : []);
        setLoanApplications(Array.isArray(applications) ? applications : []);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setAccountsError(isApiError(cause) ? cause.message : 'Could not load accounts for this client.');
      })
      .finally(() => { if (!controller.signal.aborted) setAccountsLoading(false); });
    return () => controller.abort();
  }, [activeTab, client, clientId]);

  useEffect(() => {
    if (!client || (activeTab !== 'users' && activeTab !== 'verification') || loadedTabsRef.current.has('users')) return;
    const controller = new AbortController();
    apiGetCached<StaffUserView[]>('/api/settings/users', 60_000, controller.signal)
      .then((users) => {
        if (controller.signal.aborted) return;
        loadedTabsRef.current.add('users');
        setStaffUsers(Array.isArray(users) ? users : []);
        setStaffUsersError('');
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setStaffUsersError(isApiError(cause) ? cause.message : 'Could not load staff users.');
      });
    return () => controller.abort();
  }, [activeTab, client]);

  useEffect(() => {
    if (!client || activeTab !== 'verification' || loadedTabsRef.current.has('verification')) return;
    const controller = new AbortController();
    setAuditLoading(true);
    apiGet<AuditEventView[]>(`/api/clients/${clientId}/audit-events`, controller.signal)
      .then((events) => {
        if (controller.signal.aborted) return;
        loadedTabsRef.current.add('verification');
        setAuditEvents(Array.isArray(events) ? events : []);
      })
      .catch(() => { if (!controller.signal.aborted) setAuditEvents([]); })
      .finally(() => { if (!controller.signal.aborted) setAuditLoading(false); });
    return () => controller.abort();
  }, [activeTab, client, clientId]);

  useEffect(() => {
    if (!client || activeTab !== 'history' || loadedTabsRef.current.has('history')) return;
    const controller = new AbortController();
    setHistoryLoading(true);
    apiGet<ClientTransaction[]>(`/api/transactions?clientId=${clientId}`, controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        loadedTabsRef.current.add('history');
        setHistory(Array.isArray(rows) ? rows : []);
      })
      .catch(() => { if (!controller.signal.aborted) setHistory([]); })
      .finally(() => { if (!controller.signal.aborted) setHistoryLoading(false); });
    return () => controller.abort();
  }, [activeTab, client, clientId]);

  function closePreview() {
    closeDialogWithMotion(dialogRef.current, onClose);
  }

  function navigateFromDialog(path: string) {
    closeDialogWithMotion(dialogRef.current, () => {
      onClose();
      navigate(path);
    });
  }

  function lookupName(options: LookupOption[], id: string | null): string {
    if (!id) return 'N/A';
    return options.find((option) => option.id === id)?.name ?? id;
  }

  function userName(userId: string | undefined): string {
    if (!userId) return 'N/A';
    const user = staffUsers.find((item) => item.id === userId);
    return user ? (user.fullName ?? user.email) : userId;
  }

  function managerOfClient(): ClientManagerOption | undefined {
    if (!client?.clientManagerUserId) return undefined;
    return lookups.clientManagers.find((manager) => manager.id === client.clientManagerUserId);
  }

  function openForm(kind: FormKind, entry?: Entry) {
    setActionMessage('');
    setFormError('');
    setActiveForm(kind);
    if (kind === 'saving' || kind === 'share') {
      setFormDraft({ productId: '', accountName: '', status: 'Active' });
      setEditingEntryId(null);
      return;
    }
    if (kind === 'mno') {
      setFormDraft({ mno: profile.mno || '' });
      setEditingEntryId(null);
      return;
    }
    if (kind === 'groupMember') {
      setFormDraft({ fullName: '', email: '', countryCode: '+255', phone: '', physicalLocation: '' });
      setEditingEntryId(null);
      return;
    }
    if (kind === 'income') {
      setIncomeEmployment(true);
      setIncomeBusiness(Boolean(entry?.businessAddress || entry?.brelaNumber || entry?.tinNumber));
    }
    if (entry) {
      setFormDraft({ ...entry });
      setEditingEntryId(entry.id ?? null);
      return;
    }
    setFormDraft(kind === 'nextOfKin' ? { ...nextOfKin } : {});
    setEditingEntryId(null);
  }

  function closeForm() {
    setActiveForm(null);
    setFormDraft({});
    setFormError('');
    setFormSaving(false);
    setEditingEntryId(null);
  }

  function updateDraft(key: string, value: string) {
    setFormDraft((current) => ({ ...current, [key]: value }));
  }

  async function persistProfile(next: Record<string, unknown>) {
    const base = parseProfile(client?.profileJson ?? null);
    const merged = { ...(isRecord(base) ? base : {}), ...next };
    const saved = await apiSend<ClientDetail>('PUT', `/api/clients/${clientId}/profile`, JSON.stringify(merged));
    setClient(saved);
    onUpdated?.();
  }

  async function toggleClientStatus() {
    if (!client || statusChanging) return;
    const isActive = client.status.toUpperCase() === 'ACTIVE';
    const confirmed = await notify.confirm({
      title: isActive ? 'Deactivate client?' : 'Reactivate client?',
      message: isActive
        ? `${client.fullName} will be suspended until reactivated.`
        : `${client.fullName} will be restored to active status.`,
      destructive: isActive,
    });
    if (!confirmed) return;
    setStatusChanging(true);
    setActionMessage('');
    try {
      const endpoint = isActive ? `/api/clients/${clientId}/suspend` : `/api/clients/${clientId}/reactivate`;
      const updated = await apiSend<ClientDetail>('POST', endpoint);
      setClient(updated);
      onUpdated?.();
      notify.success({
        title: isActive ? 'Client deactivated' : 'Client reactivated',
        message: `${client.fullName} status updated to ${formatEnum(updated.status)}.`,
      });
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Could not update client status.';
      notify.error({ title: 'Status update failed', message });
    } finally {
      setStatusChanging(false);
    }
  }

  async function createAccount(kind: 'saving' | 'share') {
    if (!formDraft.productId) {
      setFormError('Select a product before saving.');
      return;
    }
    setFormSaving(true);
    setFormError('');
    try {
      await apiSend<SavingsAccountView>('POST', '/api/access/savings-accounts', {
        clientId,
        productId: formDraft.productId,
        accountName: formDraft.accountName?.trim() || null,
        type: kind === 'share' ? 'Shares' : 'Savings',
        status: 'Active',
      });
      const accounts = await apiGet<SavingsAccountView[]>(`/api/access/savings-accounts?clientId=${clientId}`);
      setSavingsAccounts(Array.isArray(accounts) ? accounts : []);
      const message = kind === 'share' ? 'Share account created.' : 'Savings account created.';
      setActionMessage(message);
      notify.success({ title: kind === 'share' ? 'Share account created' : 'Savings account created', message });
      closeForm();
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Could not create the account.';
      setFormError(message);
      notify.error({ title: 'Account could not be created', message });
    } finally {
      setFormSaving(false);
    }
  }

  async function saveMno() {
    if (!formDraft.mno?.trim()) {
      setFormError('Select an MNO provider.');
      return;
    }
    setFormSaving(true);
    setFormError('');
    try {
      await persistProfile({ mno: formDraft.mno.trim() });
      notify.success({ title: 'MNO updated', message: `Saved ${formDraft.mno.trim()} as the mobile network provider.` });
      closeForm();
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Could not update MNO.';
      setFormError(message);
      notify.error({ title: 'MNO update failed', message });
    } finally {
      setFormSaving(false);
    }
  }

  async function createGroupMember() {
    if (!client) return;
    if (!formDraft.fullName?.trim()) {
      setFormError('Full name is required.');
      return;
    }
    const individualPolicy = lookups.membershipPolicies.find((policy) => policy.memberType === 'Individual')?.id ?? client.membershipPolicyId;
    if (!individualPolicy || !client.branchId) {
      setFormError('Group branch and an approved individual membership policy are required before adding members.');
      return;
    }
    setFormSaving(true);
    setFormError('');
    const normalizedPhone = formDraft.phone?.trim() ? normalizePhone(formDraft.countryCode || '+255', formDraft.phone) : null;
    try {
      await apiSend<ClientDetail>('POST', '/api/clients', {
        clientType: 'INDIVIDUAL',
        branchId: client.branchId,
        membershipPolicyId: individualPolicy,
        groupId: client.id,
        fullName: formDraft.fullName.trim(),
        phone: normalizedPhone,
        email: formDraft.email?.trim() || null,
        profileJson: JSON.stringify({
          phone: normalizedPhone ?? '',
          phoneCountryCode: formDraft.countryCode || '+255',
          physicalLocation: formDraft.physicalLocation?.trim() || '',
          groupName: client.fullName,
        }),
      });
      await refreshGroupMembers();
      onUpdated?.();
      notify.success({ title: 'Group member added', message: `${formDraft.fullName.trim()} joined ${client.fullName}.` });
      closeForm();
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Could not add group member.';
      setFormError(message);
      notify.error({ title: 'Could not add member', message });
    } finally {
      setFormSaving(false);
    }
  }

  async function saveProfileForm(kind: ProfileFormKind, config: ProfileFormConfig) {
    if (kind === 'income') {
      if (!incomeEmployment && !incomeBusiness) {
        setFormError('Select Employment, Business, or both.');
        return;
      }
      const hasEmploymentValue = Boolean(formDraft.companyName?.trim() || formDraft.monthlyIncome?.trim());
      const hasBusinessValue = Boolean(formDraft.businessAddress?.trim() || formDraft.brelaNumber?.trim() || formDraft.tinNumber?.trim() || formDraft.businessTurnover?.trim());
      if (!hasEmploymentValue && !hasBusinessValue) {
        setFormError('Enter at least one employment or business income detail.');
        return;
      }
    } else {
      const missing = config.fields.find((field) => field.required && !formDraft[field.key]?.trim());
      if (missing) {
        setFormError(`${missing.label} is required.`);
        return;
      }
    }
    setFormSaving(true);
    setFormError('');
    try {
      const payload: Record<string, unknown> = kind === 'nextOfKin'
        ? { ...profile, nextOfKin: { ...nextOfKin, ...formDraft } }
        : editingEntryId
          ? { ...profile, [config.collection]: profile[config.collection].map((entry) => entry.id === editingEntryId ? { ...entry, ...formDraft, id: editingEntryId } : entry) }
          : { ...profile, [config.collection]: [...profile[config.collection], { id: crypto.randomUUID(), ...formDraft }] };
      await persistProfile(payload);
      setActionMessage('Saved.');
      notify.success({ title: 'Client details saved', message: 'The client profile was updated.' });
      closeForm();
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Could not save this record.';
      setFormError(message);
      notify.error({ title: 'Client details could not be saved', message });
    } finally {
      setFormSaving(false);
    }
  }

  async function submitForm() {
    if (!activeForm || formSaving) return;
    if (activeForm === 'saving' || activeForm === 'share') {
      await createAccount(activeForm);
      return;
    }
    if (activeForm === 'mno') {
      await saveMno();
      return;
    }
    if (activeForm === 'groupMember') {
      await createGroupMember();
      return;
    }
    await saveProfileForm(activeForm, profileForms[activeForm]);
  }

  async function approveKyc() {
    setFormError('');
    setActionMessage('');
    try {
      const saved = await apiSend<ClientDetail>('POST', `/api/clients/${clientId}/kyc/approve`);
      setClient(saved);
      onUpdated?.();
      setActionMessage('KYC approved.');
      notify.success({ title: 'KYC approved', message: 'The client verification status was updated.' });
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Could not approve KYC.';
      setActionMessage(message);
      notify.error({ title: 'KYC approval failed', message });
    }
  }

  async function submitStatement() {
    if (statementStartDate && statementEndDate && statementStartDate > statementEndDate) {
      setStatementRows([]);
      setStatementLoaded(false);
      setStatementError('Start date must be on or before end date.');
      return;
    }

    setStatementLoading(true);
    setStatementLoaded(false);
    setStatementError(null);
    setStatementRows([]);
    const query = new URLSearchParams({ clientId, status: 'POSTED' });
    if (statementStartDate) query.set('fromDate', statementStartDate);
    if (statementEndDate) query.set('toDate', statementEndDate);
    try {
      const pageSize = 500;
      const allRows: ClientTransaction[] = [];
      let skip = 0;
      while (true) {
        query.set('skip', String(skip));
        query.set('take', String(pageSize));
        const page = await apiGet<ClientTransaction[]>(`/api/transactions?${query.toString()}`);
        if (!Array.isArray(page)) throw new Error('The statement response was not a transaction list.');
        allRows.push(...page);
        setStatementRows([...allRows]);
        if (page.length < pageSize) break;
        skip += page.length;
      }
      setStatementRows(allRows);
      setStatementLoaded(true);
    } catch (requestError) {
      setStatementError(requestError instanceof Error ? requestError.message : 'Could not load this statement.');
    } finally {
      setStatementLoading(false);
    }
  }

  function statementAmount(row: ClientTransaction) {
    return `${row.currency} ${(row.amountMinorUnits / 100).toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function downloadStatement() {
    const columns = ['Date', 'Transaction Number', 'Type', 'Status', 'Reference', 'Description', 'Amount'];
    const rows = statementRows.map((row) => [row.valueDate, row.number, row.type, row.status, row.reference, row.narration, statementAmount(row)]);
    downloadCsv(`client-${client?.memberNo ?? clientId}-statement.csv`, columns, rows);
  }

  function isShareAccount(account: SavingsAccountView): boolean {
    const productType = savingsProducts.find((product) => product.id === account.productId)?.type ?? '';
    return account.type.toLowerCase().includes('share') || productType.toLowerCase().includes('share');
  }

  function productsFor(kind: 'saving' | 'share'): SavingsProductView[] {
    const shareProducts = savingsProducts.filter((product) => product.type.toLowerCase().includes('share'));
    if (kind === 'share') return shareProducts.length > 0 ? shareProducts : savingsProducts;
    const savingsOnly = savingsProducts.filter((product) => !product.type.toLowerCase().includes('share'));
    return savingsOnly.length > 0 ? savingsOnly : savingsProducts;
  }

  function renderForm() {
    if (!activeForm) return null;
    if (activeForm === 'mno') {
      return (
        <form className="client-detail-form" onSubmit={(event) => { event.preventDefault(); void submitForm(); }}>
          <h4>Add / update MNO provider</h4>
          <div className="client-detail-form-fields">
            <label className="client-detail-form-field" htmlFor="client-detail-mno-select">
              <span>MNO Provider *</span>
              <SearchableSelect
                id="client-detail-mno-select"
                aria-label="MNO Provider"
                value={formDraft.mno ?? ''}
                placeholder="Select MNO provider"
                options={mnoProviders.map((provider) => ({ value: provider, label: provider }))}
                onChange={(value) => updateDraft('mno', value)}
              />
            </label>
          </div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="client-detail-form-actions">
            <button type="button" className="button-secondary" onClick={closeForm} disabled={formSaving}>Cancel</button>
            <button type="submit" className="button-primary" disabled={formSaving || !formDraft.mno?.trim()}>{formSaving ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      );
    }

    if (activeForm === 'groupMember') {
      return (
        <form className="client-detail-form" onSubmit={(event) => { event.preventDefault(); void submitForm(); }}>
          <h4>Add Group Member</h4>
          <div className="client-detail-form-fields">
            <label className="client-detail-form-field">
              <span>Full Name *</span>
              <input aria-label="Member full name" value={formDraft.fullName ?? ''} onChange={(event) => updateDraft('fullName', event.target.value)} required />
            </label>
            <label className="client-detail-form-field">
              <span>Email ID</span>
              <input aria-label="Member email" type="email" value={formDraft.email ?? ''} onChange={(event) => updateDraft('email', event.target.value)} />
            </label>
            <label className="client-detail-form-field" htmlFor="group-member-country-code">
              <span>Country code</span>
              <SearchableSelect
                id="group-member-country-code"
                aria-label="Country code"
                value={formDraft.countryCode ?? '+255'}
                options={countryCodeOptions.map((code) => ({ value: code, label: code }))}
                onChange={(value) => updateDraft('countryCode', value)}
              />
            </label>
            <label className="client-detail-form-field">
              <span>Phone Number</span>
              <input aria-label="Member phone number" type="tel" value={formDraft.phone ?? ''} onChange={(event) => updateDraft('phone', event.target.value)} />
            </label>
            <label className="client-detail-form-field">
              <span>Address / Location</span>
              <input aria-label="Member address" value={formDraft.physicalLocation ?? ''} onChange={(event) => updateDraft('physicalLocation', event.target.value)} />
            </label>
          </div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="client-detail-form-actions">
            <button type="button" className="button-secondary" onClick={closeForm} disabled={formSaving}>Cancel</button>
            <button type="submit" className="button-primary" disabled={formSaving || !formDraft.fullName?.trim()}>{formSaving ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      );
    }

    if (activeForm === 'saving' || activeForm === 'share') {
      const products = productsFor(activeForm);
      return (
        <form className="client-detail-form" onSubmit={(event) => { event.preventDefault(); void submitForm(); }}>
          <h4>{activeForm === 'share' ? 'Add share' : 'Add saving'}</h4>
          <div className="client-detail-form-fields">
            <label className="client-detail-form-field">
              <span>Client / Member</span>
              <input value={client?.fullName ?? ''} readOnly />
            </label>
            <label className="client-detail-form-field" htmlFor="client-detail-product">
              <span>Product <span aria-hidden="true">*</span></span>
              <SearchableSelect id="client-detail-product" aria-label="Product" value={formDraft.productId ?? ''} placeholder={products.length === 0 ? 'No products available' : 'Select a product'}
                options={products.map((product) => ({ value: product.id, label: `${product.name} · ${product.type}` }))} onChange={(productId) => updateDraft('productId', productId)} disabled={products.length === 0} />
            </label>
            <label className="client-detail-form-field">
              <span>Account Name</span>
              <input aria-label="Account Name" value={formDraft.accountName ?? ''} onChange={(event) => updateDraft('accountName', event.target.value)} />
            </label>
          </div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="client-detail-form-actions">
            <button type="button" className="button-secondary" onClick={closeForm} disabled={formSaving}>Cancel</button>
            <button type="submit" className="button-primary" disabled={formSaving || products.length === 0}>{formSaving ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      );
    }

    const config = profileForms[activeForm];
    const visibleFields = activeForm === 'income'
      ? config.fields.filter((field) => (field.group === 'employment' && incomeEmployment) || (field.group === 'business' && incomeBusiness))
      : config.fields;
    const missingRequired = activeForm === 'income'
      ? (!incomeEmployment && !incomeBusiness)
      : visibleFields.some((field) => field.required && !(formDraft[field.key] ?? '').trim());

    return (
      <form className="client-detail-form" onSubmit={(event) => { event.preventDefault(); void submitForm(); }}>
        <h4>{editingEntryId ? config.title.replace(/^Add /, 'Edit ') : config.title}</h4>
        {activeForm === 'income' && (
          <div className="client-income-toggles">
            <label><input type="checkbox" checked={incomeEmployment} onChange={(event) => setIncomeEmployment(event.target.checked)} /> Employment</label>
            <label><input type="checkbox" checked={incomeBusiness} onChange={(event) => setIncomeBusiness(event.target.checked)} /> Business</label>
          </div>
        )}
        <div className="client-detail-form-fields">
          {visibleFields.map((field) => {
            const value = formDraft[field.key] ?? '';
            if (field.type === 'date') {
              const inputId = `client-detail-${activeForm}-${field.key}`;
              return (
                <label className="client-detail-form-field" key={field.key} htmlFor={inputId}>
                  <span>{field.label}{field.required ? ' *' : ''}</span>
                  <DatePicker id={inputId} ariaLabel={field.label} value={value} onChange={(next) => updateDraft(field.key, next)} />
                </label>
              );
            }
            if (field.type === 'select') {
              return (
                <label className="client-detail-form-field" key={field.key} htmlFor={`client-detail-${activeForm}-${field.key}`}>
                  <span>{field.label}{field.required ? ' *' : ''}</span>
                  <SearchableSelect id={`client-detail-${activeForm}-${field.key}`} aria-label={field.label} value={value} placeholder={`Select ${field.label.toLowerCase()}`}
                    options={(field.options ?? []).map((option) => ({ value: option, label: option }))} onChange={(next) => updateDraft(field.key, next)} disabled={(field.options ?? []).length === 0} />
                </label>
              );
            }
            if (field.type === 'file') {
              return (
                <label className="client-detail-form-field" key={field.key}>
                  <span>{field.label}{field.required ? ' *' : ''}</span>
                  <input
                    aria-label={field.label}
                    type="file"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) {
                        setFormError('File must be 5MB or smaller.');
                        event.target.value = '';
                        return;
                      }
                      setFormError('');
                      updateDraft(field.key, file.name);
                    }}
                    required={field.required && !value}
                  />
                </label>
              );
            }
            return (
              <label className="client-detail-form-field" key={field.key}>
                <span>{field.label}{field.required ? ' *' : ''}</span>
                <input
                  aria-label={field.label}
                  type={field.type === 'number' ? 'number' : 'text'}
                  inputMode={field.type === 'number' ? 'decimal' : undefined}
                  value={value}
                  onChange={(event) => updateDraft(field.key, event.target.value)}
                  required={field.required}
                />
              </label>
            );
          })}
        </div>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="client-detail-form-actions">
          <button type="button" className="button-secondary" onClick={closeForm} disabled={formSaving}>Cancel</button>
          <button type="submit" className="button-primary" disabled={formSaving || missingRequired}>{formSaving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    );
  }

  const savingsRows = savingsAccounts.filter((account) => !isShareAccount(account));
  const shareRows = savingsAccounts.filter(isShareAccount);
  const manager = managerOfClient();
  const clientLogin = client?.clientManagerUserId
    ? staffUsers.find((user) => user.id === client.clientManagerUserId)
    : undefined;
  const visibleApplications = showAllAccounts
    ? loanApplications
    : loanApplications.filter((app) => !['APPROVED', 'REJECTED', 'WITHDRAWN'].includes(app.status.toUpperCase()));
  const baseResidence: Entry | null = profile.addressLine1 || profile.houseNumber || profile.regionState || profile.country
    ? {
        id: 'profile-residence',
        houseNumber: profile.houseNumber,
        addressLine1: profile.addressLine1,
        addressLine2: profile.addressLine2,
        addressLine3: profile.addressLine3,
        areaWard: profile.areaWard,
        districtCity: profile.districtCity,
        regionState: profile.regionState,
        country: profile.country,
        pincodeZip: profile.pincodeZip,
      }
    : null;
  const baseIncome: Entry | null = profile.companyName || profile.monthlyIncome
    ? {
        id: 'profile-income',
        companyName: profile.companyName,
        companyAddress: profile.companyAddress,
        monthlyIncome: profile.monthlyIncome,
        contractType: profile.contractType,
        businessAddress: profile.businessAddress,
        brelaNumber: profile.brelaNumber,
        businessLicenseNumber: profile.businessLicenseNumber,
        tinNumber: profile.tinNumber,
        businessTurnover: profile.businessTurnover,
      }
    : null;
  const residenceRows = baseResidence ? [baseResidence, ...profile.residences] : profile.residences;
  const incomeRows = baseIncome ? [baseIncome, ...profile.incomes] : profile.incomes;
  const isClientActive = (client?.status ?? '').toUpperCase() === 'ACTIVE';
  const resolvedBranch = display(branchName ?? (client?.branchId ? lookupName(lookups.branches, client.branchId) : null));
  const resolvedManager = display(managerName ?? manager?.name ?? client?.clientManagerUserId);
  const meetingScheduleLabel = profile.frequency || profile.weekday
    ? `${profile.frequency || 'N/A'} / ${profile.weekday || 'N/A'}`
    : 'N/A';

  return (
    <dialog ref={dialogRef} className="client-preview-dialog client-detail-dialog" aria-labelledby="client-detail-title"
      onCancel={(event) => { event.preventDefault(); closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="client-detail-title">{client?.fullName ?? 'Client details'}</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        {loading && <p role="status">Loading client details…</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && client && (
          <>
            <section className="client-profile-hero client-profile-hero-v2" aria-label={`${isGroup ? 'Group' : 'Client'} overview`}>
              <div className="client-profile-identity">
                <div className="client-profile-avatar" aria-hidden="true">
                  {client.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'C'}
                </div>
                <div className="client-profile-name-row">
                  <h3>{client.fullName}</h3>
                  <p>{display(client.memberNo)}</p>
                </div>
              </div>
              <div className="client-profile-fact">
                <span>Status</span>
                <strong><span className={`status-pill is-${client.status.toLowerCase()}`}>{formatEnum(client.status)}</span></strong>
              </div>
              {isGroup ? (
                <>
                  <div className="client-profile-fact"><span>Total Members</span><strong>{groupMembers.length}</strong></div>
                  <div className="client-profile-fact"><span>Meeting Schedule</span><strong>{meetingScheduleLabel}</strong></div>
                </>
              ) : (
                <>
                  <div className="client-profile-fact"><span>KYC Status</span><strong>{client.kycStatus === 'VERIFIED' ? 'Approved' : formatEnum(client.kycStatus)}</strong></div>
                  <div className="client-profile-fact"><span>Phone Number</span><strong>{display(client.phone)}</strong></div>
                </>
              )}
              <div className="client-profile-fact"><span>Branch</span><strong>{resolvedBranch}</strong></div>
              <div className="client-profile-fact"><span>Manager</span><strong>{resolvedManager}</strong></div>
            </section>
            <div className="client-detail-tabs-rail" ref={detailTabsRef}>
              <button type="button" className="client-detail-tabs-scroll" aria-label="Scroll tabs left" disabled={!tabScrollState.back} onClick={() => scrollDetailTabs(-1)}><ChevronLeft size={18} /></button>
              <PageTabs
                className="client-detail-tabs"
                idPrefix="client-detail"
                ariaLabel="Client detail sections"
                options={tabOptions}
                value={activeTab}
                onChange={(next) => { setActiveTab(next as TabKey); closeForm(); setActionMessage(''); }}
              />
              <button type="button" className="client-detail-tabs-scroll" aria-label="Scroll tabs right" disabled={!tabScrollState.forward} onClick={() => scrollDetailTabs(1)}><ChevronRight size={18} /></button>
            </div>
            {actionMessage && <p className="client-detail-action-message" role="status">{actionMessage}</p>}
            <div className="client-detail-content" id="client-detail-panel" role="tabpanel" aria-labelledby={`client-detail-tab-${activeTab}`}>
              {activeTab === 'details' && (
                <div className="client-detail-summary client-detail-summary-fields">
                  <div className="client-detail-action-bar" role="toolbar" aria-label="Client quick actions">
                    <button type="button" className="client-outline-btn" onClick={() => navigateFromDialog('/transaction/teller-transaction')}>
                      <ArrowLeftRight size={14} aria-hidden="true" /> Transaction
                    </button>
                    <button type="button" className="client-outline-btn" onClick={() => openForm('mno')}>
                      <Smartphone size={14} aria-hidden="true" /> Add MNO
                    </button>
                    <button type="button" className="client-outline-btn" onClick={() => navigateFromDialog('/core/wba-business-account')}>
                      <Briefcase size={14} aria-hidden="true" /> Business Account
                    </button>
                    {canEditClient && (
                      <button
                        type="button"
                        className={`client-outline-btn${isClientActive ? ' is-danger' : ''}`}
                        disabled={statusChanging}
                        onClick={() => { void toggleClientStatus(); }}
                      >
                        {isClientActive ? <Ban size={14} aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />}
                        {isClientActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    )}
                  </div>
                  {activeForm === 'mno' && renderForm()}
                  <div className="client-profile-overview-grid">
                    <aside className="client-profile-identity-card">
                      <div className="client-profile-large-avatar" aria-hidden="true">
                        {client.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'C'}
                      </div>
                      <strong>{client.fullName}</strong>
                      <span>{isGroup ? 'Group' : 'Member'}</span>
                      <p>{isGroup ? 'Group account' : `Member ID ${display(client.memberNo)}`}</p>
                    </aside>
                    <div className="client-detail-section client-profile-membership-card">
                      <div className="client-profile-section-heading">
                        <h3>Membership details</h3>
                        {canEditClient && onEdit && (
                          <button type="button" aria-label="Edit membership details" title="Edit client" onClick={() => onEdit(client.id)}>
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <dl className="record-detail-fields">
                        <div className="record-detail-field">
                          <dt>Member ID</dt>
                          <dd className="client-value-with-copy"><span>{display(client.memberNo)}</span><CopyButton value={client.memberNo} label="Member ID" /></dd>
                        </div>
                        <div className="record-detail-field"><dt>Client manager</dt><dd>{resolvedManager}</dd></div>
                        <div className="record-detail-field"><dt>Type</dt><dd>{formatEnum(client.clientType)}</dd></div>
                        <div className="record-detail-field">
                          <dt>Reference number</dt>
                          <dd className="client-value-with-copy"><span>{display(client.referenceNo)}</span><CopyButton value={client.referenceNo} label="Reference number" /></dd>
                        </div>
                        <div className="record-detail-field"><dt>Branch name</dt><dd>{resolvedBranch}</dd></div>
                        <div className="record-detail-field"><dt>Policy</dt><dd>{client.membershipPolicyId ? lookupName(lookups.membershipPolicies, client.membershipPolicyId) : 'N/A'}</dd></div>
                        <div className="record-detail-field"><dt>Date of joining</dt><dd>{formatDate(client.joinedAt)}</dd></div>
                        <div className="record-detail-field"><dt>Group name</dt><dd>{client.groupId ? lookupName(lookups.groups, client.groupId) : display(profile.groupName)}</dd></div>
                        <div className="record-detail-field"><dt>Status</dt><dd><span className={`status-pill is-${client.status.toLowerCase()}`}>{formatEnum(client.status)}</span></dd></div>
                        <div className="record-detail-field"><dt>KYC status</dt><dd>{client.kycStatus === 'VERIFIED' ? 'Approved' : formatEnum(client.kycStatus)}</dd></div>
                        <div className="record-detail-field"><dt>Quick loan credit limit</dt><dd>{display(profile.quickLoanCreditLimit)}</dd></div>
                        <div className="record-detail-field"><dt>Restricted from quick loan</dt><dd>{display(profile.restrictedFromQuickLoan)}</dd></div>
                      </dl>
                    </div>
                  </div>
                  <div className="client-profile-section-stack">
                    <div className="client-detail-section">
                      <div className="client-profile-section-heading">
                        <h3>Contact information</h3>
                        {canEditClient && onEdit && (
                          <button type="button" aria-label="Edit contact information" title="Edit client" onClick={() => onEdit(client.id)}>
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <dl className="record-detail-fields">
                        <div className="record-detail-field">
                          <dt>Phone number</dt>
                          <dd className="client-value-with-copy"><span>{display(client.phone)}</span><CopyButton value={client.phone} label="Phone number" /></dd>
                        </div>
                        <div className="record-detail-field"><dt>Email address</dt><dd>{display(client.email)}</dd></div>
                        <div className="record-detail-field"><dt>Physical location</dt><dd>{display(profile.physicalLocation)}</dd></div>
                        <div className="record-detail-field"><dt>MNO</dt><dd>{display(profile.mno)}</dd></div>
                      </dl>
                    </div>
                    {isGroup && (
                      <div className="client-detail-section">
                        <h3>Group meeting day</h3>
                        <RecordDetailFields fields={[
                          { label: 'Frequency', value: display(profile.frequency) },
                          { label: 'Recurrence day', value: display(profile.weekday) },
                          { label: 'Recurrence date', value: profile.meetingDate ? formatDate(profile.meetingDate) : 'N/A' },
                        ]} />
                      </div>
                    )}
                    <div className="client-detail-section">
                      <h3>Personal details</h3>
                      <RecordDetailFields fields={[
                        { label: 'Full name', value: display(client.fullName) },
                        { label: 'Gender', value: display(profile.gender) },
                        { label: 'Age', value: ageFromDate(profile.dateOfBirth) },
                        { label: 'Nationality', value: display(profile.nationality) },
                        { label: 'Date of birth', value: formatDate(profile.dateOfBirth) },
                        { label: 'Marital status', value: display(profile.maritalStatus) },
                        { label: "Father's name", value: display(profile.fatherName) },
                        { label: "Spouse's name", value: display(profile.spouseName) },
                      ]} />
                    </div>
                    <div className="client-detail-section">
                      <h3>Identity number</h3>
                      <RecordDetailFields fields={[
                        { label: 'National ID number', value: display(client.nationalId) },
                        { label: 'Tax number', value: display(profile.taxNumber) },
                      ]} />
                    </div>
                    <div className="client-detail-section">
                      <h3>Socio-economic data</h3>
                      <RecordDetailFields fields={[
                        { label: 'Person with disability (PWD)', value: display(profile.personWithDisability) },
                        { label: 'Number of dependents', value: display(profile.numberOfDependents) },
                      ]} />
                    </div>
                    <div className="client-detail-section">
                      <h3>Standing instructions</h3>
                      <RecordDetailFields fields={[{ label: 'Standing instructions', value: profile.standingInstructions || 'No data available' }]} />
                    </div>
                    <div className="client-detail-section">
                      <div className="client-profile-section-heading">
                        <h3>Next of kin</h3>
                        <button type="button" aria-label="Edit next of kin" title="Edit next of kin" onClick={() => openForm('nextOfKin')}><Pencil size={15} aria-hidden="true" /></button>
                      </div>
                      <RecordDetailFields fields={[
                        { label: 'Full name', value: display(nextOfKin.fullName) },
                        { label: 'Relationship', value: display(nextOfKin.relationship) },
                        { label: 'Gender', value: display(nextOfKin.gender) },
                        { label: 'Date of birth', value: formatDate(nextOfKin.dateOfBirth) },
                        { label: 'Phone', value: display(nextOfKin.phone) },
                        { label: 'Email', value: display(nextOfKin.email) },
                      ]} />
                      {activeForm === 'nextOfKin' && renderForm()}
                    </div>
                    <ClientProfileDepthSection clientId={clientId} mode="nextOfKin" canEdit={canEditClient} />
                  </div>
                </div>
              )}

              {activeTab === 'members' && isGroup && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Group members ({groupMembers.length})</h3>
                  {canEditClient && (
                    <button type="button" className="client-outline-btn" onClick={() => openForm('groupMember')}>
                      <Plus size={14} aria-hidden="true" /> Add Group Member
                    </button>
                  )}
                  {activeForm === 'groupMember' && renderForm()}
                  <table>
                    <thead>
                      <tr>
                        <th>Member ID</th>
                        <th>Name</th>
                        <th>Member Type</th>
                        <th>Phone Number</th>
                        <th>Email ID</th>
                        <th>Status</th>
                        <th>KYC Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupMembers.length === 0 ? (
                        <tr><td colSpan={7}><EmptyTableState /></td></tr>
                      ) : groupMembers.map((member) => (
                        <tr key={member.id}>
                          <td>{display(member.memberNo)}</td>
                          <td>{member.fullName}</td>
                          <td>Member</td>
                          <td>{display(member.phone)}</td>
                          <td>{display(member.email)}</td>
                          <td><span className={`status-pill is-${member.status.toLowerCase()}`}>{formatEnum(member.status)}</span></td>
                          <td>{member.kycStatus === 'VERIFIED' ? 'Approved' : formatEnum(member.kycStatus)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'users' && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Users</h3>
                  {staffUsersError && <p className="client-detail-empty">{staffUsersError}</p>}
                  <table className="client-detail-logins-table">
                    <thead><tr><th>Full Name</th><th>Email Address</th><th>Country code</th><th>Phone Number</th><th>Status</th><th>Role</th></tr></thead>
                    <tbody>
                      {client.clientManagerUserId ? (
                        <tr>
                          <td>{display(clientLogin?.fullName ?? manager?.name ?? managerName)}</td>
                          <td>{display(clientLogin?.email ?? manager?.email)}</td>
                          <td>{display(clientLogin?.countryCode)}</td>
                          <td>{display(clientLogin?.phoneNumber)}</td>
                          <td>{clientLogin ? (clientLogin.isActive ? 'Active' : 'Inactive') : 'N/A'}</td>
                          <td>{display(clientLogin?.roleNames.join(', '))}</td>
                        </tr>
                      ) : <tr><td colSpan={6}><EmptyTableState /></td></tr>}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'accounts' && (
                <div className="client-detail-summary client-detail-accounts-panel client-accounts-v2">
                  <div className="client-accounts-toolbar">
                    <label className="client-show-all-toggle">
                      <span>Show All</span>
                      <input type="checkbox" checked={showAllAccounts} onChange={(event) => setShowAllAccounts(event.target.checked)} />
                    </label>
                    <div className="client-accounts-toolbar-actions">
                      <button type="button" className="client-outline-btn" onClick={() => navigateFromDialog('/account/loan-application')}>
                        <Plus size={14} aria-hidden="true" /> New loan application
                      </button>
                      <button type="button" className="client-outline-btn" onClick={() => openForm('saving')}>
                        <Plus size={14} aria-hidden="true" /> Add saving
                      </button>
                      <button type="button" className="client-outline-btn" onClick={() => openForm('share')}>
                        <Plus size={14} aria-hidden="true" /> Add share
                      </button>
                    </div>
                  </div>
                  {(activeForm === 'saving' || activeForm === 'share') && renderForm()}
                  {accountsError && <p className="client-detail-empty" role="alert">{accountsError}</p>}
                  {accountsLoading ? (
                    <p role="status">Loading accounts…</p>
                  ) : (
                    <>
                      {visibleApplications.length > 0 && (
                        <section className="client-accounts-group">
                          <button type="button" className="client-accounts-group-header" aria-expanded={openGroups.has('applications')} onClick={() => toggleAccountGroup('applications')}>
                            <span>Loan Applications</span>
                            <span className="client-accounts-count">{visibleApplications.length}</span>
                            <ChevronDown size={16} className={`client-group-chevron${openGroups.has('applications') ? ' is-open' : ''}`} aria-hidden="true" />
                          </button>
                          {openGroups.has('applications') && (
                            <div className="client-accounts-group-body">
                              {visibleApplications.map((app) => (
                                <div key={app.id} className="client-loan-card">
                                  <div className="client-loan-card-id">{app.applicationNumber || app.id.slice(0, 8)}</div>
                                  <div><span className={`status-pill is-${app.status.toLowerCase()}`}>{formatEnum(app.status)}</span></div>
                                  <div className="client-loan-card-meta">
                                    <strong>{app.productName}</strong>
                                    <span>Amount: {formatMajorMoney(app.principalAmount)} &bull; Tenure: {app.tenure} {app.tenurePeriod}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </section>
                      )}

                      <section className="client-accounts-group">
                        <button type="button" className="client-accounts-group-header" aria-expanded={openGroups.has('loans')} onClick={() => toggleAccountGroup('loans')}>
                          <span>Loans</span>
                          <span className="client-accounts-count">{loanAccounts.length}</span>
                          <ChevronDown size={16} className={`client-group-chevron${openGroups.has('loans') ? ' is-open' : ''}`} aria-hidden="true" />
                        </button>
                        {openGroups.has('loans') && (
                          <div className="client-accounts-group-body">
                            {loanAccounts.length === 0 ? (
                              <EmptyTableState message="No loan accounts found for this client." />
                            ) : loanAccounts.map((loan) => {
                              const showBalance = expandedBalances.has(loan.id);
                              const principal = Math.max(0, (loan.disbursedPrincipalMinorUnits ?? 0) - (loan.repaidPrincipalMinorUnits ?? 0));
                              const interest = loan.accruedInterestMinorUnits ?? 0;
                              const charges = loan.managementFeeChargedMinorUnits ?? 0;
                              return (
                                <div key={loan.id} className="client-loan-card">
                                  <button type="button" className="client-loan-card-link" onClick={() => navigateFromDialog(`/account/loan/${loan.id}`)}>
                                    {loan.accountNumber}
                                  </button>
                                  <div><span className={`status-pill is-${loan.status.toLowerCase()}`}>{formatEnum(loan.status)}</span></div>
                                  <div className="client-loan-card-meta">
                                    <strong>{loan.productName}</strong>
                                    <span>
                                      Amount: {formatMajorMoney(loan.loanAmount)} &bull; Tenure: {loan.tenure} {loan.tenureUnit}
                                      {loan.interestRate != null ? ` • Interest: ${loan.interestRate}%${loan.interestRatePeriod ? ` per ${loan.interestRatePeriod}` : ''}` : ''}
                                    </span>
                                  </div>
                                  <div className="client-loan-card-balance">
                                    <button type="button" className="client-view-balance-btn" onClick={() => toggleLoanBalance(loan.id)}>
                                      {showBalance ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                                      {showBalance ? 'Hide Balance' : 'View Balance'}
                                    </button>
                                    {showBalance && (
                                      <dl className="client-loan-balance-panel">
                                        <div><dt>Principal</dt><dd>{formatMoney(principal)}</dd></div>
                                        <div><dt>Interest</dt><dd>{formatMoney(interest)}</dd></div>
                                        <div><dt>Charges</dt><dd>{formatMoney(charges)}</dd></div>
                                        <div className="is-total"><dt>Balance</dt><dd>{formatMajorMoney(loan.balance)}</dd></div>
                                      </dl>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>

                      <section className="client-accounts-group">
                        <button type="button" className="client-accounts-group-header" aria-expanded={openGroups.has('savings')} onClick={() => toggleAccountGroup('savings')}>
                          <span>Savings</span>
                          <span className="client-accounts-count">{savingsRows.length}</span>
                          <ChevronDown size={16} className={`client-group-chevron${openGroups.has('savings') ? ' is-open' : ''}`} aria-hidden="true" />
                        </button>
                        {openGroups.has('savings') && (
                          <div className="client-accounts-group-body">
                            {savingsRows.length === 0 ? <EmptyTableState message="No savings accounts found for this client." /> : (
                              <table>
                                <thead><tr><th>Account Number</th><th>Product</th><th>Account Name</th><th>Status</th><th>Balance</th></tr></thead>
                                <tbody>{savingsRows.map((account) => (
                                  <tr key={account.id}>
                                    <td>{display(account.accountNumber)}</td>
                                    <td>{display(savingsProducts.find((product) => product.id === account.productId)?.name)}</td>
                                    <td>{display(account.accountName)}</td>
                                    <td><span className={`status-pill is-${account.status.toLowerCase()}`}>{formatEnum(account.status)}</span></td>
                                    <td>{formatMoney(account.balanceMinorUnits ?? 0)}</td>
                                  </tr>
                                ))}</tbody>
                              </table>
                            )}
                          </div>
                        )}
                      </section>

                      <section className="client-accounts-group">
                        <button type="button" className="client-accounts-group-header" aria-expanded={openGroups.has('shares')} onClick={() => toggleAccountGroup('shares')}>
                          <span>Shares</span>
                          <span className="client-accounts-count">{shareRows.length}</span>
                          <ChevronDown size={16} className={`client-group-chevron${openGroups.has('shares') ? ' is-open' : ''}`} aria-hidden="true" />
                        </button>
                        {openGroups.has('shares') && (
                          <div className="client-accounts-group-body">
                            {shareRows.length === 0 ? <EmptyTableState message="No share accounts found for this client." /> : (
                              <table>
                                <thead><tr><th>Account Number</th><th>Product</th><th>Account Name</th><th>Status</th><th>Balance</th></tr></thead>
                                <tbody>{shareRows.map((account) => (
                                  <tr key={account.id}>
                                    <td>{display(account.accountNumber)}</td>
                                    <td>{display(savingsProducts.find((product) => product.id === account.productId)?.name)}</td>
                                    <td>{display(account.accountName)}</td>
                                    <td><span className={`status-pill is-${account.status.toLowerCase()}`}>{formatEnum(account.status)}</span></td>
                                    <td>{formatMoney(account.balanceMinorUnits ?? 0)}</td>
                                  </tr>
                                ))}</tbody>
                              </table>
                            )}
                          </div>
                        )}
                      </section>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'charges' && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Charges</h3>
                  <button type="button" className="client-outline-btn" onClick={() => openForm('charge')}><Plus size={14} aria-hidden="true" /> Add Charge</button>
                  {activeForm === 'charge' && renderForm()}
                  <table>
                    <thead><tr><th>Charges Type</th><th>Creation Date</th><th>Due Date</th><th>Outstanding Days</th><th>Amount (TZS)</th><th>Outstanding Amount (TZS)</th><th>Status</th></tr></thead>
                    <tbody>
                      {profile.charges.length === 0 ? <tr><td colSpan={7}><EmptyTableState /></td></tr> : profile.charges.map((charge) => (
                        <tr key={charge.id}>
                          <td>{display(charge.chargesType)}</td>
                          <td>{formatDate(charge.creationDate)}</td>
                          <td>{formatDate(charge.dueDate)}</td>
                          <td>{charge.outstandingDays || outstandingDays(charge.dueDate, charge.status)}</td>
                          <td>{display(charge.amount)}</td>
                          <td>{display(charge.outstandingAmount)}</td>
                          <td>{display(charge.status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'residence' && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Residence</h3>
                  <button type="button" className="client-outline-btn" onClick={() => openForm('residence')}><Plus size={14} aria-hidden="true" /> Add Residence</button>
                  {activeForm === 'residence' && renderForm()}
                  <table>
                    <thead><tr><th>House Number</th><th>Address Line 1</th><th>Address Line 2</th><th>Address Line 3</th><th>Area / Ward</th><th>District / City</th><th>Region / State</th><th>Country</th><th>Pincode / Zip</th></tr></thead>
                    <tbody>
                      {residenceRows.length === 0 ? <tr><td colSpan={9}><EmptyTableState /></td></tr> : residenceRows.map((residence) => (
                        <tr key={residence.id}>
                          <td>{display(residence.houseNumber)}</td>
                          <td>{display(residence.addressLine1)}</td>
                          <td>{display(residence.addressLine2)}</td>
                          <td>{display(residence.addressLine3)}</td>
                          <td>{display(residence.areaWard)}</td>
                          <td>{display(residence.districtCity)}</td>
                          <td>{display(residence.regionState)}</td>
                          <td>{display(residence.country)}</td>
                          <td>{display(residence.pincodeZip)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'kyc' && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>KYC</h3>
                  <button type="button" className="client-outline-btn" onClick={() => openForm('kyc')}><Plus size={14} aria-hidden="true" /> Add KYC</button>
                  <button type="button" className="client-outline-btn" onClick={() => void approveKyc()} disabled={client.kycStatus === 'VERIFIED' || profile.kycDocuments.length === 0}><Check size={14} aria-hidden="true" /> Approve KYC</button>
                  {activeForm === 'kyc' && renderForm()}
                  <table>
                    <thead><tr><th>Document</th><th>Uploaded Date</th><th>Comments</th><th>Document Name</th><th>Actions</th></tr></thead>
                    <tbody>
                      {profile.kycDocuments.length === 0 ? <tr><td colSpan={5}><EmptyTableState /></td></tr> : profile.kycDocuments.map((document) => (
                        <tr key={document.id}>
                          <td>{display(document.documentType)}</td>
                          <td>{formatDate(document.uploadedDate)}</td>
                          <td>{display(document.comments)}</td>
                          <td>{display(document.documentName)}</td>
                          <td>
                            {client.kycStatus !== 'VERIFIED' && (
                              <RowActionsMenu
                                ariaLabel="KYC actions"
                                container={dialogRef.current}
                                items={[
                                  { ariaLabel: 'Edit', label: 'Edit', onSelect: () => openForm('kyc', document) },
                                  { ariaLabel: 'Approve', label: 'Approve', onSelect: () => void approveKyc() },
                                ]}
                              />
                            )}
                            {client.kycStatus === 'VERIFIED' && <span>Approved</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <ClientProfileDepthSection clientId={clientId} mode="documents" canEdit={canEditClient} />
                </div>
              )}

              {activeTab === 'income' && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Income</h3>
                  <button type="button" className="client-outline-btn" onClick={() => openForm('income')}><Plus size={14} aria-hidden="true" /> Add Income</button>
                  {activeForm === 'income' && renderForm()}
                  <table>
                    <thead><tr><th>Company Name</th><th>Company Address</th><th>Monthly Income</th><th>Contract Type</th><th>Business Address</th><th>Business Registration Number (Brela)</th><th>Business License Number</th><th>TIN Number</th><th>Business Turn Over (weekly, yearly)</th></tr></thead>
                    <tbody>
                      {incomeRows.length === 0 ? <tr><td colSpan={9}><EmptyTableState /></td></tr> : incomeRows.map((income) => (
                        <tr key={income.id}>
                          <td>{display(income.companyName)}</td>
                          <td>{display(income.companyAddress)}</td>
                          <td>{display(income.monthlyIncome)}</td>
                          <td>{display(income.contractType)}</td>
                          <td>{display(income.businessAddress)}</td>
                          <td>{display(income.brelaNumber)}</td>
                          <td>{display(income.businessLicenseNumber)}</td>
                          <td>{display(income.tinNumber)}</td>
                          <td>{display(income.businessTurnover)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'assets' && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Assets</h3>
                  <button type="button" className="client-outline-btn" onClick={() => openForm('asset')}><Plus size={14} aria-hidden="true" /> Add Asset</button>
                  {activeForm === 'asset' && renderForm()}
                  <table>
                    <thead><tr><th>Type</th><th>Value</th><th>Location</th><th>Comments / Notes</th></tr></thead>
                    <tbody>
                      {profile.assets.length === 0 ? <tr><td colSpan={4}><EmptyTableState /></td></tr> : profile.assets.map((asset) => (
                        <tr key={asset.id}>
                          <td>{display(asset.type)}</td>
                          <td>{display(asset.value)}</td>
                          <td>{display(asset.location)}</td>
                          <td>{display(asset.comments)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'bank' && (
                <div className="client-detail-summary client-detail-accounts-panel client-detail-bank-panel">
                  <section className="client-detail-section">
                    <div className="client-profile-section-heading">
                      <h3>MNO</h3>
                      <button type="button" aria-label="Update MNO" title="Update MNO" onClick={() => openForm('mno')}><Pencil size={15} aria-hidden="true" /></button>
                    </div>
                    <RecordDetailFields fields={[
                      { label: 'MNO name', value: display(profile.mno) },
                      { label: 'Phone number', value: display(client.phone) },
                    ]} />
                    {activeForm === 'mno' && renderForm()}
                  </section>
                  <section className="client-detail-section">
                    <h3>Bank</h3>
                    <button type="button" className="client-outline-btn" onClick={() => openForm('bank')}><Plus size={14} aria-hidden="true" /> Add Bank</button>
                    {activeForm === 'bank' && renderForm()}
                    <table>
                      <thead><tr><th>Bank Name</th><th>Account Number</th><th>BIC/Swift Code</th><th>Branch Address</th></tr></thead>
                      <tbody>
                        {profile.bankAccounts.length === 0 ? <tr><td colSpan={4}><EmptyTableState /></td></tr> : profile.bankAccounts.map((bank) => (
                          <tr key={bank.id}>
                            <td>{display(bank.bankName)}</td>
                            <td>{display(bank.accountNumber)}</td>
                            <td>{display(bank.bicSwiftCode)}</td>
                            <td>{display(bank.branchAddress)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                </div>
              )}

              {activeTab === 'verification' && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>Verification history</h3>
                  <table className="client-detail-verification-table">
                    <thead><tr><th>Date and Time</th><th>Verification Type</th><th>Verification Status</th><th>Verification Identifier</th><th>Performed By</th><th>Reference ID / Source</th><th>Error</th></tr></thead>
                    <tbody>
                      {auditLoading ? <tr><td colSpan={7}>Loading verification history…</td></tr>
                        : auditEvents.length === 0 ? <tr><td colSpan={7}><EmptyTableState /></td></tr> : auditEvents.map((event) => (
                          <tr key={event.id ?? `${event.action}-${event.occurredAt}`}>
                            <td>{formatDateTime(event.occurredAt)}</td>
                            <td>{display(event.action)}</td>
                            <td>{display(event.outcome)}</td>
                            <td>{display(event.entityId)}</td>
                            <td>{userName(event.targetUserId)}</td>
                            <td>{display(event.correlationId)}</td>
                            <td>{display(event.error)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'history' && (
                <div className="client-detail-summary client-detail-table-panel">
                  <h3>History</h3>
                  {historyLoading ? <p>Loading history…</p> : history.length === 0 ? <EmptyTableState message="No history records found." /> : (
                    <table>
                      <thead><tr><th>Date</th><th>Number</th><th>Type</th><th>Status</th><th>Amount</th></tr></thead>
                      <tbody>{history.map((transaction) => (
                        <tr key={transaction.id}>
                          <td>{transaction.valueDate}</td>
                          <td>{display(transaction.number)}</td>
                          <td>{display(transaction.type)}</td>
                          <td>{display(transaction.status)}</td>
                          <td>{statementAmount(transaction)}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  )}
                </div>
              )}

              {activeTab === 'statement' && (
                <div className="client-detail-summary client-detail-table-panel client-detail-statement-panel">
                  <h3>Statement</h3>
                  <div className="client-detail-statement-filters">
                    <label htmlFor="client-statement-start-date">Start date<DatePicker id="client-statement-start-date" className="client-statement-date-picker" ariaLabel="Statement start date" value={statementStartDate} onChange={setStatementStartDate} /></label>
                    <label htmlFor="client-statement-end-date">End date<DatePicker id="client-statement-end-date" className="client-statement-date-picker" ariaLabel="Statement end date" value={statementEndDate} onChange={setStatementEndDate} /></label>
                    <button type="button" className="client-statement-submit" onClick={submitStatement} disabled={statementLoading}><Check size={14} aria-hidden="true" /> Submit</button>
                    <button type="button" className="button-secondary client-statement-secondary" onClick={() => window.print()} disabled={!statementLoaded || statementRows.length === 0}><Printer size={14} aria-hidden="true" /> Print</button>
                    <button type="button" className="button-secondary client-statement-secondary" onClick={downloadStatement} disabled={!statementLoaded || statementRows.length === 0}><Download size={14} aria-hidden="true" /> Download</button>
                  </div>
                  {statementLoading ? <p role="status">Loading statement…</p>
                    : statementError ? <p role="alert">{statementError}</p>
                      : !statementLoaded || statementRows.length === 0 ? <EmptyTableState message="No statement data found for selected date range." /> : (
                    <table>
                      <thead><tr><th>S/N</th><th>Date</th><th>Transaction Number</th><th>Type</th><th>Status</th><th>Reference</th><th>Description</th><th>Amount</th></tr></thead>
                      <tbody>{statementRows.map((row, index) => <tr key={row.id}><td>{index + 1}</td><td>{row.valueDate}</td><td>{row.number}</td><td>{row.type}</td><td>{row.status}</td><td>{row.reference || '—'}</td><td>{row.narration || '—'}</td><td>{statementAmount(row)}</td></tr>)}</tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
