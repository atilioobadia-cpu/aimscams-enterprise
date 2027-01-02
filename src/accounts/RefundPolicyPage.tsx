import { PageHeader } from '../ui/PageHeader';

export default function RefundPolicyPage() {
  return (
    <div className="refund-policy-page" style={{ maxWidth: 800, margin: '0 auto', padding: 'var(--space-4)' }}>
      <PageHeader title="Refund Policy" />
      <div style={{ lineHeight: 1.6, fontSize: 'var(--font-size-sm)' }}>
        <p><strong>Last updated:</strong> January 2027</p>

        <h2>1. Overview</h2>
        <p>
          This Refund Policy applies to all financial transactions processed through AIMSCAMS Enterprise,
          including savings deposits, loan repayments, fees, and charges. It outlines the conditions under
          which refunds, reversals, and corrections may be issued.
        </p>

        <h2>2. Transaction Reversals</h2>
        <ul>
          <li>Posted transactions cannot be deleted but may be reversed through the maker-checker workflow.</li>
          <li>Reversals require authorization from a user with the <code>transactions.reverse</code> permission.</li>
          <li>Reversed transactions create a corresponding contra-entry in the journal.</li>
          <li>The original transaction and its reversal are both retained in the audit trail.</li>
        </ul>

        <h2>3. Fee and Charge Refunds</h2>
        <ul>
          <li>Fees and charges assessed on loan accounts can be waived by authorized users.</li>
          <li>Waived charges are marked as "WAIVED" and do not affect the outstanding balance.</li>
          <li>Charge waivers require a reason and are recorded in the audit trail.</li>
          <li>Refunds of previously paid charges are processed as separate transactions.</li>
        </ul>

        <h2>4. Overpayment Handling</h2>
        <ul>
          <li>Overpayments (amounts exceeding the outstanding balance) are tracked as OverpaymentRecords.</li>
          <li>Overpayments can be resolved by: (a) refund to the member via an approved cash/bank ledger, or (b) credit to the member&apos;s active savings account, both subject to maker-checker approval.</li>
          <li>Resolution requires authorization and creates an audit trail.</li>
        </ul>

        <h2>5. Error Correction</h2>
        <ul>
          <li>Incorrectly posted transactions can be corrected through the reversal and re-posting workflow.</li>
          <li>All corrections are subject to maker-checker approval.</li>
          <li>The original and corrected transactions are both retained for audit purposes.</li>
        </ul>

        <h2>6. Loan Write-Off and Recovery</h2>
        <ul>
          <li>Written-off loans are subject to regulatory classification (substandard, doubtful, loss).</li>
          <li>Recovery of written-off amounts is tracked separately.</li>
          <li>Write-offs require proper authorization and documentation.</li>
        </ul>

        <h2>7. Processing Time</h2>
        <p>
          Refund and reversal requests are processed within 1-3 business days, subject to authorization
          and verification. Complex cases may require additional review.
        </p>

        <h2>8. Contact</h2>
        <p>
          For refund or reversal inquiries, contact your institution's administrator or the system support team.
        </p>
      </div>
    </div>
  );
}