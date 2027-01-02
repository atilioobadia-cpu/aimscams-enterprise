import { PageHeader } from '../ui/PageHeader';

export default function TermsOfServicePage() {
  return (
    <div className="terms-of-service-page" style={{ maxWidth: 800, margin: '0 auto', padding: 'var(--space-4)' }}>
      <PageHeader title="Terms of Service" />
      <div style={{ lineHeight: 1.6, fontSize: 'var(--font-size-sm)' }}>
        <p><strong>Last updated:</strong> January 2027</p>

        <h2>1. Acceptance of Terms</h2>
        <p>
          By accessing and using AIMSCAMS Enterprise ("the System"), you agree to be bound by these
          Terms of Service. If you do not agree, do not use the System.
        </p>

        <h2>2. Description of Service</h2>
        <p>
          AIMSCAMS Enterprise is a cooperative and microfinance management system (CAMS) that provides
          member management, savings accounts, loan processing, accounting, and regulatory reporting
          for SACCOS and microfinance institutions in Tanzania.
        </p>

        <h2>3. User Accounts</h2>
        <ul>
          <li>Users are provisioned by institution administrators.</li>
          <li>You are responsible for maintaining the confidentiality of your credentials.</li>
          <li>You must not share your account with others.</li>
          <li>You must notify your administrator immediately if you suspect unauthorized access.</li>
          <li>Multi-factor authentication (OTP) is required for all sign-ins.</li>
        </ul>

        <h2>4. Acceptable Use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>Use the System for any unlawful purpose</li>
          <li>Attempt to gain unauthorized access to other users' data</li>
          <li>Manipulate financial transactions or records</li>
          <li>Upload malicious files or content</li>
          <li>Interfere with the System's operation or security</li>
          <li>Share or disclose confidential member data</li>
        </ul>

        <h2>5. Financial Transactions</h2>
        <ul>
          <li>Journalized financial transactions (deposits, withdrawals, disbursements, repayments, share operations, and reversals) are subject to maker-checker approval workflows where configured.</li>
          <li>Financial records are immutable once posted.</li>
          <li>Overpayments and write-offs require proper authorization.</li>
          <li>Interest rates and fees are configured by the institution.</li>
          <li>All amounts are in Tanzanian Shillings (TSh).</li>
        </ul>

        <h2>6. Data Accuracy</h2>
        <p>
          Users are responsible for ensuring the accuracy of data entered into the System.
          The institution is responsible for verifying member information, KYC documents,
          and financial records.
        </p>

        <h2>7. Limitation of Liability</h2>
        <p>
          The System is provided "as is" without warranties of any kind. We are not liable for
          any damages arising from the use or inability to use the System, including but not
          limited to financial losses, data loss, or business interruption.
        </p>

        <h2>8. Intellectual Property</h2>
        <p>
          The System and its original content, features, and functionality are owned by the
          institution and its licensors. You may not copy, modify, or distribute any part of
          the System without prior written consent.
        </p>

        <h2>9. Termination</h2>
        <p>
          Access may be revoked by your institution administrator at any time. Upon termination,
          your session will be invalidated and you will no longer have access to the System.
        </p>

        <h2>10. Changes to Terms</h2>
        <p>
          We reserve the right to modify these terms at any time. Changes will be posted on this
          page. Continued use of the System after changes constitutes acceptance.
        </p>

        <h2>11. Governing Law</h2>
        <p>
          These terms are governed by the laws of the United Republic of Tanzania.
        </p>

        <h2>12. Contact</h2>
        <p>
          For questions about these terms, contact your institution's administrator or system support.
        </p>
      </div>
    </div>
  );
}