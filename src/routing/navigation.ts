import {
  Award, Banknote, BarChart3, BookOpen, Box, Briefcase, Building2, Calculator, CircleCheck, ClipboardList, CreditCard,
  FileCheck, FileSpreadsheet, FileText, Grid2X2, Home, Landmark, Library, Lock, Mail, MessageCircle, Package, PhoneCall, PiggyBank,
  Receipt, RefreshCw, ScrollText, Settings, Shield, Smartphone, Upload, UserCog, UsersRound, WalletCards, Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { findRoute, type AppRoute } from './routes';

export type NavTarget = {
  label: string;
  path: string;
  icon: LucideIcon;
};

export type NavGroup = {
  label: string;
  icon: LucideIcon;
  children: NavTarget[];
};

export type NavItem = NavTarget | NavGroup;

export function isNavGroup(item: NavItem): item is NavGroup {
  return 'children' in item;
}

function target(path: string, fallback: string, icon: LucideIcon): NavTarget {
  return { path, label: findRoute(path)?.label ?? fallback, icon };
}

/**
 * Sidebar structure copied from the live Wakandi navigation. Ordering and
 * labels match the source; icons are the Enterprise icon set.
 */
export const navigation: readonly NavItem[] = [
  target('/dashboard', 'Dashboard', Home),
  target('/clients', 'Client', UsersRound),
  {
    label: 'Accounts',
    icon: Briefcase,
    children: [
      target('/account/loan-application', 'Applications', FileText),
      target('/account/loan', 'Loans', Landmark),
      target('/account/saving', 'Savings', PiggyBank),
      target('/account/shares', 'Shares', Award),
      target('/account/term-deposits', 'Term deposits', Lock),
      target('/account/collections', 'Collections', PhoneCall),
    ],
  },
  {
    label: 'Transactions',
    icon: Banknote,
    children: [
      target('/transaction/teller-transaction', 'Teller', CreditCard),
      target('/transaction/collection-sheet', 'Collection sheet', ClipboardList),
      target('/transaction/mobile-money', 'Mobile money', Smartphone),
      target('/transaction/online-transaction', 'Online', RefreshCw),
      target('/transaction/all-transaction', 'All', Receipt),
    ],
  },
  {
    label: 'Accounting',
    icon: Calculator,
    children: [
      target('/accounting/chart-of-accounts', 'Chart of accounts', Library),
      target('/accounting/entries', 'Entries', FileText),
      target('/accounting/ledger-entries', 'Ledger entries', ScrollText),
      target('/accounting/assets', 'Asset types', Box),
      target('/accounting/fixed-asset', 'Fixed asset', Building2),
      target('/accounting/reports', 'Reports', BarChart3),
    ],
  },
  target('/requests', 'Requests', Mail),
  target('/messages', 'Messages', MessageCircle),
  {
    label: 'Campaigns',
    icon: Grid2X2,
    children: [
      target('/campaigns', 'Run campaign', RefreshCw),
      target('/active-campaigns', 'Active campaigns', CircleCheck),
    ],
  },
  {
    label: 'Reports',
    icon: BarChart3,
    children: [
      target('/reports/loan', 'Loan', FileSpreadsheet),
      target('/reports/saving', 'Savings', PiggyBank),
      target('/reports/transaction', 'Transactions', Banknote),
      target('/reports/client', 'Client', UsersRound),
      target('/reports/msp', 'MSP', Shield),
      target('/reports/statement', 'Statement', FileText),
    ],
  },
  {
    label: 'Import',
    icon: Upload,
    children: [
      target('/import/member', 'Member', FileText),
      target('/import/account', 'Account', Receipt),
      target('/import/transaction', 'Transaction', ScrollText),
    ],
  },
  target('/core/wba/business-account', 'Business account', WalletCards),
  {
    label: 'Settings',
    icon: Settings,
    children: [
      target('/settings/account', 'General', Settings),
      target('/settings/regulatory-profile', 'Institution profile', Shield),
      target('/settings/accounting-settings', 'Accounting', BookOpen),
      target('/settings/branch', 'Branches', Building2),
      target('/settings/products', 'Products', Package),
      target('/settings/policies', 'Policies', FileCheck),
      target('/settings/auto-debit', 'Auto debit', RefreshCw),
      target('/settings/administrator', 'Users', UserCog),
      target('/settings/role', 'Roles', ScrollText),
      target('/settings/service-provider', 'Services', Wrench),
    ],
  },
];

/**
 * Every registered page is visible in the navigation. Permissions still gate
 * access, and the API remains the authorization boundary. Pages without backend
 * support display explicit unavailable states.
 */
export function isNavTargetVisible(route: AppRoute | undefined, can: (permission: string) => boolean) {
  if (!route) return false;
  return route.permission === null || can(route.permission);
}
