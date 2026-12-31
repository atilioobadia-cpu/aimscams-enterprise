import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { apiGet, isApiError } from '../api/client';
import { DatePicker } from '../ui/DatePicker';
import { ArrowLeft, ArrowRight, Plus, Save, Search, X, ClipboardList, FileText, Users, ShieldCheck, Landmark, WalletCards, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { usePagedRows } from '../ui/Pagination';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { closeDialogWithMotion } from '../ui/dialogMotion';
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

const sections = ['Application details', 'Additional details', 'Next of kin', 'Guaranteed by members', 'Collaterals', 'Payment destination', 'Loan documents', 'Review and notes'];
const sectionIcons = [ClipboardList, FileText, Users, ShieldCheck, Landmark, WalletCards, Upload, CheckCircle2];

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

type LoanApplicationsPageProps = { editId?: string };

export default function LoanApplicationsPage({ editId }: LoanApplicationsPageProps = {}) {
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
  const [showForm, setShowForm] = useState(false);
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
  const dialogRef = useRef<HTMLDialogElement>(null);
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

  useEffect(() => {
    if (showForm && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [showForm]);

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
        setShowForm(true);
        void loadFormOptions();
      } catch { /* ignore */ }
    })();
  }, [editId, loadFormOptions]);

  // dialog replaced by overlay div; no showModal needed

  function openApplicationForm() {
    resetForm();
    setShowForm(true);
    setFormOptionsError(null);
    setFormError(null);
    void loadFormOptions();
  }

  function closeApplicationForm() {
    optionsControllerRef.current?.abort();
    closeDialogWithMotion(dialogRef.current, () => {
      setShowForm(false);
      resetForm();
    });
    if (editId) navigate('/account/loan-application');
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
      return;
    }
    const activeStep = dialogRef.current?.querySelectorAll<HTMLFieldSetElement>('fieldset')[step];
    const invalidField = activeStep?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input:invalid, select:invalid, textarea:invalid',
    );
    if (invalidField) {
      invalidField.focus();
      invalidField.reportValidity();
      return;
    }
    setTimeout(() => setStep((current) => Math.min(current + 1, sections.length - 1)), 0);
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
      setFormError(getStepValidationError(incompleteStep));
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

      {showForm && (
        <dialog
          ref={dialogRef}
          className="loan-application-dialog"
          aria-labelledby="loan-application-form-title"
          onCancel={(event) => { event.preventDefault(); closeApplicationForm(); }}
        >
          <div className="loan-application-header">
            <h2 id="loan-application-form-title" title={editId ? 'Update Loan Application' : 'Create Loan Application'}>{editId ? 'Update Loan Application' : 'Create Loan Application'}</h2>
            <button type="button" className="loan-application-close" onClick={closeApplicationForm} aria-label="Close" title="Close"><X size={16} aria-hidden="true" /></button>
          </div>
          <div className="loan-application-body">
            <div className="loan-wizard-stepper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)', padding: 'var(--space-2) 0', marginBottom: 'var(--space-2)' }}>
              {sections.map((s, i) => (
                <div key={s} className="loan-wizard-step" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
                  {i > 0 && <div style={{ position: 'absolute', top: '12px', right: '50%', left: '-50%', height: '2px', background: 'var(--color-border)', zIndex: 0 }} />}
                  <div style={{
                    width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: `2px solid ${i === step ? 'var(--color-blue, #006da3)' : i < step ? '#16a34a' : 'var(--color-border)'}`,
                    background: i < step ? '#16a34a' : 'var(--color-surface)',
                    color: i < step ? '#fff' : 'var(--color-text-muted)',
                    fontWeight: 700, fontSize: '11px', zIndex: 1, position: 'relative',
                  }}>
                    {i < step ? <CheckCircle2 size={14} aria-hidden="true" /> : (() => { const Icon = sectionIcons[i]; return <Icon size={14} aria-hidden="true" />; })()}
                  </div>
                  <div style={{ marginTop: '4px', fontSize: '11px', textAlign: 'center', fontWeight: i === step ? 700 : 420, color: i === step ? 'var(--color-blue, #006da3)' : 'var(--color-text-muted)' }}>
                    {s} <span className="required-marker" aria-hidden="true">*</span>
                  </div>
                </div>
              ))}
            </div>
            <form id="loan-application-form" onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }}>
              <fieldset className="loan-application-fields" hidden={step !== 0}>
                <legend>Application details <span className="required-marker" aria-hidden="true">*</span></legend>
                <div className="loan-application-field"><span>Client/Member <span className="required-marker" aria-hidden="true">*</span></span>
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
                <div className="loan-application-field"><span>Product <span className="required-marker" aria-hidden="true">*</span></span>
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
                {hasProductLimits && selectedProduct && <p className="loan-application-product-hint">Product limits: TZS {selectedProduct.minimumLoanAmount.toLocaleString()}-{selectedProduct.maximumLoanAmount.toLocaleString()} | {selectedProduct.tenureMin}-{selectedProduct.tenureMax} {selectedProduct.tenureUnit.toLowerCase()}</p>}
                <label><span className="required-label-text">Principal Amount (TZS) <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min={selectedProduct?.minimumLoanAmount || undefined} max={selectedProduct?.maximumLoanAmount || undefined} value={principalAmount} onChange={(e) => setPrincipalAmount(e.target.value)} required /></label>
                <label><span className="required-label-text">Tenure <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min={selectedProduct?.tenureMin || undefined} max={selectedProduct?.tenureMax || undefined} value={tenure} onChange={(e) => setTenure(e.target.value)} required /></label>
                <div className="loan-application-field"><span>Tenure period <span className="required-marker" aria-hidden="true">*</span></span>
                  <PopupSelect ariaLabel="Tenure period" value={tenurePeriod} options={TENURE_PERIODS} onChange={setTenurePeriod} disabled={!selectedProduct} />
                </div>
                <label><span className="required-label-text">Interest Rate <span className="required-marker" aria-hidden="true">*</span></span><input type="number" step="0.1" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} readOnly={Boolean(selectedProduct)} required /></label>
                <div className="loan-application-field"><span>Interest rate period</span>
                  <PopupSelect ariaLabel="Interest rate period" value={interestRatePeriod} options={INTEREST_RATE_PERIODS} onChange={setInterestRatePeriod} disabled={true} />
                </div>
                <div className="loan-application-field"><span>Interest calculation method</span>
                  <PopupSelect ariaLabel="Interest calculation method" value={calcMethod} options={INTEREST_METHODS} onChange={setCalcMethod} disabled={true} />
                </div>
                <label><span>Grace Period</span><input type="number" value={gracePeriod} onChange={(e) => setGracePeriod(e.target.value)} readOnly={Boolean(selectedProduct)} /></label>
                <div className="loan-application-field"><span>Installment start date <span className="required-marker" aria-hidden="true">*</span></span>
                  <DatePicker value={installmentStartDate} onChange={setInstallmentStartDate} ariaLabel="Installment start date" placeholder="Select a date" />
                </div>
                <div className="loan-application-field"><span>Interest on grace period</span>
                  <PopupSelect
                    ariaLabel="Interest on grace period"
                    value={interestOnGrace}
                    options={[{ value: 'False', label: 'No' }, { value: 'True', label: 'Yes' }]}
                    onChange={setInterestOnGrace}
                    disabled={!selectedProduct}
                  />
                </div>
                {Number(principalAmount) > 0 && Number(tenure) > 0 && (
                  <div className="loan-application-schedule" style={{ gridColumn: '1 / -1', marginTop: 'var(--space-3)' }}>
                    <h4>Repayment Schedule</h4>
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ width: "100%", border: "1px solid var(--color-border)", borderCollapse: "collapse" }}>                        <thead><tr><th style={{ padding: "4px 8px", background: "var(--color-surface-3)", whiteSpace: "nowrap" }}>#</th><th style={{ padding: "4px 8px", background: "var(--color-surface-3)", whiteSpace: "nowrap" }}>Due Date</th><th style={{ padding: "4px 8px", background: "var(--color-surface-3)", whiteSpace: "nowrap" }}>Principal (TZS)</th><th style={{ padding: "4px 8px", background: "var(--color-surface-3)", whiteSpace: "nowrap" }}>Interest (TZS)</th><th style={{ padding: "4px 8px", background: "var(--color-surface-3)", whiteSpace: "nowrap" }}>Amount (TZS)</th></tr></thead>
                        <tbody>
                          {schedule.rows.map((r) => (
                            <tr key={r.idx}>
                              <td style={{ padding: "4px 8px" }}>{r.idx}</td>
                              <td style={{ padding: "4px 8px" }}>{r.dueDate}</td>
                              <td style={{ padding: "4px 8px" }}>{r.principal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td style={{ padding: "4px 8px" }}>{r.interest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                              <td style={{ padding: "4px 8px" }}>{r.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                          ))}
                          <tr>
                            <td style={{ padding: "4px 8px" }}>Total</td>
                            <td style={{ padding: "4px 8px" }}>-</td>
                            <td style={{ padding: "4px 8px" }}>{schedule.totalPrincipal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style={{ padding: "4px 8px" }}>{schedule.totalInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style={{ padding: "4px 8px" }}>{schedule.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', marginTop: 'var(--space-2)', padding: 'var(--space-2)', background: 'var(--color-surface-3)' }}>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Monthly payment:</div><div>{schedule.monthly.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Over {Number(tenure)} payments:</div><div>{schedule.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Total interest:</div><div>{schedule.totalInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Pay-off Date:</div><div>{schedule.payOffDate}</div></div>
                    </div>
                  </div>
                )}

              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 1}>
                <legend>Additional details <span className="required-marker" aria-hidden="true">*</span></legend>
                <label><span>Debt Capacity (TZS)</span><input type="number" value={debtCapacity} onChange={(e) => setDebtCapacity(e.target.value)} /></label>
                <div className="loan-application-field"><span>Insider Relationship</span>
                  <PopupSelect ariaLabel="Insider relationship" value={insiderRelationship} options={INSIDER_RELATIONSHIPS.map((v) => ({ value: v, label: v }))} onChange={setInsiderRelationship} />
                </div>
                <div className="loan-application-field"><span>Economic Sector <span className="required-marker" aria-hidden="true">*</span></span>
                  <PopupSelect ariaLabel="Economic sector" value={economicSector} options={ECONOMIC_SECTORS.map((v) => ({ value: v, label: v }))} onChange={(v) => { setEconomicSector(v); setSubEconomicSector(v); setSubSubEconomicSector(''); }} />
                </div>
                <div className="loan-application-field"><span>Sub-Economic Sector</span>
                  <PopupSelect ariaLabel="Sub-economic sector" value={subEconomicSector} options={ECONOMIC_SECTORS.map((v) => ({ value: v, label: v }))} onChange={setSubEconomicSector} disabled={!economicSector} />
                </div>
                <div className="loan-application-field"><span>Sub-Sub Economic Sector</span>
                  <PopupSelect ariaLabel="Sub-sub economic sector" value={subSubEconomicSector} options={[{ value: '', label: 'None' }]} onChange={setSubSubEconomicSector} disabled={!subEconomicSector} />
                </div>
                <label><span>Description</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
                <label><span>Purpose <span className="required-marker" aria-hidden="true">*</span></span><input value={purpose} onChange={(e) => setPurpose(e.target.value)} required /></label>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 2}>
                <legend>Next of kin <span className="required-marker" aria-hidden="true">*</span></legend>
                <label><span>Full Name <span className="required-marker" aria-hidden="true">*</span></span><input value={nomineeName} onChange={(e) => setNomineeName(e.target.value)} required /></label>
                <div className="loan-application-field"><span>Gender <span className="required-marker" aria-hidden="true">*</span></span>
                  <PopupSelect ariaLabel="Gender" value={nomineeGender} options={[{ value: 'Male', label: 'Male' }, { value: 'Female', label: 'Female' }, { value: 'Other', label: 'Other' }]} onChange={setNomineeGender} />
                </div>
                <div className="loan-application-field"><span>Relationship <span className="required-marker" aria-hidden="true">*</span></span>
                  <PopupSelect ariaLabel="Relationship" value={nomineeRelation} options={NEXT_OF_KIN_RELATIONSHIPS.map((v) => ({ value: v, label: v }))} onChange={setNomineeRelation} />
                </div>
                <div className="loan-application-field"><span>Date Of Birth <span className="required-marker" aria-hidden="true">*</span></span>
                  <DatePicker value={nomineeDateOfBirth} onChange={setNomineeDateOfBirth} ariaLabel="Date of birth" placeholder="Select a date" />
                </div>
                <label><span>Phone Number</span><input value={nomineePhone} onChange={(e) => setNomineePhone(e.target.value)} /></label>
                <label><span>Email Address</span><input type="email" value={nomineeEmail} onChange={(e) => setNomineeEmail(e.target.value)} /></label>
                <label><span>ID Number</span><input value={nomineeIdNumber} onChange={(e) => setNomineeIdNumber(e.target.value)} /></label>
                <label><span>Nominee Percentage</span><input type="number" value={nomineePercentage} onChange={(e) => setNomineePercentage(e.target.value)} /></label>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 3}>
                <legend>Guaranteed by members <span className="required-marker" aria-hidden="true">*</span></legend>
                {(['Savings', 'Shares'] as const).map((accountType) => {
                  const typeGuarantors = guarantors.filter((g) => g.accountType === accountType);
                  return (
                    <div key={accountType} style={{ gridColumn: '1 / -1' }}>
                      <div style={{ fontWeight: 600, marginBottom: 'var(--space-1)' }}>{accountType} Accounts</div>
                      {typeGuarantors.length === 0 && <p style={{ margin: '0 0 var(--space-2)', color: 'var(--color-text-muted)' }}>No {accountType} member guarantors added</p>}
                      {typeGuarantors.length > 0 && (
                        <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 'var(--space-2)' }}>
                          <thead><tr>
                            <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)' }}>Member Name</th>
                            <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)' }}>Guarantee Type</th>
                            <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)' }}>Value</th>
                          </tr></thead>
                          <tbody>
                            {typeGuarantors.map((g) => (
                              <tr key={`${g.memberName}-${g.accountType}-${g.value}`}>
                                <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{g.memberName}</td>
                                <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{g.guaranteeType}</td>
                                <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{guarantorGuaranteeType === 'Percentage' ? `${g.value}%` : g.value}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {addingGuarantorType === accountType ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px 12px', marginBottom: 'var(--space-2)' }}>
                          <div className="loan-application-field"><span>Member Name <span className="required-marker" aria-hidden="true">*</span></span>
                            <PopupSelect ariaLabel="Guarantor member" value={guarantorMemberName} options={[{ value: '', label: 'Select a client' }, ...clientOptions.map((c) => ({ value: c.id, label: c.fullName }))]} onChange={setGuarantorMemberName} />
                          </div>
                          <div className="loan-application-field"><span>Guarantee Type <span className="required-marker" aria-hidden="true">*</span></span>
                            <PopupSelect ariaLabel="Guarantee type" value={guarantorGuaranteeType} options={[{ value: 'Percentage', label: 'Percentage' }, { value: 'Amount', label: 'Amount' }]} onChange={setGuarantorGuaranteeType} />
                          </div>
                          <label><span>Value <span className="required-marker" aria-hidden="true">*</span></span><input type="number" value={guarantorValue} onChange={(e) => setGuarantorValue(e.target.value)} /></label>
                          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'end' }}>
                            <button type="button" onClick={() => {
                              const client = clientOptions.find((c) => c.id === guarantorMemberName);
                              if (!client || !guarantorValue) return;
                              setGuarantors((prev) => [...prev, { memberName: client.fullName, clientId: client.id, guaranteeType: guarantorGuaranteeType, value: guarantorValue, accountType }]);
                              setGuarantorMemberName(''); setGuarantorValue(''); setAddingGuarantorType(null);
                            }}>Save</button>
                            <button type="button" onClick={() => setAddingGuarantorType(null)}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setAddingGuarantorType(accountType)}>Add {accountType} guarantor</button>
                      )}
                    </div>
                  );
                })}
                {new Set(guarantors.map((guarantor) => guarantor.clientId)).size < 2 && <p style={{ gridColumn: '1 / -1', margin: 0, color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>Minimum 2 different member guarantors required.</p>}
              </fieldset>

                            <fieldset className="loan-application-fields" hidden={step !== 4}>
                <legend>Collaterals <span className="required-marker" aria-hidden="true">*</span></legend>
                <label style={{ gridColumn: '1 / -1' }}><span><input type="checkbox" checked={collateralOther} onChange={(e) => setCollateralOther(e.target.checked)} /> Add collateral details</span></label>
                {collateralOther && (
                  <>
                    <label><span>Asset Name <span className="required-marker" aria-hidden="true">*</span></span><input value={collateralAssetName} onChange={(e) => setCollateralAssetName(e.target.value)} /></label>
                    <label><span>Asset Type <span className="required-marker" aria-hidden="true">*</span></span><input value={collateralAssetType} onChange={(e) => setCollateralAssetType(e.target.value)} /></label>
                    <label><span>Current Valuation <span className="required-marker" aria-hidden="true">*</span></span><input type="number" value={collateralValuation} onChange={(e) => setCollateralValuation(e.target.value)} /></label>
                    <label><span>Block Amount <span className="required-marker" aria-hidden="true">*</span></span><input type="number" value={collateralBlockAmount} onChange={(e) => setCollateralBlockAmount(e.target.value)} /></label>
                    <label><span>Comment <span className="required-marker" aria-hidden="true">*</span></span><input value={collateralComment} onChange={(e) => setCollateralComment(e.target.value)} /></label>
                    <label><span>Document</span>
                      <input key={collateralDocumentInputKey} type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.svg,.docx,.xlsx,.csv,.tsv,.txt,application/pdf,image/*,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain" onChange={(e) => setCollateralDocumentFile(e.target.files?.[0] ?? null)} />
                    </label>
                    {collateralDocumentFileName && collateralId && (
                      <div style={{ gridColumn: '1 / -1' }}>
                        <a href={`/api/access/loan-applications/${editId}/collaterals/${collateralId}/document/download`} target="_blank" rel="noreferrer">
                          Download current document: {collateralDocumentFileName}
                        </a>
                      </div>
                    )}
                    {collateralDocumentFile && <p style={{ gridColumn: '1 / -1', margin: 0, color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>Selected: {collateralDocumentFile.name}</p>}
                    <div style={{ gridColumn: '1 / -1', marginTop: 'var(--space-2)' }}>
                      <ActionButton type="button" icon={<Plus />} className="button-secondary" onClick={() => {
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
                      }}>Save collateral</ActionButton>
                    </div>
                  </>
                )}
                {collaterals.length > 0 && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 'var(--space-2)' }}>
                      <thead><tr>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Asset Name</th>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Type</th>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Valuation</th>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Document</th>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Actions</th>
                      </tr></thead>
                      <tbody>
                        {collaterals.map((c, index) => (
                          <tr key={c.id ?? `${c.assetName}-${index}`}>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{c.assetName}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{c.type}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{Number(c.currentValuation).toLocaleString()}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{c.documentFileName || c.document || 'N/A'}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>
                              <RowActionsMenu ariaLabel="Collateral actions" container={dialogRef.current} items={[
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
                )}
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 5}>
                <legend>Payment destination <span className="required-marker" aria-hidden="true">*</span></legend>
                <div className="loan-application-field"><span>Destination <span className="required-marker" aria-hidden="true">*</span></span>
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
                  />
                </div>
                {paymentDestination === 'BANK' && (
                  <>
                    <div className="loan-application-field"><span>Bank <span className="required-marker" aria-hidden="true">*</span></span>
                      <PopupSelect ariaLabel="Bank" value={bankName} options={bankNames.map((b) => ({ value: b, label: b }))} onChange={setBankName} />
                    </div>
                    <label><span>Account Name <span className="required-marker" aria-hidden="true">*</span></span><input value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} required /></label>
                    <label><span>Account Number <span className="required-marker" aria-hidden="true">*</span></span><input value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} required /></label>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <ActionButton type="button" icon={<Save />} className="button-secondary" onClick={() => { if (bankName && bankAccountName && bankAccountNumber) setSavedBankDestination({ bankName, accountName: bankAccountName, accountNumber: bankAccountNumber }); else show('Enter bank, account name and account number first.', 'error'); }} disabled={!bankName || !bankAccountName || !bankAccountNumber}>
                        Save
                      </ActionButton>
                    </div>
                    {savedBankDestination && (
                      <div style={{ gridColumn: '1 / -1' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <thead><tr>
                            <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Bank</th>
                            <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Account Name</th>
                            <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Account Number</th>
                          </tr></thead>
                          <tbody><tr>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{savedBankDestination.bankName}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{savedBankDestination.accountName}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{savedBankDestination.accountNumber}</td>
                          </tr></tbody>
                        </table>
                      </div>
                    )}
                  </>
                )}
                {paymentDestination === 'MNO' && (
                  <>
                    <div className="loan-application-field"><span>MNO <span className="required-marker" aria-hidden="true">*</span></span>
                      <PopupSelect ariaLabel="MNO provider" value={mnoProvider} options={MNO_PROVIDERS.map((v) => ({ value: v, label: v }))} onChange={setMnoProvider} />
                    </div>
                    <label><span>Wallet Number <span className="required-marker" aria-hidden="true">*</span></span><input value={mnoWalletNumber} onChange={(e) => setMnoWalletNumber(e.target.value)} required /></label>
                  </>
                )}
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 6}>
                <legend>Loan documents <span className="required-marker" aria-hidden="true">*</span></legend>
                <div className="loan-application-field"><span>Document Type <span className="required-marker" aria-hidden="true">*</span></span>
                  <PopupSelect ariaLabel="Document type" value={loanDocType} options={[{ value: 'Affidavit', label: 'Affidavit' }, { value: 'Bank Statement', label: 'Bank Statement' }, { value: 'National ID', label: 'National ID' }, { value: 'Nida Id', label: 'Nida Id' }, { value: 'Passport', label: 'Passport' }, { value: 'Others', label: 'Others' }]} onChange={setLoanDocType} />
                </div>
                <label><span>Document file <span className="required-marker" aria-hidden="true">*</span></span><input key={documentInputKey} type="file" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.svg,.docx,.xlsx,.csv,.tsv,.txt,application/pdf,image/*,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain" onChange={(e) => setDocumentFile(e.target.files?.[0] ?? null)} /></label>
                <div style={{ gridColumn: '1 / -1' }}>
                  <ActionButton type="button" icon={<Save />} className="button-secondary" onClick={addWizardDocument} disabled={documentBusy || !documentFile}>
                    {documentBusy ? 'Uploading…' : 'Save'}
                  </ActionButton>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  {loanDocuments.length === 0 ? (
                    <p style={{ margin: 0, color: 'var(--color-text-muted)' }}>No documents added.</p>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead><tr>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Document type</th>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>File name</th>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Uploaded at</th>
                        <th style={{ border: '1px solid var(--color-border)', padding: '4px 8px', background: 'var(--color-surface-3)', textAlign: 'left' }}>Actions</th>
                      </tr></thead>
                      <tbody>
                        {loanDocuments.map((doc, index) => (
                          <tr key={doc.id ?? `${doc.fileName}-${index}`}>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{doc.documentType}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{doc.fileName}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>{doc.uploadedAt ? formatDate(doc.uploadedAt) : 'Not uploaded yet'}</td>
                            <td style={{ border: '1px solid var(--color-border)', padding: '4px 8px' }}>
                              <RowActionsMenu ariaLabel="Document actions" container={dialogRef.current} items={[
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
                  )}
                </div>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 7}>
                <legend>Review and notes <span className="required-marker" aria-hidden="true">*</span></legend>
                {Number(principalAmount) > 0 && Number(tenure) > 0 && (
                  <div className="loan-application-schedule" style={{ gridColumn: '1 / -1', marginTop: 'var(--space-3)' }}>
                    <h4>Loan summary</h4>
                    <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', padding: 'var(--space-2)', background: 'var(--color-surface-3)' }}>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Principal:</div><div>{Number(principalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Tenure:</div><div>{tenure} {tenurePeriod}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Interest rate:</div><div>{interestRate}% / {interestRatePeriod}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Monthly payment:</div><div>{schedule.monthly.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Total interest:</div><div>{schedule.totalInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Total amount:</div><div>{schedule.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div></div>
                      <div><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Pay-off date:</div><div>{schedule.payOffDate}</div></div>
                    </div>
                  </div>
                )}
                <label><span>Application notes</span><textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} /></label>
                <label style={{ gridColumn: '1 / -1' }}>
                  <span><input type="checkbox" checked={reviewConfirmed} onChange={(event) => setReviewConfirmed(event.target.checked)} aria-required="true" /> I reviewed the application details and confirm this draft is complete.</span>
                </label>
              </fieldset>

              {formOptionsLoading && <LoadingState label="Loading clients and loan products…" />}
              {formOptionsError && <ErrorState message={formOptionsError} onRetry={() => void loadFormOptions()} />}
              {formError && (
                <div className="loan-step-validation-backdrop" role="presentation">
                  <div className="loan-step-validation-dialog" role="alertdialog" aria-modal="true" aria-label="Complete required fields">
                    <div className="loan-step-validation-icon"><AlertCircle size={18} aria-hidden="true" /></div>
                    <strong>Complete required fields</strong>
                    <p>{formError}</p>
                    <button type="button" className="button-primary" onClick={() => setFormError(null)}>Close</button>
                  </div>
                </div>
              )}
            </form>
          </div>
          <footer className="loan-wizard-footer">
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closeApplicationForm}>Cancel</ActionButton>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setTimeout(() => setStep((s) => Math.max(s - 1, 0)), 0)}>Back</ActionButton>
            {step < sections.length - 1 ? (
              <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" onClick={(event) => { event.preventDefault(); event.stopPropagation(); advanceStep(); }}>Next</ActionButton>
            ) : (
              <ActionButton type="button" icon={<Save />} className="button-primary" disabled={saving || formOptionsLoading || formOptionsError !== null} onClick={() => void handleSubmit()}>
                {saving ? <><span className="ui-spinner ui-spinner--inline" aria-hidden="true" /> {editId ? 'Updating…' : 'Saving…'}</> : (editId ? 'Update application' : 'Save application')}
              </ActionButton>
            )}
          </footer>
        </dialog>
      )}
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
