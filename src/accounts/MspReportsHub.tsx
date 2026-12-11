import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'MSP01 Report', route: '/reports/msp/MSP01' },
  { title: 'MSP02 Report', route: '/reports/msp/MSP02' },
  { title: 'MSP03 MFI Report', route: '/reports/msp/MSP03MFI' },
  { title: 'MSP03 Type1 Report', route: '/reports/msp/MSP03Type1' },
  { title: 'MSP03 Type2 Report', route: '/reports/msp/MSP03Type2' },
  { title: 'MSP04 MFI Report', route: '/reports/msp/MSP04MFI' },
  { title: 'MSP04 Report', route: '/reports/msp/MSP04' },
  { title: 'MSP05 MFI Report', route: '/reports/msp/MSP05MFI' },
  { title: 'MSP05 Report', route: '/reports/msp/MSP05' },
  { title: 'MSP06 Report', route: '/reports/msp/MSP06' },
  { title: 'MSP07 Report', route: '/reports/msp/MSP07' },
  { title: 'MSP08 Report', route: '/reports/msp/MSP08' },
  { title: 'MSP09 MFI Report', route: '/reports/msp/MSP09MFI' },
  { title: 'MSP09 Report', route: '/reports/msp/MSP09' },
  { title: 'MSP10 Report', route: '/reports/msp/MSP10' },
  { title: 'MSP10 MFI Report', route: '/reports/msp/MSP10MFI' },
  { title: 'MSP11 Report', route: '/reports/msp/MSP11' },
];

export default function MspReportsHub() {
  return <ReportCategoryHub title="MSP reports" reports={reports} />;
}