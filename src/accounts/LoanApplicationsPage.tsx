import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { apiGet, isApiError } from '../api/client';
import { DatePicker } from '../ui/DatePicker';
import { ArrowLeft, ArrowRight, ChevronDown, Plus, Save, Search, X, FileText, CheckCircle2, AlertCircle } from 'lucide-react';
import { usePagedRows } from '../ui/Pagination';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { bankNames } from '../ClientDetailDialog';
import { useRouter } from '../routing/router';
import LoanApplicationEditPage from './LoanApplicationEditPage';

import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { formatDate } from '../ui/format';
import { TableColumnsSplit } from 'lucide-react';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import { RecordViewer } from '../ui/record-viewer/RecordViewer';
import type { ViewerItem } from '../ui/record-viewer/types';
import { createLoanViewerItems, type LoanCollateralDocumentVersionRow } from './loanDocumentViewerItems';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

type ClientOption = { id: string; fullName: string; referenceNo: string; status: string };
type LoanProductOption = {
  id: string; name: string; status: string; interestRate: number; interestRateCalculationMethod: string;
  interestRatePeriod?: string | null;
  minimumLoanAmount: number; maximumLoanAmount: number; tenureMin: number; tenureMax: number;
  tenureUnit: string; gracePeriod: number; interestOnGracePeriod: boolean;
};

type LoanApplicationView = {
  id: string;
  applicationNumber?: string;
  linkedLoanAccountId?: string | null;
  memberName: string;
  productName: string;
  loanOfficerName: string;
  stage: string;
  status: string;
  tenure: number;
  tenurePeriod: string;
  createdDate: string;
  loanAmount: number;
  interestRate?: number;
  interestRatePeriod?: string;
  interestCalculationMethod?: string;
  gracePeriod?: number;
  installmentStartDate?: string | null;
  debtCapacity?: number | null;
  economicSector?: string | null;
  description?: string | null;
  purpose?: string | null;
  paymentDestination?: string;
  remarks?: string | null;
};

type LoanDocumentRow = {
  id?: string;
  documentType: string;
  fileName: string;
  comments?: string;
  uploadedAt?: string;
  contentType?: string | null;
  sha256?: string | null;
  version?: number | null;
  file?: File;
};

const TENURE_PERIODS = [
  { value: 'Bi-months', label: 'Bi-months' },
  { value: 'Bi-weeks', label: 'Bi-weeks' },
  { value: 'Years', label: 'Years' },
  { value: 'Quarter', label: 'Quarter' },
  { value: 'Months', label: 'Months' },
  { value: 'Weeks', label: 'Weeks' },
  { value: 'Days', label: 'Days' },
];

const ECONOMIC_SECTORS = ['Agriculture', 'Building And Construction', 'Education', 'Electricity', 'Financial Intermediaries', 'Fishing', 'Forest', 'Gas', 'Health', 'Hotels And Restaurants', 'Hunting', 'Leasing', 'Manufacturing', 'Mining And Quarrying', 'Other Services', 'Personal (Private)', 'Real Estate', 'Tourism', 'Trade', 'Transport And Communication', 'Warehousing And Storage', 'Water'];

const INSIDER_RELATIONSHIPS = ['None', 'Board_and_Committee_Members', 'Managers', 'Employees', 'External_auditors_and_Registrar_Inspectors', 'Immediate_family_members_of_any_of_the_above', 'Directors', 'Related_parties'];

const NEXT_OF_KIN_RELATIONSHIPS = ['Daughter', 'Son', 'Brother', 'Sister', 'Husband', 'Wife', 'Mother', 'Father'];

const MNO_PROVIDERS = ['Vodacom (M-Pesa)', 'Airtel (Airtel Money)', 'Tigo (Tigo Pesa)', 'Halotel (Halopesa)'];

const INTEREST_METHODS = [
  { value: 'REDUCING_BALANCE_EQUAL_INSTALLMENT', label: 'Reducing Balance With Equal Installment' },
  { value: 'REDUCING_BALANCE_EQUAL_PRINCIPAL', label: 'Reducing balance with equal principal' },
  { value: 'FLAT_RATE', label: 'Flat rate' },
];

const INTEREST_RATE_PERIODS = [
  { value: '', label: 'Not configured' },
  { value: 'Month', label: 'Per Month' },
  { value: 'Year', label: 'Per Year' },
  { value: 'Week', label: 'Per Week' },
  { value: 'Day', label: 'Per Day' },
];

const sections = ['Details', 'Additional Details', 'Next of Kin', 'Guaranteed by Members', 'Collaterals', 'Payment Destination', 'Loan Documents', 'Review and Notes'];

const LOAN_AVATAR_PALETTE = [
  '#087bb5',
  '#0369a1',
  '#1d4ed8',
  '#2563eb',
  '#0284c7',
  '#4f46e5',
  '#334155',
  '#0e7490',
];

function loanAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return LOAN_AVATAR_PALETTE[hash % LOAN_AVATAR_PALETTE.length];
}

function loanInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function loanAppStatusClass(status: string): string {
  const normalized = status.trim().toLowerCase();
  if (normalized === 'approved' || normalized === 'disbursed' || normalized === 'active') return 'is-approved';
  if (normalized === 'pending' || normalized === 'new') return 'is-pending';
  if (normalized === 'rejected' || normalized === 'withdrawn') return 'is-rejected';
  return 'is-neutral';
}

type LoanApplicationsPageProps = { editId?: string; createMode?: boolean };

export default function LoanApplicationsPage({ editId, createMode }: LoanApplicationsPageProps = {}) {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const { navigate } = useRouter();
  const [applications, setApplications] = useState<LoanApplicationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showForm, setShowForm] = useState(Boolean(createMode));
  const [detailId, setDetailId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'pending' | 'approved' | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [officerFilter, setOfficerFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(['Application number', 'Member name', 'Product', 'Loan officer', 'Stage', 'Status', 'Tenure', 'Tenure period', 'Created date', 'Loan amount', 'Actions']));
  const [step, setStep] = useState(0);
  const [maxReachedStep, setMaxReachedStep] = useState(editId ? sections.length - 1 : 0);

  const [memberName, setMemberName] = useState('');
  const [clientId, setClientId] = useState('');
  const [productName, setProductName] = useState('');
  const [productId, setProductId] = useState('');
  const [clientOptions, setClientOptions] = useState<ClientOption[]>([]);
  const [productOptions, setProductOptions] = useState<LoanProductOption[]>([]);
  const [formOptionsLoading, setFormOptionsLoading] = useState(false);
  const [formOptionsError, setFormOptionsError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [principalAmount, setPrincipalAmount] = useState('');
  const [tenure, setTenure] = useState('');
  const [tenurePeriod, setTenurePeriod] = useState('Months');
  const [interestRate, setInterestRate] = useState('3.5');
  const [interestRatePeriod, setInterestRatePeriod] = useState('Month');
  const [calcMethod, setCalcMethod] = useState('REDUCING_BALANCE_EQUAL_INSTALLMENT');
  const [gracePeriod, setGracePeriod] = useState('0');
  const [interestOnGrace, setInterestOnGrace] = useState('False');

  const [debtCapacity, setDebtCapacity] = useState('');
  const [insiderRelationship, setInsiderRelationship] = useState('None');
  const [economicSector, setEconomicSector] = useState('');
  const [subEconomicSector, setSubEconomicSector] = useState('');
  const [subSubEconomicSector, setSubSubEconomicSector] = useState('');
  const [description, setDescription] = useState('');
  const [purpose, setPurpose] = useState('');

  const [nomineeName, setNomineeName] = useState('');
  const [nomineeGender, setNomineeGender] = useState('');
  const [nomineePhone, setNomineePhone] = useState('');
  const [nomineeEmail, setNomineeEmail] = useState('');
  const [nomineeDateOfBirth, setNomineeDateOfBirth] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('');
  const [nomineeIdNumber, setNomineeIdNumber] = useState('');
  const [nomineePercentage, setNomineePercentage] = useState('');

  const [paymentDestination, setPaymentDestination] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [savedBankDestination, setSavedBankDestination] = useState<{ bankName: string; accountName: string; accountNumber: string } | null>(null);
  const [mnoProvider, setMnoProvider] = useState('');
  const [mnoWalletNumber, setMnoWalletNumber] = useState('');

  const [remarks, setRemarks] = useState('');
  const [installmentStartDate, setInstallmentStartDate] = useState('');
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  // Guaranteed by members
  const [guarantorMemberName, setGuarantorMemberName] = useState('');
  const [guarantorGuaranteeType, setGuarantorGuaranteeType] = useState('Percentage');
  const [guarantorValue, setGuarantorValue] = useState('');
  const [guarantors, setGuarantors] = useState<{ memberName: string; clientId: string; guaranteeType: string; value: string; accountType: string }[]>([]);
  const [addingGuarantorType, setAddingGuarantorType] = useState<'Savings' | 'Shares' | null>(null);

  // Collaterals
  const [collateralOther, setCollateralOther] = useState(false);
  const [collateralAssetName, setCollateralAssetName] = useState('');
  const [collateralAssetType, setCollateralAssetType] = useState('');
  const [collateralValuation, setCollateralValuation] = useState('0');
  const [collateralBlockAmount, setCollateralBlockAmount] = useState('0');
  const [collateralComment, setCollateralComment] = useState('');
  const [collateralDocument, setCollateralDocument] = useState('');
  const [collateralId, setCollateralId] = useState('');
  const [collateralDocumentFileName, setCollateralDocumentFileName] = useState('');
  const [collateralDocumentFile, setCollateralDocumentFile] = useState<File | null>(null);
  const [collateralDocumentInputKey, setCollateralDocumentInputKey] = useState(0);
  const [collaterals, setCollaterals] = useState<Array<{ id?: string; assetName: string; type: string; currentValuation: string; blockAmount: string; comment: string; document: string; documentFileName?: string; documentContentType?: string | null; documentSizeBytes?: number; documentSha256?: string | null; documentVersion?: number | null; documentUploadedAt?: string | null; documentVersions?: LoanCollateralDocumentVersionRow[]; documentFile?: File | null }>>([]);
  const [loanDocType, setLoanDocType] = useState('');
  const [loanDocuments, setLoanDocuments] = useState<LoanDocumentRow[]>([]);
  const [viewerItems, setViewerItems] = useState<ViewerItem[]>([]);
  const [viewerInitialItemId, setViewerInitialItemId] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentInputKey, setDocumentInputKey] = useState(0);
  const [documentBusy, setDocumentBusy] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);
  const formContainerRef = useRef<HTMLElement>(null);
  const optionsControllerRef = useRef<AbortController | null>(null);
  const ALL_COLUMNS = ['Application number', 'Member name', 'Product', 'Loan officer', 'Stage', 'Status', 'Tenure', 'Tenure period', 'Created date', 'Loan amount', 'Actions'] as const;

  const query = search.trim().toLocaleLowerCase();
  const products = [...new Set(applications.map((a) => a.productName))].sort();
  const officers = [...new Set(applications.map((a) => a.loanOfficerName))].sort();
  const stages = [...new Set(applications.map((a) => a.stage))].sort();
  const filteredApplications = applications.filter((a) => {
    const matchesSearch = [a.applicationNumber, a.memberName, a.productName, a.loanOfficerName, a.stage, a.status]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    const normalizedStatus = a.status.trim().toLocaleUpperCase();
    if (tab === 'pending' && normalizedStatus !== 'PENDING') return false;
    if (tab === 'approved' && normalizedStatus !== 'APPROVED') return false;
    if (productFilter && a.productName !== productFilter) return false;
    if (officerFilter && a.loanOfficerName !== officerFilter) return false;
    if (stageFilter && a.stage !== stageFilter) return false;
    return matchesSearch;
  });

  const clientSelectOptions = [
    { value: '', label: 'Select a client' },
    ...clientOptions.map((client) => ({ value: client.id, label: `${client.fullName} - ${client.referenceNo}` })),
  ];
  const productSelectOptions = [
    { value: '', label: 'Select a loan product' },
    ...productOptions.map((product) => ({ value: product.id, label: product.name + (product.status ? ` - ${product.status}` : '') })),
  ];

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const selectedProduct = productOptions.find((product) => product.id === productId) ?? null;

  // Amortization schedule (reducing balance, equal installment)
  const schedule = useMemo(() => {
    const P = Number(principalAmount) || 0;
    const n = Number(tenure) || 0;
    const rate = Number(interestRate) || 0;
    const r = rate / 100;
    if (P <= 0 || n <= 0 || r <= 0) return { rows: [], monthly: 0, totalPrincipal: 0, totalInterest: 0, totalAmount: 0, payOffDate: '' };
    const monthly = (P * r * (1 + r) ** n) / ((1 + r) ** n - 1);
    const rows: { idx: number; dueDate: string; principal: number; interest: number; amount: number; balance: number }[] = [];
    let balance = P;
    const start = installmentStartDate ? new Date(`${installmentStartDate}T00:00:00`) : new Date();
    for (let i = 1; i <= n; i++) {
      const due = new Date(start);
      due.setMonth(due.getMonth() + (i - 1));
      const interest = balance * r;
      const principal = monthly - interest;
      balance = Math.max(0, balance - principal);
      rows.push({ idx: i, dueDate: formatDate(due), principal, interest, amount: monthly, balance });
    }
    const totalPrincipal = rows.reduce((s, r) => s + r.principal, 0);
    const totalInterest = rows.reduce((s, r) => s + r.interest, 0);
    const totalAmount = rows.reduce((s, r) => s + r.amount, 0);
    const lastDue = rows[rows.length - 1]?.dueDate || '';
    return { rows, monthly, totalPrincipal, totalInterest, totalAmount, payOffDate: lastDue };
  }, [principalAmount, tenure, interestRate, installmentStartDate]);
  const hasProductLimits = !!selectedProduct && [
    selectedProduct.minimumLoanAmount,
    selectedProduct.maximumLoanAmount,
    selectedProduct.tenureMin,
    selectedProduct.tenureMax,
  ].some((limit) => limit > 0);
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filteredApplications, 'Loan applications');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/access/loan-applications', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load loan applications.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!Array.isArray(data)) throw new Error('The loan application response was not a list.');
      setApplications(data.map((item) => ({
        ...item,
        createdDate: item.createdDate ?? item.createdAt ?? '',
        loanAmount: item.loanAmount ?? item.principalAmount ?? 0,
      })));
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loan applications.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const loadFormOptions = useCallback(async () => {
    optionsControllerRef.current?.abort();
    const controller = new AbortController();
    optionsControllerRef.current = controller;
    setFormOptionsLoading(true);
    setFormOptionsError(null);
    try {
      const [clients, products] = await Promise.all([
        apiGet<unknown>('/api/clients', controller.signal),
        apiGet<unknown>('/api/settings/loan-products', controller.signal),
      ]);
      if (!Array.isArray(clients) || !Array.isArray(products)) {
        throw new Error('Client and loan product choices could not be read.');
      }
      setClientOptions(clients.filter((item): item is ClientOption =>
        typeof item?.id === 'string' && typeof item?.fullName === 'string' &&
        typeof item?.referenceNo === 'string' && typeof item?.status === 'string'));
      setProductOptions(products.filter((item): item is LoanProductOption =>
        typeof item?.id === 'string' && typeof item?.name === 'string'));
    } catch (cause) {
      if (controller.signal.aborted) return;
      setFormOptionsError(isApiError(cause) && cause.status === 403
        ? 'Your role cannot load the client or loan product choices.'
        : cause instanceof Error ? cause.message : 'Could not load client and loan product choices.');
    } finally {
      if (!controller.signal.aborted) setFormOptionsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      controllerRef.current?.abort();
      optionsControllerRef.current?.abort();
    };
  }, [load]);

  // Create mode route: initialize options cleanly on mount
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetForm is stable
  useEffect(() => {
    if (!createMode) return;
    resetForm();
    setShowForm(true);
    setFormOptionsError(null);
    setFormError(null);
    void loadFormOptions();
  }, [createMode, loadFormOptions]);

  // Edit mode: load application and pre-fill form
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetForm is stable
  useEffect(() => {
    if (!editId) return;
    (async () => {
      try {
        const res = await fetch(`/api/access/loan-applications/${editId}`, { credentials: 'include' });
        if (!res.ok) {
          show('Could not load this loan application.', 'error');
          navigate('/account/loan-application', { replace: true });
          return;
        }
        const d = await res.json();
        resetForm();
        setClientId(d.clientId || '');
        setMemberName(d.memberName || '');
        setProductId(d.productId || '');
        setProductName(d.productName || '');
        setPrincipalAmount(String(d.principalAmount ?? ''));
        setTenure(String(d.tenure ?? ''));
        setTenurePeriod(d.tenurePeriod || 'Months');
        setInterestRate(String(d.interestRate ?? 3.5));
        setInterestRatePeriod(d.interestRatePeriod || 'Month');
        setCalcMethod(d.interestCalculationMethod || 'REDUCING_BALANCE_EQUAL_INSTALLMENT');
        setGracePeriod(String(d.gracePeriod ?? 0));
        setInterestOnGrace(d.interestOnGrace ? 'True' : 'False');
        setInstallmentStartDate(d.installmentStartDate ? new Date(d.installmentStartDate).toISOString().slice(0, 10) : '');
        setDebtCapacity(d.debtCapacity != null ? String(d.debtCapacity) : '');
        setInsiderRelationship(d.insiderRelationship || 'None');
        setEconomicSector(d.economicSector || '');
        setSubEconomicSector(d.subEconomicSector || d.economicSector || '');
        setSubSubEconomicSector(d.subSubEconomicSector || '');
        setDescription(d.description || '');
        setPurpose(d.purpose || '');
        setNomineeName(d.nomineeName || '');
        setNomineeGender(d.nomineeGender || '');
        setNomineePhone(d.nomineePhone || '');
        setNomineeEmail(d.nomineeEmail || '');
        setNomineeDateOfBirth(d.nomineeDateOfBirth ? new Date(d.nomineeDateOfBirth).toISOString().slice(0, 10) : '');
        setNomineeRelation(d.nomineeRelation || '');
        setNomineeIdNumber(d.nomineeIdNumber || '');
        setNomineePercentage(d.nomineePercentage != null ? String(d.nomineePercentage) : '');
        setPaymentDestination(d.paymentDestination || 'CASH');
        setBankName(d.bankName || '');
        setBankAccountName(d.bankAccountName || '');
        setBankAccountNumber(d.bankAccountNumber || '');
        setMnoProvider(d.mnoProvider || '');
        setMnoWalletNumber(d.mnoWalletNumber || '');
        setRemarks(d.remarks || '');
        const [guarantorRes, collateralRes, documentRes] = await Promise.all([
          fetch(`/api/access/loan-applications/${editId}/guarantors`, { credentials: 'include' }).catch(() => null),
          fetch(`/api/access/loan-applications/${editId}/collaterals`, { credentials: 'include' }).catch(() => null),
          fetch(`/api/access/loan-applications/${editId}/documents`, { credentials: 'include' }).catch(() => null),
        ]);
        if (guarantorRes?.ok) {
          const savedGuarantors = await guarantorRes.json() as Array<{ memberName?: string; memberId?: string; guarantorType?: string; percentage?: number; blockedFundAmount?: number; accountType?: string }>;
          setGuarantors(savedGuarantors.map((saved) => {
            const guaranteeType = saved.guarantorType || (saved.blockedFundAmount ? 'Amount' : 'Percentage');
            return {
              memberName: saved.memberName ?? '',
              clientId: saved.memberId ?? '',
              guaranteeType,
              value: String(guaranteeType === 'Amount' ? (saved.blockedFundAmount ?? 0) : (saved.percentage ?? 0)),
              accountType: saved.accountType ?? '',
            };
          }));
        }
        if (collateralRes?.ok) {
          const savedCollaterals = await collateralRes.json() as Array<{ assetName?: string; type?: string; currentValuation?: number; blockAmount?: number; comment?: string; document?: string; id?: string; documentFileName?: string; documentContentType?: string | null; documentSizeBytes?: number; documentSha256?: string | null; documentVersion?: number | null; documentUploadedAt?: string | null; documentVersions?: LoanCollateralDocumentVersionRow[] }>;
          const collateral = savedCollaterals[0];
          if (collateral) {
            setCollateralOther(true);
            setCollateralAssetName(collateral.assetName ?? '');
            setCollateralAssetType(collateral.type ?? '');
            setCollateralValuation(String(collateral.currentValuation ?? 0));
            setCollateralBlockAmount(String(collateral.blockAmount ?? 0));
            setCollateralComment(collateral.comment ?? '');
            setCollateralDocument(collateral.document ?? '');
            setCollateralId(collateral.id ?? '');
            setCollateralDocumentFileName(collateral.documentFileName ?? '');
            setCollaterals(savedCollaterals.map((c) => ({
              id: c.id,
              assetName: c.assetName ?? '',
              type: c.type ?? '',
              currentValuation: String(c.currentValuation ?? 0),
              blockAmount: String(c.blockAmount ?? 0),
              comment: c.comment ?? '',
              document: c.document ?? '',
              documentFileName: c.documentFileName,
              documentContentType: c.documentContentType,
              documentSizeBytes: c.documentSizeBytes,
              documentSha256: c.documentSha256,
              documentVersion: c.documentVersion,
              documentUploadedAt: c.documentUploadedAt,
              documentVersions: c.documentVersions,
              documentFile: null,
            })));
          } else if (d.hasCollateral || d.HasCollateral) {
            setCollateralOther(true);
          }
        }
        if (documentRes?.ok) {
          const savedDocuments = await documentRes.json() as Array<{ id?: string; documentType?: string; fileName?: string; comments?: string; uploadedAt?: string; contentType?: string | null; sha256?: string | null; version?: number | null }>;
          setLoanDocuments(Array.isArray(savedDocuments) ? savedDocuments.map((doc) => ({
            id: doc.id,
            documentType: doc.documentType ?? 'Document',
            fileName: doc.fileName ?? '',
            comments: doc.comments,
            uploadedAt: doc.uploadedAt,
            contentType: doc.contentType,
            sha256: doc.sha256,
            version: doc.version,
          })) : []);
        }
        setMaxReachedStep(sections.length - 1);
        setShowForm(true);
        void loadFormOptions();
      } catch { /* ignore */ }
    })();
  }, [editId, loadFormOptions]);

  function openApplicationForm() {
    navigate('/account/loan-application/create');
  }

  function closeApplicationForm() {
    optionsControllerRef.current?.abort();
    setShowForm(false);
    resetForm();
    if (editId || createMode) navigate('/account/loan-application');
  }

  function getStepValidationError(stepIndex: number): string | null {
    if (stepIndex === 0) {
      if (formOptionsLoading || formOptionsError) return 'Wait for the client and product choices to finish loading.';
      if (!clientId || !productId) return 'Select both a client and a loan product before continuing.';
      if (!(Number(principalAmount) > 0)) return 'Enter a principal amount greater than zero.';
      if (!(Number(tenure) > 0) || !tenurePeriod) return 'Enter a tenure and select its period.';
      if (!(Number(interestRate) > 0) || !interestRatePeriod || !calcMethod) return 'Complete the interest terms before continuing.';
      if (!installmentStartDate) return 'Select an installment start date before continuing.';
    }
    if (stepIndex === 1) {
      if (!purpose.trim()) return 'Enter the loan purpose before continuing.';
      if (!economicSector) return 'Select an economic sector before continuing.';
    }
    if (stepIndex === 2) {
      if (!nomineeName.trim()) return 'Enter the next-of-kin full name before continuing.';
      if (!nomineeGender) return 'Select the next-of-kin gender before continuing.';
      if (!nomineeRelation) return 'Select the relationship to the member before continuing.';
      if (!nomineeDateOfBirth) return 'Select the next-of-kin date of birth before continuing.';
    }
    if (stepIndex === 3 && new Set(guarantors.map((guarantor) => guarantor.clientId)).size < 2) {
      return 'Add at least two different member guarantors before continuing.';
    }
    if (stepIndex === 4 && (!collateralOther || (collaterals.length === 0 && !collateralId))) {
      return 'Add and save at least one collateral before continuing.';
    }
    if (stepIndex === 5) {
      if (!paymentDestination) return 'Choose a payment destination before continuing.';
      if (paymentDestination === 'BANK') {
        if (!bankName || !bankAccountName.trim() || !bankAccountNumber.trim()) return 'Complete the bank, account name and account number.';
        if (!savedBankDestination || savedBankDestination.bankName !== bankName || savedBankDestination.accountName !== bankAccountName || savedBankDestination.accountNumber !== bankAccountNumber) {
          return 'Save the bank destination before continuing.';
        }
      }
      if (paymentDestination === 'MNO' && (!mnoProvider || !mnoWalletNumber.trim())) {
        return 'Select a mobile money provider and enter the wallet number.';
      }
    }
    if (stepIndex === 6 && loanDocuments.length === 0) return 'Upload and save at least one loan document before continuing.';
    if (stepIndex === 7 && !reviewConfirmed) return 'Review the application and confirm it before saving.';
    return null;
  }

  function advanceStep() {
    setFormError(null);
    const validationError = getStepValidationError(step);
    if (validationError) {
      setFormError(validationError);
      notify.error({ title: 'Complete required fields', message: validationError });
      return;
    }
    const activeStep = formContainerRef.current?.querySelectorAll<HTMLFieldSetElement>('fieldset')[0];
    const invalidField = activeStep?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input:invalid, select:invalid, textarea:invalid',
    );
    if (invalidField) {
      invalidField.focus();
      invalidField.reportValidity();
      return;
    }
    const nextStep = Math.min(step + 1, sections.length - 1);
    setMaxReachedStep((prev) => Math.max(prev, nextStep));
    setStep(nextStep);
  }

  function sectionUnlocked(index: number) {
    if (editId || index <= maxReachedStep) return true;
    for (let i = 0; i < index; i += 1) {
      if (getStepValidationError(i) !== null) return false;
    }
    return true;
  }

  function toggleSection(index: number) {
    if (!sectionUnlocked(index)) return;
    setFormError(null);
    setStep(index);
  }

  async function syncGuarantorsAndCollaterals(applicationId: string) {
    const headers = { 'Content-Type': 'application/json', ...(await csrfHeaders()) };
    if (editId) {
      const existingGuarantors = await fetch(`/api/access/loan-applications/${applicationId}/guarantors`, { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : [])).catch(() => []);
      for (const guarantor of existingGuarantors as Array<{ id: string }>) {
        await fetch(`/api/access/loan-applications/${applicationId}/guarantors/${guarantor.id}`, {
          method: 'DELETE', credentials: 'include', headers: await csrfHeaders(),
        }).catch(() => {});
      }
      const existingCollaterals = await fetch(`/api/access/loan-applications/${applicationId}/collaterals`, { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : [])).catch(() => []);
      if (!collateralOther) {
        for (const collateral of existingCollaterals as Array<{ id: string }>) {
          await fetch(`/api/access/loan-applications/${applicationId}/collaterals/${collateral.id}`, {
            method: 'DELETE', credentials: 'include', headers: await csrfHeaders(),
          }).catch(() => {});
        }
        setCollateralId('');
      }
    }
    for (const guarantor of guarantors) {
      await fetch(`/api/access/loan-applications/${applicationId}/guarantors`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          memberName: guarantor.memberName,
          memberId: guarantor.clientId,
          guarantorType: guarantor.guaranteeType,
          percentage: guarantor.guaranteeType === 'Percentage' ? Number(guarantor.value) : 0,
          blockedFundAmount: guarantor.guaranteeType === 'Amount' ? Number(guarantor.value) : 0,
          accountType: guarantor.accountType,
        }),
      }).catch(() => {});
    }
    if (collateralOther && collaterals.length > 0) {
      if (editId) {
        const existingCollaterals = await fetch(`/api/access/loan-applications/${applicationId}/collaterals`, { credentials: 'include' })
          .then((res) => (res.ok ? res.json() : [])).catch(() => []);
        for (const collateral of existingCollaterals as Array<{ id: string }>) {
          await fetch(`/api/access/loan-applications/${applicationId}/collaterals/${collateral.id}`, {
            method: 'DELETE', credentials: 'include', headers: await csrfHeaders(),
          }).catch(() => {});
        }
      }
      for (const c of collaterals) {
        const body = JSON.stringify({
          assetName: c.assetName,
          type: c.type,
          currentValuation: Number(c.currentValuation) || 0,
          blockAmount: Number(c.blockAmount) || 0,
          comment: c.comment || null,
          document: c.document || null,
        });
        const res = await fetch(`/api/access/loan-applications/${applicationId}/collaterals`, {
          method: 'POST', credentials: 'include', headers, body,
        }).catch(() => null);
        let targetId: string | undefined = c.id;
        if (res?.ok) {
          const created = await res.json().catch(() => ({}));
          targetId = created?.id ?? targetId;
        }
        if (c.documentFile && targetId) {
          const form = new FormData();
          form.append('file', c.documentFile);
          await fetch(`/api/access/loan-applications/${applicationId}/collaterals/${targetId}/document/upload`, {
            method: 'POST', credentials: 'include', headers: { ...(await csrfHeaders()) }, body: form,
          }).catch(() => null);
        } else if (!c.documentFile && c.documentFileName && c.id && targetId && editId) {
          try {
            const dl = await fetch(`/api/access/loan-applications/${applicationId}/collaterals/${c.id}/document/download`, { credentials: 'include' });
            if (dl.ok) {
              const blob = await dl.blob();
              const file = new File([blob], c.documentFileName, { type: blob.type || 'application/octet-stream' });
              const form = new FormData();
              form.append('file', file);
              await fetch(`/api/access/loan-applications/${applicationId}/collaterals/${targetId}/document/upload`, {
                method: 'POST', credentials: 'include', headers: { ...(await csrfHeaders()) }, body: form,
              }).catch(() => null);
            }
          } catch { /* ignore */ }
        }
      }
    }
  }

  async function loadWizardDocuments(applicationId: string) {
    const res = await fetch(`/api/access/loan-applications/${applicationId}/documents`, { credentials: 'include' }).catch(() => null);
    if (!res?.ok) return;
    const savedDocuments = await res.json() as Array<{ id?: string; documentType?: string; fileName?: string; comments?: string; uploadedAt?: string; contentType?: string | null; sha256?: string | null; version?: number | null }>;
    setLoanDocuments(Array.isArray(savedDocuments) ? savedDocuments.map((doc) => ({
      id: doc.id,
      documentType: doc.documentType ?? 'Document',
      fileName: doc.fileName ?? '',
      comments: doc.comments,
      uploadedAt: doc.uploadedAt,
      contentType: doc.contentType,
      sha256: doc.sha256,
      version: doc.version,
    })) : []);
  }

  async function uploadWizardDocument(file: File, documentType: string) {
    if (!editId) return;
    setDocumentBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('documentType', documentType);
      form.append('comments', '');
      const res = await fetch(`/api/access/loan-applications/${editId}/documents/upload`, {
        method: 'POST',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
        body: form,
      });
      if (!res.ok) throw new Error('Upload failed.');
      show('Document uploaded.', 'success');
      await loadWizardDocuments(editId);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setDocumentBusy(false);
    }
  }

  async function uploadPendingWizardDocuments(applicationId: string) {
    const pending = loanDocuments.filter((doc) => doc.file);
    if (pending.length === 0) return;
    setDocumentBusy(true);
    try {
      for (const doc of pending) {
        if (!doc.file) continue;
        const form = new FormData();
        form.append('file', doc.file);
        form.append('documentType', doc.documentType || 'Document');
        form.append('comments', doc.comments ?? '');
        await fetch(`/api/access/loan-applications/${applicationId}/documents/upload`, {
          method: 'POST',
          credentials: 'include',
          headers: { ...(await csrfHeaders()) },
          body: form,
        }).catch(() => null);
      }
    } finally {
      setDocumentBusy(false);
    }
  }

  function addWizardDocument() {
    if (!loanDocType) {
      show('Choose a document type first.', 'error');
      return;
    }
    if (!documentFile) {
      show('Choose a document file first.', 'error');
      return;
    }
    const documentType = loanDocType;
    if (editId) {
      void uploadWizardDocument(documentFile, documentType);
    } else {
      setLoanDocuments((prev) => [...prev, { documentType, fileName: documentFile.name, file: documentFile, uploadedAt: new Date().toISOString() }]);
    }
    setDocumentFile(null);
    setLoanDocType('');
    setDocumentInputKey((current) => current + 1);
  }

  async function removeWizardDocument(row: LoanDocumentRow) {
    if (!row.id || !editId) {
      setLoanDocuments((prev) => prev.filter((doc) => doc !== row));
      return;
    }
    const res = await fetch(`/api/access/loan-applications/${editId}/documents/${row.id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { ...(await csrfHeaders()) },
    }).catch(() => null);
    if (!res?.ok) {
      show('Could not delete the document.', 'error');
      return;
    }
    setLoanDocuments((prev) => prev.filter((doc) => doc.id !== row.id));
    show('Document deleted.', 'success');
  }

  function openWizardAttachment(itemId: string) {
    if (!editId) return;
    const savedDocuments = loanDocuments.flatMap((document) => document.id ? [{
      id: document.id,
      documentType: document.documentType,
      fileName: document.fileName,
      comments: document.comments,
      uploadedAt: document.uploadedAt,
      contentType: document.contentType,
      sha256: document.sha256,
      version: document.version,
    }] : []);
    const items = createLoanViewerItems(editId, savedDocuments, collaterals);
    if (items.length === 0) return;
    setViewerItems(items);
    setViewerInitialItemId(itemId);
    setViewerOpen(true);
  }

  function viewWizardDocument(doc: LoanDocumentRow) {
    if (!doc.id) return;
    openWizardAttachment(doc.id);
  }

  function viewWizardCollateralDocument(collateralId: string) {
    const collateral = collaterals.find((item) => item.id === collateralId);
    openWizardAttachment(`collateral-${collateralId}-version-${collateral?.documentVersion ?? 1}`);
  }

  async function downloadWizardCollateralDocument(collateralId: string, fileName: string) {
    if (!collateralId || !editId) return;
    try {
      const res = await fetch(`/api/access/loan-applications/${editId}/collaterals/${collateralId}/document/download?intent=download`, { credentials: 'include' });
      if (!res.ok) throw new Error('Download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  }

  async function downloadWizardDocument(row: LoanDocumentRow) {
    if (!row.id || !editId) return;
    try {
      const res = await fetch(`/api/access/loan-applications/${editId}/documents/${row.id}/download?intent=download`, { credentials: 'include' });
      if (!res.ok) throw new Error('Download failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = row.fileName || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      show(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  }

  async function handleSubmit() {
    const incompleteStep = sections.findIndex((_, index) => getStepValidationError(index) !== null);
    if (incompleteStep >= 0) {
      setStep(incompleteStep);
      const message = getStepValidationError(incompleteStep);
      setFormError(message);
      if (message) notify.error({ title: 'Complete required fields', message });
      return;
    }
    const ok = await notify.confirm({
      title: editId ? 'Update this loan application?' : 'Submit this loan application?',
      message: `Loan application for ${memberName || 'this member'}, TZS ${Number(principalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, ${productName || 'loan product'}.${editId ? '' : ' It will be sent for review.'}`,
    });
    if (!ok) return;
    setSaving(true);
    try {
      if (!clientId || !productId) {
        setFormError('Select both a client and a loan product before saving.');
        setSaving(false);
        return;
      }
      const body = {
        clientId,
        memberName,
        productId,
        productName,
        principalAmount: Number(principalAmount),
        tenure: Number(tenure),
        tenurePeriod,
        interestRate: Number(interestRate),
        interestRatePeriod,
        interestCalculationMethod: calcMethod,
        gracePeriod: Number(gracePeriod),
        interestOnGrace: interestOnGrace === 'True',
        installmentStartDate: installmentStartDate ? new Date(`${installmentStartDate}T00:00:00`).toISOString() : null,
        debtCapacity: debtCapacity ? Number(debtCapacity) : null,
        insiderRelationship,
        economicSector: economicSector || null,
        subEconomicSector: subEconomicSector || null,
        subSubEconomicSector: subSubEconomicSector || null,
        description: description || null,
        purpose: purpose || null,
        hasGuarantor: guarantors.length > 0,
        hasCollateral: collateralOther,
        disbursementPreference: paymentDestination === 'CASH' ? 'Cash at branch' : 'Bank or mobile money',
        nomineeName: nomineeName || null,
        nomineeGender: nomineeGender || null,
        nomineePhone: nomineePhone || null,
        nomineeEmail: nomineeEmail || null,
        nomineeDateOfBirth: nomineeDateOfBirth ? new Date(`${nomineeDateOfBirth}T00:00:00`).toISOString() : null,
        nomineeRelation: nomineeRelation || null,
        nomineeIdNumber: nomineeIdNumber || null,
        nomineePercentage: nomineePercentage ? Number(nomineePercentage) : null,
        paymentDestination,
        bankName: bankName || null,
        bankAccountName: bankAccountName || null,
        bankAccountNumber: bankAccountNumber || null,
        mnoProvider: mnoProvider || null,
        mnoWalletNumber: mnoWalletNumber || null,
        remarks: remarks || null,
      };
      const url = editId ? `/api/access/loan-applications/${editId}` : '/api/access/loan-applications';
      const method = editId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || (editId ? 'Failed to update application.' : 'Failed to create application.'));
      }
      const created = editId ? { id: editId } : await res.json();
      const applicationId = created.id;
      await syncGuarantorsAndCollaterals(applicationId);
      if (!editId) await uploadPendingWizardDocuments(applicationId);
      show(editId ? `Application ${applicationId} updated.` : 'Application created.', 'success');
      if (editId) {
        closeApplicationForm();
      } else {
        closeApplicationForm();
        void load();
      }
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to create application.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setMemberName(''); setClientId(''); setProductName(''); setProductId(''); setPrincipalAmount(''); setTenure('');
    setTenurePeriod('Months'); setInterestRate('3.5'); setInterestRatePeriod('Month');
    setCalcMethod('REDUCING_BALANCE_EQUAL_INSTALLMENT'); setGracePeriod('0'); setInterestOnGrace('False');
    setDebtCapacity(''); setInsiderRelationship('None'); setEconomicSector(''); setSubEconomicSector(''); setSubSubEconomicSector(''); setDescription(''); setPurpose('');
    setNomineeName(''); setNomineeGender(''); setNomineePhone(''); setNomineeEmail(''); setNomineeDateOfBirth(''); setNomineeRelation(''); setNomineeIdNumber(''); setNomineePercentage('');
    setPaymentDestination(''); setBankName(''); setBankAccountName(''); setBankAccountNumber(''); setSavedBankDestination(null);
    setMnoProvider(''); setMnoWalletNumber(''); setRemarks(''); setInstallmentStartDate('');
    setGuarantorMemberName(''); setGuarantorGuaranteeType('Percentage'); setGuarantorValue(''); setGuarantors([]); setAddingGuarantorType(null); setGuarantors([]); setAddingGuarantorType(null);
    setCollateralOther(false); setCollateralAssetName(''); setCollateralAssetType(''); setCollateralValuation('0'); setCollateralBlockAmount('0'); setCollateralComment(''); setCollateralDocument(''); setCollateralId(''); setCollateralDocumentFileName(''); setCollateralDocumentFile(null); setCollateralDocumentInputKey(0); setCollaterals([]);
    setLoanDocType('');
    setLoanDocuments([]);
    setDocumentFile(null);
    setDocumentInputKey(0);
    setDocumentBusy(false);
    setReviewConfirmed(false);
    setFormError(null);
    setStep(0);
    setMaxReachedStep(editId ? sections.length - 1 : 0);
  }

  async function changeApplicationStatus(application: LoanApplicationView, action: 'approve' | 'reject' | 'withdraw') {
    const ok = await notify.confirm({
      title: action === 'approve' ? 'Approve this loan application?' : action === 'reject' ? 'Reject this loan application?' : 'Withdraw this loan application?',
      message: `Loan application for ${application.memberName}, TZS ${application.loanAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, ${application.productName}. ${action === 'reject' || action === 'withdraw' ? 'This cannot be undone.' : ''}`,
      destructive: action === 'reject' || action === 'withdraw',
    });
    if (!ok) return;
    const response = await fetch(`/api/access/loan-applications/${application.id}/${action}`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...(await csrfHeaders()) },
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const fallback = action === 'approve' ? 'Failed to approve.' : action === 'reject' ? 'Failed to reject.' : 'Failed to withdraw.';
      const detail = err?.message || (response.status === 403 ? 'You do not have permission for this action.' : response.status === 409 ? 'This application is no longer in a state that allows this action.' : '');
      show(detail || fallback, 'error');
      return;
    }
    if (action === 'approve') {
      try {
        const refreshed = await apiGet<LoanApplicationView>("/api/access/loan-applications/" + application.id);
        const finalApproval = refreshed.status.trim().toUpperCase() === 'APPROVED';
        show(finalApproval
          ? (refreshed.linkedLoanAccountId ? 'Application approved and loan account created.' : 'Application approved.')
          : 'Review stage approved. Application moved to ' + refreshed.stage + '.', 'success');
      } catch {
        show('Review stage approved. Refresh the application to see its new stage.', 'success');
      }
    } else {
      show(action === 'reject' ? 'Application rejected.' : 'Application withdrawn.', 'success');
    }
    await load();
  }

  async function createLoanAccount(application: LoanApplicationView) {
    const response = await fetch(`/api/access/loan-applications/${application.id}/create-loan-account`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...(await csrfHeaders()) },
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      show(payload?.message || 'Could not create the loan account.', 'error');
      return;
    }
    show('Loan account created. Find it under Loans > New.', 'success');
    void load();
  }

  if (showForm || createMode || editId) {
    return (
      <>
        <section ref={formContainerRef} className="pw-page" aria-labelledby="loan-application-form-title" aria-busy={saving}>
          <header className="pw-header-card">
            <h1 id="loan-application-form-title" className="pw-header-title">
              <FileText size={22} className="pw-header-icon" aria-hidden="true" />
              <span>{editId ? 'Update Loan Application' : 'Create Loan Application'}</span>
            </h1>
            <button type="button" className="pw-back-btn" disabled={saving} onClick={closeApplicationForm}>
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Cancel</span>
            </button>
          </header>

          <div className="pw-card">
            {formOptionsLoading && <LoadingState label="Loading clients and loan products…" />}
            {formOptionsError && <ErrorState message={formOptionsError} onRetry={() => void loadFormOptions()} />}
            {formError && (
              <div className="pw-alert" role="alert">
                <span className="pw-alert-content">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>{formError}</span>
                </span>
                <button type="button" className="pw-alert-dismiss" aria-label="Dismiss error" onClick={() => setFormError(null)}>
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            )}

            <form id="loan-application-form" onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }}>
              <section className="pw-accordion" aria-label="Loan application sections">
                {/* 0: Details */}
                <section className={`pw-section${step === 0 ? ' is-open' : ''}`}>
                  <button type="button" className={`pw-section-trigger${step === 0 ? ' is-open' : ''}`} aria-expanded={step === 0} onClick={() => toggleSection(0)}>
                    <span className="pw-section-title-wrap">
                      {step !== 0 && getStepValidationError(0) === null && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                      <span>{sections[0]}</span>
                    </span>
                    <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                  </button>
                  {step === 0 && (
                    <fieldset className="pw-section-body pw-grid-3">
                      <legend>Details</legend>
                      <div className="pw-field">
                        <span>Client/Member <span className="required-marker" aria-hidden="true">*</span></span>
                        <PopupSelect
                          ariaLabel="Client or member"
                          value={clientId}
                          options={clientSelectOptions}
                          onChange={(value) => {
                            setClientId(value);
                            const client = clientOptions.find((option) => option.id === value);
                            setMemberName(client?.fullName ?? '');
                            setFormError(null);
                          }}
                          disabled={formOptionsLoading || formOptionsError !== null}
                          floatingMenu
                        />
                      </div>
                      <div className="pw-field">
                        <span>Product <span className="required-marker" aria-hidden="true">*</span></span>
                        <PopupSelect
                          ariaLabel="Loan product"
                          value={productId}
                          options={productSelectOptions}
                          onChange={(value) => {
                            const product = productOptions.find((option) => option.id === value);
                            setProductId(value);
                            setProductName(product?.name ?? '');
                            if (product) {
                              setInterestRate(String(product.interestRate ?? 3.5));
                              setGracePeriod(String(product.gracePeriod ?? 0));
                              setInterestOnGrace(product.interestOnGracePeriod ? 'True' : 'False');
                              setInterestRatePeriod(product.interestRatePeriod ?? 'Month');
                              const method = INTEREST_METHODS.find((option) => option.label.toLocaleLowerCase() === product.interestRateCalculationMethod?.toLocaleLowerCase());
                              if (method) setCalcMethod(method.value);
                              const period = TENURE_PERIODS.find((option) => option.value.toLocaleLowerCase() === product.tenureUnit?.toLocaleLowerCase());
                              if (period) setTenurePeriod(period.value);
                            }
                            setFormError(null);
                          }}
                          disabled={formOptionsLoading || formOptionsError !== null}
                          floatingMenu
                        />
                      </div>
                      <label className="pw-field">
                        <span className="required-label-text">Principal Amount (TZS) <span className="required-marker" aria-hidden="true">*</span></span>
                        <input type="number" min={selectedProduct?.minimumLoanAmount || undefined} max={selectedProduct?.maximumLoanAmount || undefined} placeholder="Enter principal amount" value={principalAmount} onChange={(e) => setPrincipalAmount(e.target.value)} required />
                      </label>
                      {hasProductLimits && selectedProduct && (
                        <p className="pw-hint">Product limits: TZS {selectedProduct.minimumLoanAmount.toLocaleString()}–{selectedProduct.maximumLoanAmount.toLocaleString()} · Tenure {selectedProduct.tenureMin}–{selectedProduct.tenureMax} {selectedProduct.tenureUnit.toLowerCase()}</p>
                      )}
                      <label className="pw-field">
                        <span className="required-label-text">Tenure <span className="required-marker" aria-hidden="true">*</span></span>
                        <input type="number" min={selectedProduct?.tenureMin || undefined} max={selectedProduct?.tenureMax || undefined} placeholder="Enter tenure" value={tenure} onChange={(e) => setTenure(e.target.value)} required />
                      </label>
                      <div className="pw-field">
                        <span>Tenure Period <span className="required-marker" aria-hidden="true">*</span></span>
                        <PopupSelect ariaLabel="Tenure period" value={tenurePeriod} options={TENURE_PERIODS} onChange={setTenurePeriod} disabled={!selectedProduct} floatingMenu />
                      </div>
                      <label className="pw-field">
                        <span className="required-label-text">Interest Rate (%) <span className="required-marker" aria-hidden="true">*</span></span>
                        <input type="number" step="0.1" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} readOnly={Boolean(selectedProduct)} required />
                      </label>
                      <div className="pw-field">
                        <span>Interest Rate Period</span>
                        <PopupSelect ariaLabel="Interest rate period" value={interestRatePeriod} options={INTEREST_RATE_PERIODS} onChange={setInterestRatePeriod} disabled floatingMenu />
                      </div>
                      <div className="pw-field">
                        <span>Interest Calculation Method</span>
                        <PopupSelect ariaLabel="Interest calculation method" value={calcMethod} options={INTEREST_METHODS} onChange={setCalcMethod} disabled floatingMenu />
                      </div>
                      <label className="pw-field">
                        <span>Grace Period</span>
                        <input type="number" value={gracePeriod} onChange={(e) => setGracePeriod(e.target.value)} readOnly={Boolean(selectedProduct)} />
                      </label>
                      <div className="pw-field">
                        <span>Installment Start Date <span className="required-marker" aria-hidden="true">*</span></span>
                        <DatePicker value={installmentStartDate} onChange={setInstallmentStartDate} ariaLabel="Installment start date" placeholder="Select a date" />
                      </div>
                      <div className="pw-field">
                        <span>Interest On Grace Period</span>
                        <PopupSelect
                          ariaLabel="Interest on grace period"
                          value={interestOnGrace}
                          options={[{ value: 'False', label: 'No' }, { value: 'True', label: 'Yes' }]}
                          onChange={setInterestOnGrace}
                          disabled={!selectedProduct}
                          floatingMenu
                        />
                      </div>

                      {Number(principalAmount) > 0 && Number(tenure) > 0 && (
                        <div className="pw-subcard">
                          <h3 className="pw-subcard-title">Repayment Schedule</h3>
                          <div className="pw-subtable-wrap">
                            <table className="pw-subtable">
                              <caption className="visually-hidden">Repayment schedule</caption>
                              <thead>
                                <tr>
                                  <th>#</th>
                                  <th>Due Date</th>
                                  <th>Principal (TZS)</th>
                                  <th>Interest (TZS)</th>
                                  <th>Amount (TZS)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {schedule.rows.map((r) => (
                                  <tr key={r.idx}>
                                    <td>{r.idx}</td>
                                    <td>{r.dueDate}</td>
                                    <td>{r.principal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                    <td>{r.interest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                    <td>{r.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                  </tr>
                                ))}
                                <tr className="is-total">
                                  <td>Total</td>
                                  <td>—</td>
                                  <td>{schedule.totalPrincipal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                  <td>{schedule.totalInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                  <td>{schedule.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                          <div className="pw-summary-strip">
                            <div className="pw-summary-item"><span className="pw-summary-label">Monthly payment</span><span className="pw-summary-value">{schedule.monthly.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Over {Number(tenure)} payments</span><span className="pw-summary-value">{schedule.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Total interest</span><span className="pw-summary-value">{schedule.totalInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Pay-off date</span><span className="pw-summary-value">{schedule.payOffDate}</span></div>
                          </div>
                        </div>
                      )}

                      <div className="pw-step-actions">
                        <button type="button" className="pw-next-btn" onClick={advanceStep}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                      </div>
                    </fieldset>
                  )}
                </section>

                {/* 1: Additional Details */}
                <section className={`pw-section${sectionUnlocked(1) ? '' : ' is-locked'}${step === 1 ? ' is-open' : ''}`}>
                  <button type="button" className={`pw-section-trigger${step === 1 ? ' is-open' : ''}`} disabled={!sectionUnlocked(1)} aria-expanded={step === 1} onClick={() => toggleSection(1)}>
                    <span className="pw-section-title-wrap">
                      {step !== 1 && getStepValidationError(1) === null && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                      <span>{sections[1]}</span>
                    </span>
                    <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                  </button>
                  {step === 1 && (
                    <fieldset className="pw-section-body pw-grid-3">
                      <legend>Additional Details</legend>
                      <label className="pw-field">
                        <span>Debt Capacity (TZS)</span>
                        <input type="number" value={debtCapacity} onChange={(e) => setDebtCapacity(e.target.value)} />
                      </label>
                      <div className="pw-field">
                        <span>Insider Relationship</span>
                        <PopupSelect ariaLabel="Insider relationship" value={insiderRelationship} options={INSIDER_RELATIONSHIPS.map((v) => ({ value: v, label: v }))} onChange={setInsiderRelationship} floatingMenu />
                      </div>
                      <div className="pw-field">
                        <span>Economic Sector <span className="required-marker" aria-hidden="true">*</span></span>
                        <PopupSelect ariaLabel="Economic sector" value={economicSector} options={ECONOMIC_SECTORS.map((v) => ({ value: v, label: v }))} onChange={(v) => { setEconomicSector(v); setSubEconomicSector(v); setSubSubEconomicSector(''); }} floatingMenu />
                      </div>
                      <div className="pw-field">
                        <span>Sub-Economic Sector</span>
                        <PopupSelect ariaLabel="Sub-economic sector" value={subEconomicSector} options={ECONOMIC_SECTORS.map((v) => ({ value: v, label: v }))} onChange={setSubEconomicSector} disabled={!economicSector} floatingMenu />
                      </div>
                      <div className="pw-field">
                        <span>Sub-Sub Economic Sector</span>
                        <PopupSelect ariaLabel="Sub-sub economic sector" value={subSubEconomicSector} options={[{ value: '', label: 'None' }]} onChange={setSubSubEconomicSector} disabled={!subEconomicSector} floatingMenu />
                      </div>
                      <label className="pw-field">
                        <span>Purpose <span className="required-marker" aria-hidden="true">*</span></span>
                        <input value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
                      </label>
                      <label className="pw-field pw-field-full">
                        <span>Description</span>
                        <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
                      </label>
                      <div className="pw-step-actions">
                        <button type="button" className="pw-next-btn" onClick={advanceStep}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                      </div>
                    </fieldset>
                  )}
                </section>

                {/* 2: Next of Kin */}
                <section className={`pw-section${sectionUnlocked(2) ? '' : ' is-locked'}${step === 2 ? ' is-open' : ''}`}>
                  <button type="button" className={`pw-section-trigger${step === 2 ? ' is-open' : ''}`} disabled={!sectionUnlocked(2)} aria-expanded={step === 2} onClick={() => toggleSection(2)}>
                    <span className="pw-section-title-wrap">
                      {step !== 2 && getStepValidationError(2) === null && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                      <span>{sections[2]}</span>
                    </span>
                    <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                  </button>
                  {step === 2 && (
                    <fieldset className="pw-section-body pw-grid-3">
                      <legend>Next of Kin</legend>
                      <label className="pw-field">
                        <span>Full Name <span className="required-marker" aria-hidden="true">*</span></span>
                        <input value={nomineeName} onChange={(e) => setNomineeName(e.target.value)} required />
                      </label>
                      <div className="pw-field">
                        <span>Gender <span className="required-marker" aria-hidden="true">*</span></span>
                        <PopupSelect ariaLabel="Gender" value={nomineeGender} options={[{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }, { value: 'Other', label: 'Other' }]} onChange={setNomineeGender} floatingMenu />
                      </div>
                      <div className="pw-field">
                        <span>Relationship <span className="required-marker" aria-hidden="true">*</span></span>
                        <PopupSelect ariaLabel="Relationship" value={nomineeRelation} options={NEXT_OF_KIN_RELATIONSHIPS.map((v) => ({ value: v, label: v }))} onChange={setNomineeRelation} floatingMenu />
                      </div>
                      <div className="pw-field">
                        <span>Date Of Birth <span className="required-marker" aria-hidden="true">*</span></span>
                        <DatePicker value={nomineeDateOfBirth} onChange={setNomineeDateOfBirth} ariaLabel="Date of birth" placeholder="Select a date" monthYearSelection />
                      </div>
                      <label className="pw-field">
                        <span>Phone Number</span>
                        <input value={nomineePhone} onChange={(e) => setNomineePhone(e.target.value)} />
                      </label>
                      <label className="pw-field">
                        <span>Email Address</span>
                        <input type="email" value={nomineeEmail} onChange={(e) => setNomineeEmail(e.target.value)} />
                      </label>
                      <label className="pw-field">
                        <span>ID Number</span>
                        <input value={nomineeIdNumber} onChange={(e) => setNomineeIdNumber(e.target.value)} />
                      </label>
                      <label className="pw-field">
                        <span>Nominee Percentage</span>
                        <input type="number" value={nomineePercentage} onChange={(e) => setNomineePercentage(e.target.value)} />
                      </label>
                      <div className="pw-step-actions">
                        <button type="button" className="pw-next-btn" onClick={advanceStep}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                      </div>
                    </fieldset>
                  )}
                </section>

                {/* 3: Guaranteed by Members */}
                <section className={`pw-section${sectionUnlocked(3) ? '' : ' is-locked'}${step === 3 ? ' is-open' : ''}`}>
                  <button type="button" className={`pw-section-trigger${step === 3 ? ' is-open' : ''}`} disabled={!sectionUnlocked(3)} aria-expanded={step === 3} onClick={() => toggleSection(3)}>
                    <span className="pw-section-title-wrap">
                      {step !== 3 && getStepValidationError(3) === null && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                      <span>{sections[3]}</span>
                    </span>
                    <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                  </button>
                  {step === 3 && (
                    <fieldset className="pw-section-body pw-grid-2">
                      <legend>Guaranteed by Members</legend>
                      {(['Savings', 'Shares'] as const).map((accountType) => {
                        const typeGuarantors = guarantors.filter((g) => g.accountType === accountType);
                        return (
                          <div key={accountType} className="pw-subcard">
                            <div className="pw-subcard-header">
                              <h3 className="pw-subcard-title">{accountType} Accounts</h3>
                              {addingGuarantorType !== accountType && (
                                <button type="button" className="pw-inline-btn" onClick={() => setAddingGuarantorType(accountType)}>
                                  <Plus size={14} aria-hidden="true" /> Add {accountType} guarantor
                                </button>
                              )}
                            </div>
                            {typeGuarantors.length === 0 ? (
                              <p className="pw-muted-note">No {accountType} member guarantors added.</p>
                            ) : (
                              <div className="pw-subtable-wrap">
                                <table className="pw-subtable">
                                  <caption className="visually-hidden">Member guarantors</caption>
                                  <thead>
                                    <tr>
                                      <th>Member Name</th>
                                      <th>Guarantee Type</th>
                                      <th>Value</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {typeGuarantors.map((g) => (
                                      <tr key={`${g.memberName}-${g.accountType}-${g.value}`}>
                                        <td>{g.memberName}</td>
                                        <td>{g.guaranteeType}</td>
                                        <td>{g.guaranteeType === 'Percentage' ? `${g.value}%` : g.value}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                            {addingGuarantorType === accountType && (
                              <div className="pw-grid-3">
                                <div className="pw-field">
                                  <span>Member Name <span className="required-marker" aria-hidden="true">*</span></span>
                                  <PopupSelect ariaLabel="Guarantor member" value={guarantorMemberName} options={[{ value: '', label: 'Select a client' }, ...clientOptions.map((c) => ({ value: c.id, label: c.fullName }))]} onChange={setGuarantorMemberName} floatingMenu />
                                </div>
                                <div className="pw-field">
                                  <span>Guarantee Type <span className="required-marker" aria-hidden="true">*</span></span>
                                  <PopupSelect ariaLabel="Guarantee type" value={guarantorGuaranteeType} options={[{ value: 'Percentage', label: 'Percentage' }, { value: 'Amount', label: 'Amount' }]} onChange={setGuarantorGuaranteeType} floatingMenu />
                                </div>
                                <label className="pw-field">
                                  <span>Value <span className="required-marker" aria-hidden="true">*</span></span>
                                  <input type="number" value={guarantorValue} onChange={(e) => setGuarantorValue(e.target.value)} />
                                </label>
                                <div className="pw-inline-actions">
                                  <button
                                    type="button"
                                    className="pw-inline-btn"
                                    onClick={() => {
                                      const client = clientOptions.find((c) => c.id === guarantorMemberName);
                                      if (!client || !guarantorValue) return;
                                      setGuarantors((prev) => [...prev, { memberName: client.fullName, clientId: client.id, guaranteeType: guarantorGuaranteeType, value: guarantorValue, accountType }]);
                                      setGuarantorMemberName(''); setGuarantorValue(''); setAddingGuarantorType(null);
                                    }}
                                  >
                                    <Save size={14} aria-hidden="true" /> Save
                                  </button>
                                  <button type="button" className="pw-inline-btn" onClick={() => setAddingGuarantorType(null)}>Cancel</button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {new Set(guarantors.map((guarantor) => guarantor.clientId)).size < 2 && (
                        <p className="pw-hint">Minimum 2 different member guarantors required before proceeding.</p>
                      )}
                      <div className="pw-step-actions">
                        <button type="button" className="pw-next-btn" onClick={advanceStep}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                      </div>
                    </fieldset>
                  )}
                </section>

                {/* 4: Collaterals */}
                <section className={`pw-section${sectionUnlocked(4) ? '' : ' is-locked'}${step === 4 ? ' is-open' : ''}`}>
                  <button type="button" className={`pw-section-trigger${step === 4 ? ' is-open' : ''}`} disabled={!sectionUnlocked(4)} aria-expanded={step === 4} onClick={() => toggleSection(4)}>
                    <span className="pw-section-title-wrap">
                      {step !== 4 && getStepValidationError(4) === null && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                      <span>{sections[4]}</span>
                    </span>
                    <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                  </button>
                  {step === 4 && (
                    <fieldset className="pw-section-body pw-grid-3">
                      <legend>Collaterals</legend>
                      <label className="pw-checkbox-field">
                        <input type="checkbox" checked={collateralOther} onChange={(e) => setCollateralOther(e.target.checked)} />
                        <span>Add collateral details</span>
                      </label>
                      {collateralOther && (
                        <>
                          <label className="pw-field">
                            <span>Asset Name <span className="required-marker" aria-hidden="true">*</span></span>
                            <input value={collateralAssetName} onChange={(e) => setCollateralAssetName(e.target.value)} />
                          </label>
                          <label className="pw-field">
                            <span>Asset Type <span className="required-marker" aria-hidden="true">*</span></span>
                            <input value={collateralAssetType} onChange={(e) => setCollateralAssetType(e.target.value)} />
                          </label>
                          <label className="pw-field">
                            <span>Current Valuation <span className="required-marker" aria-hidden="true">*</span></span>
                            <input type="number" value={collateralValuation} onChange={(e) => setCollateralValuation(e.target.value)} />
                          </label>
                          <label className="pw-field">
                            <span>Block Amount <span className="required-marker" aria-hidden="true">*</span></span>
                            <input type="number" value={collateralBlockAmount} onChange={(e) => setCollateralBlockAmount(e.target.value)} />
                          </label>
                          <label className="pw-field">
                            <span>Comment <span className="required-marker" aria-hidden="true">*</span></span>
                            <input value={collateralComment} onChange={(e) => setCollateralComment(e.target.value)} />
                          </label>
                          <label className="pw-field">
                            <span>Document</span>
                            <input key={collateralDocumentInputKey} type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.xls,.xlsx,.csv,.tsv,.txt,application/pdf,image/png,image/jpeg,image/gif,image/webp,application/msword,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain" onChange={(e) => setCollateralDocumentFile(e.target.files?.[0] ?? null)} />
                          </label>
                          {collateralDocumentFileName && collateralId && (
                            <div className="pw-field-full">
                              <a href={`/api/access/loan-applications/${editId}/collaterals/${collateralId}/document/download`} target="_blank" rel="noreferrer">
                                Download current document: {collateralDocumentFileName}
                              </a>
                            </div>
                          )}
                          {collateralDocumentFile && <p className="pw-muted-note">Selected: {collateralDocumentFile.name}</p>}
                          <div className="pw-inline-actions">
                            <button
                              type="button"
                              className="pw-inline-btn"
                              onClick={() => {
                                if (!collateralAssetName.trim() || !collateralAssetType.trim() || !collateralValuation.trim() || !collateralBlockAmount.trim() || !collateralComment.trim()) {
                                  show('Complete the collateral name, type, valuation, block amount and comment.', 'error');
                                  return;
                                }
                                setCollaterals((prev) => [...prev, {
                                  assetName: collateralAssetName,
                                  type: collateralAssetType,
                                  currentValuation: collateralValuation,
                                  blockAmount: collateralBlockAmount,
                                  comment: collateralComment,
                                  document: collateralDocument,
                                  documentFileName: collateralDocumentFile ? collateralDocumentFile.name : collateralDocumentFileName,
                                  documentFile: collateralDocumentFile,
                                }]);
                                setCollateralAssetName(''); setCollateralAssetType(''); setCollateralValuation('0'); setCollateralBlockAmount('0'); setCollateralComment(''); setCollateralDocument(''); setCollateralDocumentFile(null); setCollateralDocumentInputKey((k) => k + 1);
                                show('Collateral saved.', 'success');
                              }}
                            >
                              <Plus size={14} aria-hidden="true" /> Save collateral
                            </button>
                          </div>
                        </>
                      )}
                      {collaterals.length > 0 && (
                        <div className="pw-subcard">
                          <h3 className="pw-subcard-title">Added Collaterals</h3>
                          <div className="pw-subtable-wrap">
                            <table className="pw-subtable">
                              <caption className="visually-hidden">Added collaterals</caption>
                              <thead>
                                <tr>
                                  <th>Asset Name</th>
                                  <th>Type</th>
                                  <th>Valuation</th>
                                  <th>Document</th>
                                  <th>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {collaterals.map((c, index) => (
                                  <tr key={c.id ?? `${c.assetName}-${index}`}>
                                    <td>{c.assetName}</td>
                                    <td>{c.type}</td>
                                    <td>{Number(c.currentValuation).toLocaleString()}</td>
                                    <td>{c.documentFileName || c.document || 'N/A'}</td>
                                    <td>
                                      <RowActionsMenu ariaLabel="Collateral actions" items={[
                                        ...(c.id ? [
                                          { ariaLabel: 'View', label: 'View', onSelect: () => { if (c.id) viewWizardCollateralDocument(c.id); } },
                                          { ariaLabel: 'Download', label: 'Download', onSelect: () => { if (editId && c.id) void downloadWizardCollateralDocument(c.id, c.documentFileName || c.document || 'document'); } },
                                        ] : []),
                                        { ariaLabel: 'Remove', label: 'Remove', onSelect: () => setCollaterals((prev) => prev.filter((_, i) => i !== index)) },
                                      ]} />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                      <div className="pw-step-actions">
                        <button type="button" className="pw-next-btn" onClick={advanceStep}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                      </div>
                    </fieldset>
                  )}
                </section>

                {/* 5: Payment Destination */}
                <section className={`pw-section${sectionUnlocked(5) ? '' : ' is-locked'}${step === 5 ? ' is-open' : ''}`}>
                  <button type="button" className={`pw-section-trigger${step === 5 ? ' is-open' : ''}`} disabled={!sectionUnlocked(5)} aria-expanded={step === 5} onClick={() => toggleSection(5)}>
                    <span className="pw-section-title-wrap">
                      {step !== 5 && getStepValidationError(5) === null && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                      <span>{sections[5]}</span>
                    </span>
                    <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                  </button>
                  {step === 5 && (
                    <fieldset className="pw-section-body pw-grid-3">
                      <legend>Payment Destination</legend>
                      <div className="pw-field">
                        <span>Destination <span className="required-marker" aria-hidden="true">*</span></span>
                        <PopupSelect
                          ariaLabel="Payment destination"
                          value={paymentDestination}
                          options={[
                            { value: '', label: 'Select a destination' },
                            { value: 'CASH', label: 'Cash at branch' },
                            { value: 'BANK', label: 'Bank transfer' },
                            { value: 'MNO', label: 'Mobile money' },
                          ]}
                          onChange={setPaymentDestination}
                          floatingMenu
                        />
                      </div>
                      {paymentDestination === 'BANK' && (
                        <>
                          <div className="pw-field">
                            <span>Bank <span className="required-marker" aria-hidden="true">*</span></span>
                            <PopupSelect ariaLabel="Bank" value={bankName} options={bankNames.map((b) => ({ value: b, label: b }))} onChange={setBankName} floatingMenu />
                          </div>
                          <label className="pw-field">
                            <span>Account Name <span className="required-marker" aria-hidden="true">*</span></span>
                            <input value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} required />
                          </label>
                          <label className="pw-field">
                            <span>Account Number <span className="required-marker" aria-hidden="true">*</span></span>
                            <input value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} required />
                          </label>
                          <div className="pw-inline-actions">
                            <button
                              type="button"
                              className="pw-inline-btn"
                              disabled={!bankName || !bankAccountName || !bankAccountNumber}
                              onClick={() => {
                                if (bankName && bankAccountName && bankAccountNumber) setSavedBankDestination({ bankName, accountName: bankAccountName, accountNumber: bankAccountNumber });
                                else show('Enter bank, account name and account number first.', 'error');
                              }}
                            >
                              <Save size={14} aria-hidden="true" /> Save
                            </button>
                          </div>
                          {savedBankDestination && (
                            <div className="pw-subcard">
                              <h3 className="pw-subcard-title">Saved Bank Destination</h3>
                              <div className="pw-subtable-wrap">
                                <table className="pw-subtable">
                                  <caption className="visually-hidden">Saved bank destination</caption>
                                  <thead><tr><th>Bank</th><th>Account Name</th><th>Account Number</th></tr></thead>
                                  <tbody>
                                    <tr>
                                      <td>{savedBankDestination.bankName}</td>
                                      <td>{savedBankDestination.accountName}</td>
                                      <td>{savedBankDestination.accountNumber}</td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                      {paymentDestination === 'MNO' && (
                        <>
                          <div className="pw-field">
                            <span>MNO <span className="required-marker" aria-hidden="true">*</span></span>
                            <PopupSelect ariaLabel="MNO provider" value={mnoProvider} options={MNO_PROVIDERS.map((v) => ({ value: v, label: v }))} onChange={setMnoProvider} floatingMenu />
                          </div>
                          <label className="pw-field">
                            <span>Wallet Number <span className="required-marker" aria-hidden="true">*</span></span>
                            <input value={mnoWalletNumber} onChange={(e) => setMnoWalletNumber(e.target.value)} required />
                          </label>
                        </>
                      )}
                      <div className="pw-step-actions">
                        <button type="button" className="pw-next-btn" onClick={advanceStep}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                      </div>
                    </fieldset>
                  )}
                </section>

                {/* 6: Loan Documents */}
                <section className={`pw-section${sectionUnlocked(6) ? '' : ' is-locked'}${step === 6 ? ' is-open' : ''}`}>
                  <button type="button" className={`pw-section-trigger${step === 6 ? ' is-open' : ''}`} disabled={!sectionUnlocked(6)} aria-expanded={step === 6} onClick={() => toggleSection(6)}>
                    <span className="pw-section-title-wrap">
                      {step !== 6 && getStepValidationError(6) === null && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                      <span>{sections[6]}</span>
                    </span>
                    <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                  </button>
                  {step === 6 && (
                    <fieldset className="pw-section-body pw-grid-2">
                      <legend>Loan Documents</legend>
                      <div className="pw-field">
                        <span>Document Type <span className="required-marker" aria-hidden="true">*</span></span>
                        <PopupSelect ariaLabel="Document type" value={loanDocType} options={[{ value: 'Affidavit', label: 'Affidavit' }, { value: 'Bank Statement', label: 'Bank Statement' }, { value: 'National ID', label: 'National ID' }, { value: 'Nida Id', label: 'Nida Id' }, { value: 'Passport', label: 'Passport' }, { value: 'Others', label: 'Others' }]} onChange={setLoanDocType} floatingMenu />
                      </div>
                      <label className="pw-field">
                        <span>Document File <span className="required-marker" aria-hidden="true">*</span></span>
                        <input key={documentInputKey} type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.xls,.xlsx,.csv,.tsv,.txt,application/pdf,image/png,image/jpeg,image/gif,image/webp,application/msword,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain" onChange={(e) => setDocumentFile(e.target.files?.[0] ?? null)} />
                      </label>
                      <div className="pw-inline-actions">
                        <button type="button" className="pw-inline-btn" onClick={addWizardDocument} disabled={documentBusy || !documentFile}>
                          <Save size={14} aria-hidden="true" /> {documentBusy ? 'Uploading…' : 'Save'}
                        </button>
                      </div>
                      <div className="pw-subcard">
                        <h3 className="pw-subcard-title">Uploaded Documents</h3>
                        {loanDocuments.length === 0 ? (
                          <p className="pw-muted-note">No documents added.</p>
                        ) : (
                          <div className="pw-subtable-wrap">
                            <table className="pw-subtable">
                              <caption className="visually-hidden">Loan application documents</caption>
                              <thead><tr><th>Document Type</th><th>File Name</th><th>Uploaded At</th><th>Actions</th></tr></thead>
                              <tbody>
                                {loanDocuments.map((doc, index) => (
                                  <tr key={doc.id ?? `${doc.fileName}-${index}`}>
                                    <td>{doc.documentType}</td>
                                    <td>{doc.fileName}</td>
                                    <td>{doc.uploadedAt ? formatDate(doc.uploadedAt) : 'Not uploaded yet'}</td>
                                    <td>
                                      <RowActionsMenu ariaLabel="Document actions" items={[
                                        ...(doc.id ? [
                                          { ariaLabel: 'View', label: 'View', onSelect: () => void viewWizardDocument(doc) },
                                          { ariaLabel: 'Download', label: 'Download', onSelect: () => void downloadWizardDocument(doc) },
                                        ] : []),
                                        { ariaLabel: 'Remove', label: 'Remove', onSelect: () => void removeWizardDocument(doc) },
                                      ]} />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                      <div className="pw-step-actions">
                        <button type="button" className="pw-next-btn" onClick={advanceStep}>Next <ArrowRight size={15} aria-hidden="true" /></button>
                      </div>
                    </fieldset>
                  )}
                </section>

                {/* 7: Review and Notes */}
                <section className={`pw-section${sectionUnlocked(7) ? '' : ' is-locked'}${step === 7 ? ' is-open' : ''}`}>
                  <button type="button" className={`pw-section-trigger${step === 7 ? ' is-open' : ''}`} disabled={!sectionUnlocked(7)} aria-expanded={step === 7} onClick={() => toggleSection(7)}>
                    <span className="pw-section-title-wrap">
                      {step !== 7 && getStepValidationError(7) === null && <CheckCircle2 size={16} className="pw-step-check" aria-hidden="true" />}
                      <span>{sections[7]}</span>
                    </span>
                    <ChevronDown size={18} className="pw-section-chevron" aria-hidden="true" />
                  </button>
                  {step === 7 && (
                    <fieldset className="pw-section-body pw-grid-2">
                      <legend>Review and Notes</legend>
                      {Number(principalAmount) > 0 && Number(tenure) > 0 && (
                        <div className="pw-subcard">
                          <h3 className="pw-subcard-title">Loan Summary</h3>
                          <div className="pw-summary-strip">
                            <div className="pw-summary-item"><span className="pw-summary-label">Principal</span><span className="pw-summary-value">TZS {Number(principalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Tenure</span><span className="pw-summary-value">{tenure} {tenurePeriod}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Interest rate</span><span className="pw-summary-value">{interestRate}% / {interestRatePeriod}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Monthly payment</span><span className="pw-summary-value">{schedule.monthly.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Total interest</span><span className="pw-summary-value">{schedule.totalInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Total amount</span><span className="pw-summary-value">{schedule.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                            <div className="pw-summary-item"><span className="pw-summary-label">Pay-off date</span><span className="pw-summary-value">{schedule.payOffDate}</span></div>
                          </div>
                        </div>
                      )}
                      <label className="pw-field pw-field-full">
                        <span>Application Notes</span>
                        <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} />
                      </label>
                      <label className="pw-checkbox-field">
                        <input type="checkbox" checked={reviewConfirmed} onChange={(event) => setReviewConfirmed(event.target.checked)} aria-required="true" />
                        <span>I reviewed the application details and confirm this draft is complete.</span>
                      </label>
                    </fieldset>
                  )}
                </section>
              </section>

              <footer className="pw-footer">
                <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={closeApplicationForm}>Cancel</ActionButton>
                <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0 || saving} onClick={() => setStep((s) => Math.max(s - 1, 0))}>Back</ActionButton>
                <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving || formOptionsLoading || formOptionsError !== null}>
                  {saving ? <><span className="ui-spinner ui-spinner--inline" aria-hidden="true" /> {editId ? 'Updating…' : 'Saving…'}</> : (editId ? 'Update application' : 'Save application')}
                </ActionButton>
              </footer>
            </form>
          </div>
        </section>
        {viewerOpen && (
          <RecordViewer
            items={viewerItems}
            initialItemId={viewerInitialItemId}
            onClose={() => setViewerOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <FileText size={20} aria-hidden="true" className="loans-title-icon" />
            Loan Applications
          </h1>
        </div>
        <ActionButton type="button" icon={<Plus />} className="button-secondary accounts-outline-action" onClick={openApplicationForm}>New Loan Application</ActionButton>
      </div>
      <section className="shell-panel" aria-label="Loan applications">
        <div className="loan-applications-toolbar">
          <div className="loan-applications-tabs" role="tablist" aria-label="Application status">
            {(['pending', 'approved', 'all'] as const).map((t) => {
              const label = t === 'pending' ? 'Pending' : t === 'approved' ? 'Approved' : 'All';
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  className={tab === t ? 'is-active' : ''}
                  onClick={() => { setTab(t); setPage(1); }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search-loan-applications" aria-label="Search loan applications" value={search} placeholder="Search" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            </span>
          </label>
          <PopupSelect
            ariaLabel="Product filter"
            label="Product"
            value={productFilter}
            options={[{ value: '', label: 'All products' }, ...products.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setProductFilter(value); setPage(1); }}
            floatingMenu
          />
          <PopupSelect
            ariaLabel="Loan officer filter"
            label="Loan officer"
            value={officerFilter}
            options={[{ value: '', label: 'All officers' }, ...officers.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setOfficerFilter(value); setPage(1); }}
            floatingMenu
          />
          <PopupSelect
            ariaLabel="Stage filter"
            label="Stage"
            value={stageFilter}
            options={[{ value: '', label: 'All stages' }, ...stages.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setStageFilter(value); setPage(1); }}
            floatingMenu
          />
          <div className="accounts-filter-actions">
          <button type="button" className="button-secondary" onClick={() => { setSearch(''); setProductFilter(''); setOfficerFilter(''); setStageFilter(''); setPage(1); }}>
            Clear filters
          </button>
          <button
            type="button"
            className="button-secondary accounts-columns-toggle"
            onClick={() => setShowColumnMenu((v) => !v)}
            aria-label="Show or hide columns"
            title="Columns"
            aria-expanded={showColumnMenu}
            aria-controls="loan-application-columns"
          >
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="loan-application-columns">
          {ALL_COLUMNS.map((column) => (
            <label key={column} className="clients-column-option">
              <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
              {column}
            </label>
          ))}
        </ColumnVisibilityMenu>

        {forbidden ? (
          <ForbiddenState message="Your role cannot view loan applications." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading loan applications…" />
        ) : (
          <>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
              <caption className="visually-hidden">Loan applications</caption>
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {colVisible('Application number') && <th scope="col">Application number</th>}
                    {colVisible('Member name') && <th scope="col">Member name</th>}
                    {colVisible('Product') && <th scope="col">Product</th>}
                    {colVisible('Loan officer') && <th scope="col">Loan officer</th>}
                    {colVisible('Stage') && <th scope="col">Stage</th>}
                    {colVisible('Status') && <th scope="col">Status</th>}
                    {colVisible('Tenure') && <th scope="col">Tenure</th>}
                    {colVisible('Tenure period') && <th scope="col">Tenure period</th>}
                    {colVisible('Created date') && <th scope="col">Created date</th>}
                    {colVisible('Loan amount') && <th scope="col">Loan amount</th>}
                    {colVisible('Actions') && <th scope="col">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((a, index) => {
                    const actions: RowAction[] = a.status === 'Pending' ? [
                      ...(a.stage.trim().toUpperCase() === 'KYC & DOCUMENTATION' ? [
                        { ariaLabel: `Edit loan application ${a.memberName}`, label: 'Edit', onSelect: () => { navigate(`/account/loan-application/edit/${a.id}`); } },
                      ] : []),
                      { ariaLabel: `Approve loan application ${a.memberName}`, label: 'Approve', onSelect: () => { void changeApplicationStatus(a, 'approve'); } },
                      { ariaLabel: `Reject loan application ${a.memberName}`, label: 'Reject', onSelect: () => { void changeApplicationStatus(a, 'reject'); }, danger: true },
                      { ariaLabel: `Withdraw loan application ${a.memberName}`, label: 'Withdraw', onSelect: () => { void changeApplicationStatus(a, 'withdraw'); }, danger: true },
                    ] : a.status.trim().toLocaleUpperCase() === 'APPROVED' && !a.linkedLoanAccountId ? [
                      { ariaLabel: `Create loan account for ${a.memberName}`, label: 'Create loan account', onSelect: () => { void createLoanAccount(a); } },
                    ] : [];
                    return (
                    <tr
                      key={a.id}
                      className="client-row-clickable"
                      tabIndex={0}
                      aria-label={`Open loan application for ${a.memberName}`}
                      onClick={(event) => { event.stopPropagation(); setDetailId(a.id); }}
                      onKeyDown={(event) => {
                        const fromAction = event.target instanceof HTMLElement && Boolean(event.target.closest('button'));
                        if (!fromAction && (event.key === 'Enter' || event.key === ' ')) {
                          event.preventDefault();
                          setDetailId(a.id);
                        }
                      }}
                    >
                      <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                      {colVisible('Application number') && <td>{a.applicationNumber || '—'}</td>}
                      {colVisible('Member name') && (
                        <td>
                          <span className="loan-person-cell">
                            <span className="loan-avatar-badge" style={{ background: loanAvatarColor(a.memberName) }} aria-hidden="true">{loanInitials(a.memberName)}</span>
                            <span>{a.memberName}</span>
                          </span>
                        </td>
                      )}
                      {colVisible('Product') && <td>{a.productName}</td>}
                      {colVisible('Loan officer') && (
                        <td>
                          {a.loanOfficerName?.trim() ? (
                            <span className="loan-person-cell">
                              <span className="loan-avatar-badge" style={{ background: loanAvatarColor(a.loanOfficerName) }} aria-hidden="true">{loanInitials(a.loanOfficerName)}</span>
                              <span>{a.loanOfficerName}</span>
                            </span>
                          ) : '—'}
                        </td>
                      )}
                      {colVisible('Stage') && <td>{a.stage}</td>}
                      {colVisible('Status') && <td><span className={`loan-status-pill ${loanAppStatusClass(a.status)}`}>{a.status}</span></td>}
                      {colVisible('Tenure') && <td>{a.tenure}</td>}
                      {colVisible('Tenure period') && <td>{a.tenurePeriod}</td>}
                      {colVisible('Created date') && <td>{a.createdDate ? formatDate(a.createdDate) : '—'}</td>}
                      {colVisible('Loan amount') && <td className="loan-money-cell">{`TZS ${a.loanAmount?.toLocaleString() ?? '0'}`}</td>}
                      {colVisible('Actions') && (
                        <td>
                          {actions.length > 0 ? (
                            <RowActionsMenu ariaLabel={`Actions for loan application ${a.memberName}`} items={actions} />
                          ) : (
                            <span aria-hidden="true">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                  })}
                </tbody>
              </table>
              {visibleRows.length === 0 && (
                <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                  <p className="clients-state" role="status" style={{ textAlign: 'center' }}>No loan applications match the filters.</p>
                </div>
              )}
            </div>
            {pagination}
          </>
        )}
      </section>

      {detailId && <LoanApplicationEditPage applicationId={detailId} onClose={() => setDetailId(null)} />}
      {viewerOpen && (
        <RecordViewer
          items={viewerItems}
          initialItemId={viewerInitialItemId}
          onClose={() => setViewerOpen(false)}
        />
      )}
    </>
  );
}
