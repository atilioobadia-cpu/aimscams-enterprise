import { jsPDF } from 'jspdf';
import { formatCurrency, formatInterestMethod } from './loanFormatters';

// biome-ignore lint/suspicious/noExplicitAny: backend payload shape is dynamic
export function downloadLoanApplicationPdf(data: any, documents: any[]) {
  const doc = new jsPDF();
  let y = 15;
  const line = (text: string, size = 10) => {
    doc.setFontSize(size);
    doc.setFont('helvetica', 'normal');
    doc.text(text, 14, y);
    y += size * 0.5 + 2;
  };
  const section = (title: string) => {
    y += 4;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(title, 14, y);
    y += 6;
    doc.setLineWidth(0.3);
    doc.line(14, y - 2, 196, y - 2);
  };

  // Header
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('MFSL MFI', 105, y, { align: 'center' });
  y += 6;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('P.O.BOX 22366', 105, y, { align: 'center' }); y += 4;
  doc.text('Email: abraham@wakandi.co.tz', 105, y, { align: 'center' }); y += 4;
  doc.text('Phone: +255 -694274431', 105, y, { align: 'center' }); y += 4;
  doc.text('Tax No: 178663445', 105, y, { align: 'center' }); y += 8;

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('Loan Application Summary', 105, y, { align: 'center' });
  y += 8;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}`, 14, y); y += 5;
  doc.text(`Loan Application Id: ${data.id}`, 14, y); y += 8;

  section('Loan applicant');
  line(`Name: ${data.memberName || 'N/A'}`);
  line(`Membership ID: ${data.memberNo || 'N/A'}`);
  line(`ID card number (NIDA): ${data.nomineeIdNumber || 'N/A'}`);
  y += 2;
  doc.setFontSize(9);
  doc.text(`Your loan application for ${data.productName || 'N/A'} with MFSL MFI has been successfully processed. To ensure you fully understand the loan terms, we have prepared this Loan Application Summary. This document contains all vital information about your loan. Please review the loan details carefully. If you agree to the terms, kindly sign at the bottom to finalize the loan agreement.`, 14, y, { maxWidth: 182 });
  y += 18;

  section('Loan Details summary');
  line(`Loan amount: ${formatCurrency(data.principalAmount)}`);
  line(`Loan term: ${data.tenure} ${data.tenurePeriod}`);
  line(`Interest rate type: ${formatInterestMethod(data.interestCalculationMethod)}`);
  line(`Interest: ${data.interestRate ?? 3.5}% per ${(data.interestRatePeriod || 'Month').toLowerCase()}`);
  line(`Grace period: ${data.gracePeriod ?? 0}`);
  line(`Payment destination: ${data.paymentDestination || 'N/A'}`);

  section('Fees and other Amounts');
  line('LOAN MANAGEMENT FEE: TZS 20,000.00');
  line('Life insurance: There is no life insurance on this loan.');
  line('Processing Fees: Applied at disbursement and per repayment transaction.');

  section('Loan Disbursement');
  line(`The loan amount of ${formatCurrency(data.principalAmount)} will be deposited into your bank account: ${data.bankAccountNumber || 'N/A'} at ${data.bankName || 'N/A'}.`);

  section('Next Of Kin Details');
  line(`Name: ${data.nomineeName || 'No Next of Kin registered'}`);
  line(`Phone: ${data.nomineePhone || 'N/A'}`);
  line(`Relation: ${data.nomineeRelation || 'N/A'}`);

  section('Collateral Information');
  line(data.hasCollateral ? 'Collateral registered.' : 'No collateral registered.');

  section('Purpose of the Loan');
  line(data.purpose || 'The purpose of the loan is not described.');

  section('Security for the Loan');
  line(data.remarks || 'No details is provided as security for the loan.');

  section('Loan issuer approval');
  line('By signing below, MFSL MFI acknowledges and approves the terms and conditions of this loan application and its associated processes.');
  line('Name of Official: ________________________');
  line('Signature: _______________________________  Date:__________________');

  section('Understanding and Legal Acknowledgment');
  doc.setFontSize(9);
  doc.text('This document and its loan summary are in English. Necessary steps have been taken to ensure I, the borrower, fully understand its content and details. By signing below, I acknowledge: a. The content and loan summary details have been explained to me. b. I have had the opportunity to ask questions and seek clarifications. c. I accept that this document is legally binding and commit to its terms.', 14, y, { maxWidth: 182 });
  y += 20;
  line(`Name: ${data.memberName}`);
  line('Signature: _______________________________  Date:_______________');

  y += 4;
  doc.setFontSize(8);
  doc.text('Page 1 of 1', 105, y, { align: 'center' });

  if (documents.length > 0) {
    y += 6;
    section('Uploaded Documents');
    documents.forEach((d) => {
      line(`${d.documentType || 'N/A'}: ${d.fileName || 'N/A'} (${d.uploadedAt ? new Date(d.uploadedAt).toLocaleString() : 'N/A'})`);
    });
  }

  doc.save(`loan-application-${data.id}.pdf`);
}
