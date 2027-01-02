import { Shield } from 'lucide-react';
import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'MSP01 Report', route: '/reports/msp/MSP01', desc: 'TCDC-MSP01 Statement of Financial Position' },
  { title: 'MSP02 Report', route: '/reports/msp/MSP02', desc: 'TCDC-MSP02 Statement of Comprehensive Income' },
  { title: 'MSP03 MFI Report', route: '/reports/msp/MSP03MFI', desc: 'BoT-MSP03-MFI Sectoral Classification of Loans' },
  { title: 'MSP03 Type1 Report', route: '/reports/msp/MSP03Type1', desc: 'TCDC-MSP03-T1 Loans & Interest Schedule (Type 1)' },
  { title: 'MSP03 Type2 Report', route: '/reports/msp/MSP03Type2', desc: 'TCDC-MSP03-T2 Loans & Interest Schedule (Type 2)' },
  { title: 'MSP04 MFI Report', route: '/reports/msp/MSP04MFI', desc: 'BoT-MSP04-MFI Quarterly Interest Rates & Borrowings' },
  { title: 'MSP04 Report', route: '/reports/msp/MSP04', desc: 'TCDC-MSP04 Weighted Average Interest Rates' },
  { title: 'MSP05 MFI Report', route: '/reports/msp/MSP05MFI', desc: 'BoT-MSP05-MFI Quarterly Liquidity & Asset Quality' },
  { title: 'MSP05 Report', route: '/reports/msp/MSP05', desc: 'TCDC-MSP05 Sectoral Loans & Savings Schedule' },
  { title: 'MSP06 Report', route: '/reports/msp/MSP06', desc: 'TCDC-MSP06 Loans to Insiders and Related Parties' },
  { title: 'MSP07 Report', route: '/reports/msp/MSP07', desc: 'TCDC-MSP07 Top Borrowers & Concentration Schedule' },
  { title: 'MSP08 Report', route: '/reports/msp/MSP08', desc: 'TCDC-MSP08 Liquidity & Reserve Requirement Schedule' },
  { title: 'MSP09 MFI Report', route: '/reports/msp/MSP09MFI', desc: 'BoT-MSP09-MFI Quarterly Capital Adequacy Return' },
  { title: 'MSP09 Report', route: '/reports/msp/MSP09', desc: 'TCDC-MSP09 Core Capital & Institutional Reserves' },
  { title: 'MSP10 Report', route: '/reports/msp/MSP10', desc: 'TCDC-MSP10 Monthly Complaints Register' },
  { title: 'MSP10 MFI Report', route: '/reports/msp/MSP10MFI', desc: 'BoT-MSP10-MFI Quarterly Consumer Protection Return' },
  { title: 'MSP11 Report', route: '/reports/msp/MSP11', desc: 'TCDC-MSP11 Deposits and Loans in Banks and Financial Institutions' },
];

export default function MspReportsHub() {
  return <ReportCategoryHub title="MSP Regulatory Reports" reports={reports} defaultIcon={Shield} />;
}
