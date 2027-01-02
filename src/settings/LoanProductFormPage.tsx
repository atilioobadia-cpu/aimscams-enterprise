import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Package, Save, X } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { csrfHeaders } from '../api/csrf';
import { useRouter } from '../routing/router';
import { ErrorState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import { ProductSelectField } from './ProductSelectField';
import { PopupSelect } from '../ui/PopupSelect';
import './ProductSettings.css';

type LoanProductFormPageProps = { productId?: string };
type ManagementFeeLedgerOption = { id: string; code: string; name: string };
type LoanProvisioningOption = { code: string; name: string; status: string };
type LoanChargeConfig = {
  id: string; loanProductId: string; chargeName: string; paymentMode: string;
  paymentUponLoanRepayment?: string | null; chargeFeeType: string; component: string;
  value: number; incomeLedgerId?: string | null;
};

function isManagementFeeLedgerOption(value: unknown): value is ManagementFeeLedgerOption {
  if (typeof value !== 'object' || value === null) return false;
  return 'id' in value && typeof value.id === 'string'
    && 'code' in value && typeof value.code === 'string'
    && 'name' in value && typeof value.name === 'string';
}

const TENURE_UNITS = ['Months', 'Weeks', 'Days'];
const INTEREST_RATE_TYPES = ['Fixed'];
const INTEREST_RATE_PERIODS = ['Select period', 'Day', 'Week', 'Month'];
const INTEREST_CALC_METHODS = ['Reducing Balance With Equal Installment'];
const CONFIGURE_TYPES = ['Accrual'];
const ACCRUAL_TERMS = ['On Due Date'];
const REPAYMENT_STRATEGIES = ['Charges, Interest and Principal', 'Principal, Interest and Charges', 'Interest, Principal and Charges'];
const ADVANCE_ADJUSTMENTS = ['Adjust Next Installment', 'Adjust Last Installment', 'No Adjustment'];
const GUARANTORS = ['Others', 'Members', 'None'];
const COLLATERAL_TYPES = ['Others', 'Property', 'Vehicle', 'None'];

export default function LoanProductFormPage({ productId }: LoanProductFormPageProps) {
  const { navigate } = useRouter();
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const editing = Boolean(productId);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [charges, setCharges] = useState<LoanChargeConfig[]>([]);
  const [savingChargeId, setSavingChargeId] = useState<string | null>(null);
  const [managementFeeRate, setManagementFeeRate] = useState('');
  const [managementFeeLedgerId, setManagementFeeLedgerId] = useState('');
  const [interestIncomeLedgerId, setInterestIncomeLedgerId] = useState('');
  const [managementFeeVersion, setManagementFeeVersion] = useState<string | null>(null);
  const [managementFeeLedgers, setManagementFeeLedgers] = useState<ManagementFeeLedgerOption[]>([]);
  const [loadingManagementFeeLedgers, setLoadingManagementFeeLedgers] = useState(true);
  const [managementFeeLedgerError, setManagementFeeLedgerError] = useState<string | null>(null);
  const [savingManagementFee, setSavingManagementFee] = useState(false);

  // Basic
  const [name, setName] = useState('');
  const [status, setStatus] = useState('Active');
  const [loanType, setLoanType] = useState('');

  // Terms
  const [minLoanAmount, setMinLoanAmount] = useState('0');
  const [maxLoanAmount, setMaxLoanAmount] = useState('0');
  const [tenureMin, setTenureMin] = useState('1');
  const [tenureMax, setTenureMax] = useState('12');
  const [tenureUnit, setTenureUnit] = useState('Months');
  const [gracePeriod, setGracePeriod] = useState('0');
  const [interestOnGrace, setInterestOnGrace] = useState(false);
  const [multiplierOnSavings, setMultiplierOnSavings] = useState('1');
  const [multiplierOnShares, setMultiplierOnShares] = useState('1');

  // Settings
  const [beforeDueDateNotif, setBeforeDueDateNotif] = useState('0');
  const [gracePeriodBeforeArrear, setGracePeriodBeforeArrear] = useState('0');
  const [overDueDateNotif, setOverDueDateNotif] = useState('0');
  const [daysBeforeNPA, setDaysBeforeNPA] = useState('0');
  const [afterDefaultNotif, setAfterDefaultNotif] = useState('0');
  const [loanProvisioning, setLoanProvisioning] = useState('');
  const [provisioningRules, setProvisioningRules] = useState<LoanProvisioningOption[]>([]);
  const [loadingProvisioningRules, setLoadingProvisioningRules] = useState(true);
  const [provisioningRuleError, setProvisioningRuleError] = useState<string | null>(null);
  const [enableMultipleDisbursements, setEnableMultipleDisbursements] = useState(false);
  const [enableMultipleLoans, setEnableMultipleLoans] = useState(false);
  const [quickLoan, setQuickLoan] = useState(false);
  const [excludeHolidays, setExcludeHolidays] = useState(false);

  // Interest
  const [interestRate, setInterestRate] = useState('0');
  const [interestRateType, setInterestRateType] = useState('Fixed');
  const [interestRatePeriod, setInterestRatePeriod] = useState('Select period');
  const [interestCalcMethod, setInterestCalcMethod] = useState('Reducing Balance With Equal Installment');
  const [fixedYearlyInterest, setFixedYearlyInterest] = useState(false);
  const [configureType, setConfigureType] = useState('Accrual');
  const [accrualTerm, setAccrualTerm] = useState('On Due Date');
  const [accrueAfterMaturity, setAccrueAfterMaturity] = useState(false);
  const [capOnPrincipal, setCapOnPrincipal] = useState('');

  // Repayments
  const [repaymentStrategy, setRepaymentStrategy] = useState('Charges, Interest and Principal');
  const [advancePaymentStrategy, setAdvancePaymentStrategy] = useState('');
  const [advancePaymentsAdjustment, setAdvancePaymentsAdjustment] = useState('Adjust Next Installment');
  const [preClosureInterest, setPreClosureInterest] = useState('');
  const [recalcOnRepayment, setRecalcOnRepayment] = useState(false);
  const [recalcOnAccrual, setRecalcOnAccrual] = useState(false);
  const [interestCompoundingOn, setInterestCompoundingOn] = useState('');

  // Guarantors and Collateral
  const [guarantors, setGuarantors] = useState('Others');
  const [minGuarantors, setMinGuarantors] = useState('2');
  const [collateralType, setCollateralType] = useState('Others');
  const [collateralRatio, setCollateralRatio] = useState('150');

  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/settings/management-fee-ledgers', { credentials: 'include', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Income ledgers could not be loaded.');
        const ledgers: unknown = await response.json();
        if (!Array.isArray(ledgers) || !ledgers.every(isManagementFeeLedgerOption)) {
          throw new Error('Income ledger response was invalid.');
        }
        setManagementFeeLedgers(ledgers);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setManagementFeeLedgerError(error instanceof Error ? error.message : 'Income ledgers could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingManagementFeeLedgers(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/settings/loan-provisioning-rules', { credentials: 'include', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Provisioning rules could not be loaded.');
        const rows: unknown = await response.json();
        if (!Array.isArray(rows)) throw new Error('Provisioning rule response was invalid.');
        setProvisioningRules(rows.filter((row): row is LoanProvisioningOption =>
          typeof row === 'object' && row !== null && 'code' in row && typeof row.code === 'string' &&
          'name' in row && typeof row.name === 'string' && 'status' in row && row.status === 'ACTIVE'));
      })
      .catch(error => {
        if (!controller.signal.aborted) setProvisioningRuleError(error instanceof Error ? error.message : 'Provisioning rules could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoadingProvisioningRules(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!productId) { setLoading(false); return; }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setLoadError(null);
    fetch(`/api/settings/loan-products/${productId}`, { credentials: 'include', signal: controller.signal })
      .then((r) => { if (!r.ok) throw new Error('Failed to load.'); return r.json(); })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.charges)) throw new Error('Loan product charges could not be loaded.');
        setCharges(data.charges as LoanChargeConfig[]);
        setName(data.name || '');
        setManagementFeeRate(data.managementFeeRatePercent == null ? '' : String(data.managementFeeRatePercent));
        setManagementFeeLedgerId(data.managementFeeLedgerId || '');
        setInterestIncomeLedgerId(data.interestIncomeLedgerId || '');
        setManagementFeeVersion(typeof data.updatedAt === 'string' ? data.updatedAt : null);
        setStatus(data.status || 'Active');
        setLoanType(data.loanType || '');
        setMinLoanAmount(String(data.minimumLoanAmount ?? 0));
        setMaxLoanAmount(String(data.maximumLoanAmount ?? 0));
        setTenureMin(String(data.tenureMin ?? 1));
        setTenureMax(String(data.tenureMax ?? 12));
        setTenureUnit(data.tenureUnit || 'Months');
        setGracePeriod(String(data.gracePeriod ?? 0));
        setInterestOnGrace(data.interestOnGracePeriod ?? false);
        setMultiplierOnSavings(String(data.multiplierOnSavings ?? 1));
        setMultiplierOnShares(String(data.multiplierOnShares ?? 1));
        setBeforeDueDateNotif(String(data.beforeDueDateNotificationDays ?? 0));
        setGracePeriodBeforeArrear(String(data.gracePeriodBeforeArrear ?? 0));
        setOverDueDateNotif(String(data.overDueDateNotificationDays ?? 0));
        setDaysBeforeNPA(String(data.daysBeforeNPA ?? 0));
        setAfterDefaultNotif(String(data.afterDefaultNotificationDays ?? 0));
        setLoanProvisioning(data.loanProvisioning || '');
        setEnableMultipleDisbursements(data.enableMultipleDisbursements ?? false);
        setEnableMultipleLoans(data.enableMultipleLoans ?? false);
        setQuickLoan(data.quickLoan ?? false);
        setExcludeHolidays(data.excludeHolidaysOnArrears ?? false);
        setInterestRate(String(data.interestRate ?? 0));
        setInterestRateType(data.interestRateType || 'Fixed');
        setInterestRatePeriod(data.interestRatePeriod || 'Select period');
        setInterestCalcMethod(data.interestRateCalculationMethod || 'Reducing Balance With Equal Installment');
        setFixedYearlyInterest(data.fixedYearlyInterest ?? false);
        setConfigureType(data.configureType || 'Accrual');
        setAccrualTerm(data.accrualInterestCalculationTerm || 'On Due Date');
        setAccrueAfterMaturity(data.accrueInterestAfterMaturity ?? false);
        setCapOnPrincipal(data.capOnPrincipalBorrowed ? String(data.capOnPrincipalBorrowed) : '');
        setRepaymentStrategy(data.repaymentStrategy || 'Charges, Interest and Principal');
        setAdvancePaymentStrategy(data.advancePaymentStrategy || '');
        setAdvancePaymentsAdjustment(data.advancePaymentsAdjustment || 'Adjust Next Installment');
        setPreClosureInterest(data.preClosureInterestCalculation || '');
        setRecalcOnRepayment(data.recalculateInterestOnRepayment ?? false);
        setRecalcOnAccrual(data.recalculateInterestOnAccrual ?? false);
        setInterestCompoundingOn(data.interestCompoundingOn || '');
        setGuarantors(data.guarantors || 'Others');
        setMinGuarantors(String(data.minimumGuarantors ?? 2));
        setCollateralType(data.collateralType || 'Others');
        setCollateralRatio(String(data.collateralRatio ?? 150));
      })
      .catch((err) => { if (!controller.signal.aborted) setLoadError(err instanceof Error ? err.message : 'Failed to load.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controllerRef.current?.abort();
  }, [productId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!interestIncomeLedgerId) {
      show('Select the approved interest income ledger for this loan product.', 'error');
      return;
    }
    if (interestRatePeriod === 'Select period') {
      show('Select the product interest rate period.', 'error');
      return;
    }
    const minimumAmount = Number(minLoanAmount);
    const maximumAmount = Number(maxLoanAmount);
    if (!Number.isFinite(minimumAmount) || !Number.isFinite(maximumAmount) || minimumAmount < 0 || maximumAmount <= 0 || minimumAmount > maximumAmount) {
      show('Enter valid minimum and maximum loan amounts.', 'error');
      return;
    }
    const minimumTenure = Number(tenureMin);
    const maximumTenure = Number(tenureMax);
    if (!Number.isInteger(minimumTenure) || !Number.isInteger(maximumTenure) || minimumTenure < 1 || maximumTenure < minimumTenure || maximumTenure > 520) {
      show('Enter valid tenure limits within the supported schedule range.', 'error');
      return;
    }
    if (!Number.isFinite(Number(interestRate)) || Number(interestRate) < 0) {
      show('Enter a valid non-negative interest rate.', 'error');
      return;
    }
    const daySettings = [beforeDueDateNotif, gracePeriodBeforeArrear, overDueDateNotif, daysBeforeNPA, afterDefaultNotif].map(Number);
    if (daySettings.some(value => !Number.isInteger(value) || value < 0)) {
      show('Arrears and notification days must be whole numbers of zero or more.', 'error');
      return;
    }
    if (Number(gracePeriod) > 0 || interestRateType !== 'Fixed' || interestCalcMethod !== 'Reducing Balance With Equal Installment' || configureType !== 'Accrual' || accrualTerm !== 'On Due Date' || fixedYearlyInterest || accrueAfterMaturity || capOnPrincipal.trim() !== '' || recalcOnAccrual || interestCompoundingOn.trim() !== '') {
      show('Change the unsupported loan terms before saving this product.', 'error');
      return;
    }
    setSaving(true);
    try {
      const body = {
        name, status, loanType,
        minimumLoanAmount: Number(minLoanAmount),
        maximumLoanAmount: Number(maxLoanAmount),
        tenureMin: Number(tenureMin),
        tenureMax: Number(tenureMax),
        tenureUnit,
        gracePeriod: Number(gracePeriod),
        interestOnGracePeriod: interestOnGrace,
        multiplierOnSavings: Number(multiplierOnSavings),
        multiplierOnShares: Number(multiplierOnShares),
        beforeDueDateNotificationDays: Number(beforeDueDateNotif),
        gracePeriodBeforeArrear: Number(gracePeriodBeforeArrear),
        overDueDateNotificationDays: Number(overDueDateNotif),
        daysBeforeNPA: Number(daysBeforeNPA),
        afterDefaultNotificationDays: Number(afterDefaultNotif),
        loanProvisioning: loanProvisioning || null,
        enableMultipleDisbursements,
        enableMultipleLoans,
        quickLoan,
        excludeHolidaysOnArrears: excludeHolidays,
        interestIncomeLedgerId,
        interestRate: Number(interestRate),
        interestRateType,
        interestRatePeriod,
        interestRateCalculationMethod: interestCalcMethod,
        fixedYearlyInterest,
        configureType,
        accrualInterestCalculationTerm: accrualTerm,
        accrueInterestAfterMaturity: accrueAfterMaturity,
        capOnPrincipalBorrowed: capOnPrincipal ? Number(capOnPrincipal) : null,
        repaymentStrategy,
        advancePaymentStrategy: advancePaymentStrategy || null,
        advancePaymentsAdjustment,
        preClosureInterestCalculation: preClosureInterest || null,
        recalculateInterestOnRepayment: recalcOnRepayment,
        recalculateInterestOnAccrual: recalcOnAccrual,
        interestCompoundingOn: interestCompoundingOn || null,
        guarantors,
        minimumGuarantors: Number(minGuarantors),
        collateralType,
        collateralRatio: Number(collateralRatio),
        charges,
      };
      const url = productId ? `/api/settings/loan-products/${productId}` : '/api/settings/loan-products';
      const method = productId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method, credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || err?.error || 'Failed to save.');
      }
      show(editing ? 'Loan product updated.' : 'Loan product created.', 'success');
      window.history.back();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to save.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function saveChargeIncomeLedger(charge: LoanChargeConfig) {
    if (!charge.incomeLedgerId) {
      show('Select an income ledger for this charge.', 'error');
      return;
    }
    setSavingChargeId(charge.id);
    try {
      const response = await fetch('/api/settings/charges/' + charge.id, {
        method: 'PUT', credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(charge),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.message || 'Charge mapping could not be saved.');
      }
      show('Charge income mapping saved.', 'success');
    } catch (error) {
      show(error instanceof Error ? error.message : 'Charge mapping could not be saved.', 'error');
    } finally {
      setSavingChargeId(null);
    }
  }

  async function saveManagementFee() {
    if (!productId) {
      show('Save the loan product before configuring its management fee.', 'error');
      return;
    }
    if (!managementFeeVersion) {
      show('Reload the loan product before configuring its management fee.', 'error');
      return;
    }
    const rate = managementFeeRate.trim() === '' ? null : Number(managementFeeRate);
    if (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > 100)) {
      show('Enter a management fee percentage from 0 to 100.', 'error');
      return;
    }
    if ((rate === null) !== (managementFeeLedgerId === '')) {
      show('Select both a management fee percentage and an income ledger, or clear both to leave the fee unconfigured.', 'error');
      return;
    }
    setSavingManagementFee(true);
    try {
      const response = await fetch(`/api/settings/loan-products/${productId}/management-fee`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify({ ratePercent: rate, ledgerId: managementFeeLedgerId || null, expectedUpdatedAt: managementFeeVersion }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.message || 'Management fee configuration could not be saved.');
      }
      setManagementFeeVersion(null);
      const result: unknown = await response.json().catch(() => null);
      if (typeof result !== 'object' || result === null || !('updatedAt' in result) || typeof result.updatedAt !== 'string') {
        setManagementFeeVersion(null);
        throw new Error('Fee saved, but the updated version could not be read. Reload the product.');
      }
      setManagementFeeVersion(result.updatedAt);
      show('Management fee configuration saved.', 'success');
    } catch (error) {
      show(error instanceof Error ? error.message : 'Management fee configuration could not be saved.', 'error');
    } finally {
      setSavingManagementFee(false);
    }
  }

  const hasLoanManagementFeeCharge = charges.some(charge =>
    charge.chargeName.trim().toLocaleUpperCase() === 'LOAN MANAGEMENT FEE');

  if (loading) return <LoadingState label="Loading…" />;
  if (loadError) return <ErrorState message={loadError} />;

  return (
    <section className="pw-page" aria-labelledby="loan-product-title" aria-busy={saving}>
      <header className="pw-header-card">
        <h1 id="loan-product-title" className="pw-header-title">
          <Package size={22} className="pw-header-icon" aria-hidden="true" />
          <span>{editing ? 'Edit Loan Product' : 'Create Loan Product'}</span>
        </h1>
        <button type="button" className="pw-back-btn" disabled={saving} onClick={() => navigate('/settings/products')}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </header>

      <form id="loan-product-form" onSubmit={handleSubmit}>
        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Basic Details</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-field"><span className="required-label-text">Name <span className="required-marker" aria-hidden="true">*</span></span><input value={name} onChange={(e) => setName(e.target.value)} required /></label>
              <ProductSelectField label="Status" value={status} options={['Active', 'Inactive']} onChange={setStatus} />
              <label className="pw-field"><span>Loan Type</span><input value={loanType} onChange={(e) => setLoanType(e.target.value)} /></label>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Terms</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-field"><span>Minimum Loan Amount</span><input type="number" value={minLoanAmount} onChange={(e) => setMinLoanAmount(e.target.value)} /></label>
              <label className="pw-field"><span>Maximum Loan Amount</span><input type="number" value={maxLoanAmount} onChange={(e) => setMaxLoanAmount(e.target.value)} /></label>
              <label className="pw-field"><span>Tenure Min</span><input type="number" value={tenureMin} onChange={(e) => setTenureMin(e.target.value)} /></label>
              <label className="pw-field"><span>Tenure Max</span><input type="number" value={tenureMax} onChange={(e) => setTenureMax(e.target.value)} /></label>
              <ProductSelectField label="Tenure Unit" value={tenureUnit} options={TENURE_UNITS} onChange={setTenureUnit} />
              <label className="pw-field"><span>Grace Period</span><input type="number" value={gracePeriod} onChange={(e) => setGracePeriod(e.target.value)} /></label>
              <label className="pw-field"><span>Multiplier On Savings</span><input type="number" value={multiplierOnSavings} onChange={(e) => setMultiplierOnSavings(e.target.value)} /></label>
              <label className="pw-field"><span>Multiplier On Shares</span><input type="number" value={multiplierOnShares} onChange={(e) => setMultiplierOnShares(e.target.value)} /></label>
              <div className="pw-checkbox-grid">
                <label className="pw-checkbox-item"><input type="checkbox" checked={interestOnGrace} onChange={(e) => setInterestOnGrace(e.target.checked)} /> Interest On Grace Period</label>
              </div>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header">
            <div>
              <h2 className="pw-section-card-title">Management Fee</h2>
              <p className="pw-section-card-subtitle">New loans copy these terms. Existing loan accounts keep their saved terms.</p>
            </div>
            <button
              type="button"
              className="pw-inline-btn"
              onClick={() => void saveManagementFee()}
              disabled={!editing || loadingManagementFeeLedgers || savingManagementFee || Boolean(managementFeeLedgerError)}
            >
              <Save size={14} aria-hidden="true" /> {savingManagementFee ? 'Saving fee…' : 'Save fee configuration'}
            </button>
          </header>
          <div className="pw-section-card-body">
            {managementFeeLedgerError && <p className="pw-alert" role="alert">{managementFeeLedgerError}</p>}
            <div className="pw-grid-2">
              <label className="pw-field">
                <span>Fee Percentage</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={managementFeeRate}
                  onChange={(event) => setManagementFeeRate(event.target.value)}
                  aria-describedby="management-fee-help"
                />
              </label>
              <div className="product-form-field">
                <PopupSelect
                  ariaLabel="Income ledger"
                  label="Income Ledger"
                  value={managementFeeLedgerId}
                  options={[
                    { value: '', label: 'No ledger selected' },
                    ...(managementFeeLedgerId && !managementFeeLedgers.some((ledger) => ledger.id === managementFeeLedgerId)
                      ? [{ value: managementFeeLedgerId, label: `Unavailable configured ledger (${managementFeeLedgerId})` }]
                      : []),
                    ...managementFeeLedgers.map((ledger) => ({
                      value: ledger.id,
                      label: `${ledger.code} · ${ledger.name}`,
                    })),
                  ]}
                  onChange={setManagementFeeLedgerId}
                  floatingMenu
                />
              </div>
              <p id="management-fee-help" className="pw-hint">{hasLoanManagementFeeCharge
                ? 'A Loan Management Fee charge is already configured for this product. Keep these fields clear to avoid charging the fee twice.'
                : 'A configured fee is deducted at disbursement for new loan accounts; existing accounts keep their saved terms.'}</p>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Settings</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-field"><span>Before Due Date Notification Days</span><input type="number" value={beforeDueDateNotif} onChange={(e) => setBeforeDueDateNotif(e.target.value)} /></label>
              <label className="pw-field"><span>Grace Period Before Moving Into Arrear</span><input type="number" value={gracePeriodBeforeArrear} onChange={(e) => setGracePeriodBeforeArrear(e.target.value)} /></label>
              <label className="pw-field"><span>Over Due Date Notification Days</span><input type="number" value={overDueDateNotif} onChange={(e) => setOverDueDateNotif(e.target.value)} /></label>
              <label className="pw-field"><span>Days Before Becoming NPA</span><input type="number" value={daysBeforeNPA} onChange={(e) => setDaysBeforeNPA(e.target.value)} /></label>
              <label className="pw-field"><span>After Default Notification Days</span><input type="number" value={afterDefaultNotif} onChange={(e) => setAfterDefaultNotif(e.target.value)} /></label>
              <div className="product-form-field">
                <PopupSelect ariaLabel="Loan provisioning rule" label="Loan Provisioning" value={loanProvisioning}
                  options={[
                    { value: '', label: 'No provisioning rule selected' },
                    ...(loanProvisioning && !provisioningRules.some(rule => rule.code === loanProvisioning)
                      ? [{ value: loanProvisioning, label: `Unavailable configured rule (${loanProvisioning})` }]
                      : []),
                    ...provisioningRules.map(rule => ({ value: rule.code, label: `${rule.code} · ${rule.name}` })),
                  ]}
                  onChange={setLoanProvisioning} disabled={loadingProvisioningRules || Boolean(provisioningRuleError)} floatingMenu />
                {provisioningRuleError && <p className="pw-field-error" role="alert">{provisioningRuleError}</p>}
              </div>
              <div className="pw-checkbox-grid">
                <label className="pw-checkbox-item"><input type="checkbox" checked={enableMultipleDisbursements} onChange={(e) => setEnableMultipleDisbursements(e.target.checked)} /> Enable Multiple Disbursements (Loan Tranche)</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={enableMultipleLoans} onChange={(e) => setEnableMultipleLoans(e.target.checked)} /> Enable Multiple Loans</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={quickLoan} onChange={(e) => setQuickLoan(e.target.checked)} /> Quick Loan</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={excludeHolidays} onChange={(e) => setExcludeHolidays(e.target.checked)} /> Exclude holidays on arrears</label>
              </div>
              <p className="pw-hint" role="note">Additional tranches use maker-checker posting and create a new schedule revision.</p>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Interest</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <div className="product-form-field pw-field-full">
                <PopupSelect ariaLabel="Interest income ledger" label="Interest Income Ledger (COA 4001-4005)" value={interestIncomeLedgerId}
                  options={[
                    { value: '', label: 'Select approved interest income ledger' },
                    ...managementFeeLedgers.filter(ledger => ['4001', '4002', '4003', '4004', '4005'].includes(ledger.code))
                      .map(ledger => ({ value: ledger.id, label: `${ledger.code} · ${ledger.name}` })),
                  ]}
                  onChange={setInterestIncomeLedgerId} disabled={loadingManagementFeeLedgers || Boolean(managementFeeLedgerError)} floatingMenu />
                <p className="pw-muted-note">New loan accounts snapshot this ledger. Existing accounts keep their saved mapping.</p>
              </div>
              <label className="pw-field"><span>Interest Rate</span><input type="number" step="0.1" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} /></label>
              <ProductSelectField label="Interest Rate Type" value={interestRateType} options={INTEREST_RATE_TYPES} onChange={setInterestRateType} />
              <ProductSelectField label="Interest Rate Period" value={interestRatePeriod} options={INTEREST_RATE_PERIODS} onChange={setInterestRatePeriod} />
              <ProductSelectField label="Interest Rate Calculation Method" value={interestCalcMethod} options={INTEREST_CALC_METHODS} onChange={setInterestCalcMethod} />
              <ProductSelectField label="Configure Type" value={configureType} options={CONFIGURE_TYPES} onChange={setConfigureType} />
              <ProductSelectField label="Accrual Interest Calculation Term" value={accrualTerm} options={ACCRUAL_TERMS} onChange={setAccrualTerm} />
              <label className="pw-field"><span>% Cap On Principal Borrowed</span><input type="number" value={capOnPrincipal} onChange={(e) => setCapOnPrincipal(e.target.value)} /></label>
              <div className="pw-checkbox-grid">
                <label className="pw-checkbox-item"><input type="checkbox" checked={fixedYearlyInterest} onChange={(e) => setFixedYearlyInterest(e.target.checked)} /> Fixed Yearly Interest</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={accrueAfterMaturity} onChange={(e) => setAccrueAfterMaturity(e.target.checked)} /> Accrue interest after maturity</label>
              </div>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Product Charge Income Mappings</h2></header>
          <div className="pw-section-card-body">
            {charges.length === 0 ? (
              <p className="pw-muted-note">No product charges are configured for this loan product yet.</p>
            ) : (
              charges.map((charge) => (
                <div className="pw-charge-card" key={charge.id}>
                  <div className="pw-field">
                    <span className="client-preview-field-label">Charge</span>
                    <strong>{charge.chargeName}</strong>
                  </div>
                  <div className="product-form-field">
                    <PopupSelect ariaLabel={`${charge.chargeName} income ledger`} label="Income Ledger"
                      value={charge.incomeLedgerId || ''}
                      options={[
                        { value: '', label: 'Select income ledger' },
                        ...managementFeeLedgers.filter(ledger => ledger.code.startsWith('4'))
                          .map(ledger => ({ value: ledger.id, label: `${ledger.code} - ${ledger.name}` })),
                      ]}
                      onChange={(value) => setCharges(current => current.map(item =>
                        item.id === charge.id ? { ...item, incomeLedgerId: value || null } : item))}
                      disabled={loadingManagementFeeLedgers || Boolean(managementFeeLedgerError)} floatingMenu />
                  </div>
                  <div className="pw-charge-card-actions">
                    <button type="button" className="pw-inline-btn" disabled={!charge.incomeLedgerId || savingChargeId === charge.id}
                      onClick={() => { void saveChargeIncomeLedger(charge); }}>
                      <Save size={14} aria-hidden="true" /> {savingChargeId === charge.id ? 'Saving…' : 'Save mapping'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Repayments</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <ProductSelectField label="Repayment Strategy" value={repaymentStrategy} options={REPAYMENT_STRATEGIES} onChange={setRepaymentStrategy} />
              <label className="pw-field"><span>Advance Payment Strategy</span><input value={advancePaymentStrategy} onChange={(e) => setAdvancePaymentStrategy(e.target.value)} /></label>
              <ProductSelectField label="Advance Payments Adjustment" value={advancePaymentsAdjustment} options={ADVANCE_ADJUSTMENTS} onChange={setAdvancePaymentsAdjustment} />
              <label className="pw-field"><span>Pre-closure Interest Calculation</span><input value={preClosureInterest} onChange={(e) => setPreClosureInterest(e.target.value)} /></label>
              <label className="pw-field"><span>Interest Compounding On</span><input value={interestCompoundingOn} onChange={(e) => setInterestCompoundingOn(e.target.value)} /></label>
              <div className="pw-checkbox-grid">
                <label className="pw-checkbox-item"><input type="checkbox" checked={recalcOnRepayment} onChange={(e) => setRecalcOnRepayment(e.target.checked)} /> Recalculate Interest On Repayment</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={recalcOnAccrual} onChange={(e) => setRecalcOnAccrual(e.target.checked)} /> Recalculate Interest On Accrual</label>
              </div>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Guarantors and Collateral</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <ProductSelectField label="Guarantors" value={guarantors} options={GUARANTORS} onChange={setGuarantors} />
              <label className="pw-field"><span>Minimum Number Of Guarantors</span><input type="number" value={minGuarantors} onChange={(e) => setMinGuarantors(e.target.value)} /></label>
              <ProductSelectField label="Collateral Type" value={collateralType} options={COLLATERAL_TYPES} onChange={setCollateralType} />
              <label className="pw-field"><span>Collateral Ratio</span><input type="number" value={collateralRatio} onChange={(e) => setCollateralRatio(e.target.value)} /></label>
            </div>
          </div>
        </section>

        <footer className="pw-footer-card">
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => navigate('/settings/products')}>Cancel</ActionButton>
          <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving}>{saving ? <><span className="ui-spinner ui-spinner--inline" aria-hidden="true" /> Saving…</> : 'Save'}</ActionButton>
        </footer>
      </form>
    </section>
  );
}
