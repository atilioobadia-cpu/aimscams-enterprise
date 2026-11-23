import { useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { csrfHeaders } from '../api/csrf';
import { Modal } from '../ui/Modal';
import { useRouter } from '../routing/router';
import { ErrorState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import './ProductSettings.css';

type LoanProductFormPageProps = { productId?: string };

const TENURE_UNITS = ['Months', 'Weeks', 'Days'];
const INTEREST_RATE_TYPES = ['Fixed', 'Variable'];
const INTEREST_CALC_METHODS = ['Reducing Balance With Equal Installment', 'Reducing Balance With Equal Principal', 'Flat Rate'];
const CONFIGURE_TYPES = ['Accrual', 'Cash'];
const ACCRUAL_TERMS = ['On Due Date', 'On Disbursement'];
const REPAYMENT_STRATEGIES = ['Charges, Interest and Principal', 'Principal, Interest and Charges', 'Interest, Principal and Charges'];
const ADVANCE_ADJUSTMENTS = ['Adjust Next Installment', 'Adjust Last Installment', 'No Adjustment'];
const GUARANTORS = ['Others', 'Members', 'None'];
const COLLATERAL_TYPES = ['Others', 'Property', 'Vehicle', 'None'];

export default function LoanProductFormPage({ productId }: LoanProductFormPageProps) {
  const { navigate } = useRouter();
  const { show } = useToast();
  const editing = Boolean(productId);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
  const [enableMultipleDisbursements, setEnableMultipleDisbursements] = useState(false);
  const [enableMultipleLoans, setEnableMultipleLoans] = useState(false);
  const [quickLoan, setQuickLoan] = useState(false);
  const [excludeHolidays, setExcludeHolidays] = useState(false);

  // Interest
  const [interestRate, setInterestRate] = useState('0');
  const [interestRateType, setInterestRateType] = useState('Fixed');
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
        setName(data.name || '');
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
        interestRate: Number(interestRate),
        interestRateType,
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
        charges: [],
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
        throw new Error(err?.error || 'Failed to save.');
      }
      show(editing ? 'Loan product updated.' : 'Loan product created.', 'success');
      window.history.back();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to save.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading…" />;
  if (loadError) return <ErrorState message={loadError} />;

  return (
      <Modal
        title={editing ? 'Edit loan product' : 'Create loan product'}
        open
        onClose={() => navigate('/settings/products')}
        className="product-wizard"
        footer={<><ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => navigate('/settings/products')}>Cancel</ActionButton><ActionButton type="submit" form="loan-product-form" icon={<Save />} className="button-primary" disabled={saving}>{saving ? <><span className="ui-spinner" aria-hidden="true" /> Saving…</> : 'Save'}</ActionButton></>}
      >
        <form id="loan-product-form" className="product-form" onSubmit={handleSubmit}>
          <fieldset>
            <legend>Basic</legend>
            <label>Name *<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
            <label>Status
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                {!['Active', 'Inactive'].includes(status) && <option value={status}>{status}</option>}
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>
            <label>Loan Type<input value={loanType} onChange={(e) => setLoanType(e.target.value)} /></label>
          </fieldset>

          <fieldset>
            <legend>Terms</legend>
            <label>Minimum Loan Amount<input type="number" value={minLoanAmount} onChange={(e) => setMinLoanAmount(e.target.value)} /></label>
            <label>Maximum Loan Amount<input type="number" value={maxLoanAmount} onChange={(e) => setMaxLoanAmount(e.target.value)} /></label>
            <label>Tenure Min<input type="number" value={tenureMin} onChange={(e) => setTenureMin(e.target.value)} /></label>
            <label>Tenure Max<input type="number" value={tenureMax} onChange={(e) => setTenureMax(e.target.value)} /></label>
            <label>Tenure Unit
              <select value={tenureUnit} onChange={(e) => setTenureUnit(e.target.value)}>
                {TENURE_UNITS.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label>Grace Period<input type="number" value={gracePeriod} onChange={(e) => setGracePeriod(e.target.value)} /></label>
            <label><input type="checkbox" checked={interestOnGrace} onChange={(e) => setInterestOnGrace(e.target.checked)} /> Interest On Grace Period</label>
            <label>Multiplier On Savings<input type="number" value={multiplierOnSavings} onChange={(e) => setMultiplierOnSavings(e.target.value)} /></label>
            <label>Multiplier On Shares<input type="number" value={multiplierOnShares} onChange={(e) => setMultiplierOnShares(e.target.value)} /></label>
          </fieldset>

          <fieldset>
            <legend>Settings</legend>
            <label>Before Due Date Notification Days<input type="number" value={beforeDueDateNotif} onChange={(e) => setBeforeDueDateNotif(e.target.value)} /></label>
            <label>Grace Period Before Arrear<input type="number" value={gracePeriodBeforeArrear} onChange={(e) => setGracePeriodBeforeArrear(e.target.value)} /></label>
            <label>Over Due Date Notification Days<input type="number" value={overDueDateNotif} onChange={(e) => setOverDueDateNotif(e.target.value)} /></label>
            <label>Days Before NPA<input type="number" value={daysBeforeNPA} onChange={(e) => setDaysBeforeNPA(e.target.value)} /></label>
            <label>After Default Notification Days<input type="number" value={afterDefaultNotif} onChange={(e) => setAfterDefaultNotif(e.target.value)} /></label>
            <label>Loan Provisioning<input value={loanProvisioning} onChange={(e) => setLoanProvisioning(e.target.value)} /></label>
            <label><input type="checkbox" checked={enableMultipleDisbursements} onChange={(e) => setEnableMultipleDisbursements(e.target.checked)} /> Enable Multiple Disbursements</label>
            <label><input type="checkbox" checked={enableMultipleLoans} onChange={(e) => setEnableMultipleLoans(e.target.checked)} /> Enable Multiple Loans</label>
            <label><input type="checkbox" checked={quickLoan} onChange={(e) => setQuickLoan(e.target.checked)} /> Quick Loan</label>
            <label><input type="checkbox" checked={excludeHolidays} onChange={(e) => setExcludeHolidays(e.target.checked)} /> Exclude holidays on arrears</label>
          </fieldset>

          <fieldset>
            <legend>Interest</legend>
            <label>Interest Rate<input type="number" step="0.1" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} /></label>
            <label>Interest Rate Type
              <select value={interestRateType} onChange={(e) => setInterestRateType(e.target.value)}>
                {INTEREST_RATE_TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label>Interest Rate Calculation Method
              <select value={interestCalcMethod} onChange={(e) => setInterestCalcMethod(e.target.value)}>
                {INTEREST_CALC_METHODS.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label><input type="checkbox" checked={fixedYearlyInterest} onChange={(e) => setFixedYearlyInterest(e.target.checked)} /> Fixed Yearly Interest</label>
            <label>Configure Type
              <select value={configureType} onChange={(e) => setConfigureType(e.target.value)}>
                {CONFIGURE_TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label>Accrual Interest Calculation Term
              <select value={accrualTerm} onChange={(e) => setAccrualTerm(e.target.value)}>
                {ACCRUAL_TERMS.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label><input type="checkbox" checked={accrueAfterMaturity} onChange={(e) => setAccrueAfterMaturity(e.target.checked)} /> Accrue interest after maturity</label>
            <label>% cap on principal<input type="number" value={capOnPrincipal} onChange={(e) => setCapOnPrincipal(e.target.value)} /></label>
          </fieldset>

          <fieldset>
            <legend>Repayments</legend>
            <label>Repayment Strategy
              <select value={repaymentStrategy} onChange={(e) => setRepaymentStrategy(e.target.value)}>
                {REPAYMENT_STRATEGIES.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label>Advance Payment Strategy<input value={advancePaymentStrategy} onChange={(e) => setAdvancePaymentStrategy(e.target.value)} /></label>
            <label>Advance Payments Adjustment
              <select value={advancePaymentsAdjustment} onChange={(e) => setAdvancePaymentsAdjustment(e.target.value)}>
                {ADVANCE_ADJUSTMENTS.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label>Pre-closure Interest Calculation<input value={preClosureInterest} onChange={(e) => setPreClosureInterest(e.target.value)} /></label>
            <label><input type="checkbox" checked={recalcOnRepayment} onChange={(e) => setRecalcOnRepayment(e.target.checked)} /> Recalculate Interest On Repayment</label>
            <label><input type="checkbox" checked={recalcOnAccrual} onChange={(e) => setRecalcOnAccrual(e.target.checked)} /> Recalculate Interest On Accrual</label>
            <label>Interest Compounding On<input value={interestCompoundingOn} onChange={(e) => setInterestCompoundingOn(e.target.value)} /></label>
          </fieldset>

          <fieldset>
            <legend>Guarantors and Collateral</legend>
            <label>Guarantors
              <select value={guarantors} onChange={(e) => setGuarantors(e.target.value)}>
                {GUARANTORS.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label>Minimum Number Of Guarantors<input type="number" value={minGuarantors} onChange={(e) => setMinGuarantors(e.target.value)} /></label>
            <label>Collateral Type
              <select value={collateralType} onChange={(e) => setCollateralType(e.target.value)}>
                {COLLATERAL_TYPES.map((t) => (<option key={t} value={t}>{t}</option>))}
              </select>
            </label>
            <label>Collateral Ratio<input type="number" value={collateralRatio} onChange={(e) => setCollateralRatio(e.target.value)} /></label>
          </fieldset>

        </form>
      </Modal>
  );
}
