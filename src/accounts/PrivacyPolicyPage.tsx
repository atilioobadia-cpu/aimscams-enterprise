import { PageHeader } from '../ui/PageHeader';

export default function PrivacyPolicyPage() {
  return (
    <div className="privacy-policy-page" style={{ maxWidth: 800, margin: '0 auto', padding: 'var(--space-4)' }}>
      <PageHeader title="Privacy Policy" />
      <div style={{ lineHeight: 1.6, fontSize: 'var(--font-size-sm)' }}>
        <p><strong>Last updated:</strong> January 2027</p>

        <h2>1. Introduction</h2>
        <p>
          AIMSCAMS Enterprise ("we", "us", "our") is committed to protecting the privacy of our users.
          This Privacy Policy explains how we collect, use, store, and protect your personal information
          when you use our cooperative and microfinance management system.
        </p>

        <h2>2. Data We Collect</h2>
        <p>We collect the following types of personal data:</p>
        <ul>
          <li><strong>Identity data:</strong> Full name, national ID (NIN), tax ID (TIN), date of birth, gender</li>
          <li><strong>Contact data:</strong> Phone number, email address, physical address</li>
          <li><strong>Financial data:</strong> Account balances, transaction history, loan details, savings records</li>
          <li><strong>Employment data:</strong> Employer, occupation, income (for loan eligibility)</li>
          <li><strong>Next of kin:</strong> Names, relationships, contact details</li>
          <li><strong>Document data:</strong> KYC documents (ID copies, photos) uploaded during registration</li>
          <li><strong>Usage data:</strong> Login timestamps, session activity, audit trail</li>
        </ul>

        <h2>3. How We Use Your Data</h2>
        <p>Your personal data is used for:</p>
        <ul>
          <li>Member registration and identity verification (KYC)</li>
          <li>Processing savings deposits and withdrawals</li>
          <li>Loan application assessment and disbursement</li>
          <li>Financial reporting and regulatory compliance (BOT, MSP reports)</li>
          <li>Communication (OTP delivery, notifications)</li>
          <li>Audit trail and fraud prevention</li>
        </ul>

        <h2>4. Legal Basis</h2>
        <p>
          We process your personal data under the Tanzania Personal Data Protection Act (PDPA) 2022,
          based on: (a) contractual necessity for providing financial services, (b) legal obligation
          for regulatory compliance, and (c) legitimate interest for fraud prevention and system security.
        </p>

        <h2>5. Data Storage and Security</h2>
        <p>
          Your data is stored in a PostgreSQL database on a secured server. Access is controlled through
          role-based permissions, branch-level scoping, and institution-level isolation. All data in transit
          is encrypted via TLS/HTTPS. Session cookies are HttpOnly, Secure, and SameSite=Strict.
          This site uses strictly essential cookies for authentication and session management only.
          No tracking or advertising cookies are used.
        </p>

        <h2>6. Data Sharing</h2>
        <p>We share data with the following third parties:</p>
        <ul>
          <li><strong>SMTP provider:</strong> For OTP email delivery</li>
          <li><strong>Mobile money providers:</strong> M-Pesa, Tigo Pesa, Airtel Money (for mobile collections/disbursements)</li>
          <li><strong>Regulatory authorities:</strong> Bank of Tanzania (BOT) for MSP regulatory reports</li>
        </ul>
        <p>We do not sell or share your data for marketing purposes.</p>

        <h2>7. Data Retention</h2>
        <p>
          Financial transaction records are retained as required by Tanzanian financial regulations (minimum 7 years).
          Client profiles are retained for the duration of membership plus the regulatory retention period.
          Audit logs are retained for compliance purposes.
        </p>

        <h2>8. Your Rights</h2>
        <p>Under the Tanzania PDPA 2022, you have the right to:</p>
        <ul>
          <li>Access your personal data</li>
          <li>Request correction of inaccurate data</li>
          <li>Request deletion of your data (subject to regulatory retention requirements)</li>
          <li>Object to processing of your data</li>
          <li>Request data portability</li>
        </ul>
        <p>To exercise these rights, contact your institution's administrator.</p>

        <h2>9. Data Security Measures</h2>
        <ul>
          <li>Encrypted data in transit (HTTPS/TLS)</li>
          <li>Role-based access control with branch scoping</li>
          <li>Account lockout after failed attempts</li>
          <li>Session timeout and revocation</li>
          <li>Audit trail for all data access and modifications</li>
          <li>Database role separation (runtime vs. migration)</li>
          <li>Automated database backups (encrypted when backup passphrase encryption is configured)</li>
        </ul>

        <h2>10. Contact &amp; Data Protection Officer</h2>
        <p>
          For privacy-related inquiries or PDPA 2022 data rights requests, contact your institution&apos;s designated Data Protection Officer (DPO) or system administrator.
        </p>
      </div>
    </div>
  );
}