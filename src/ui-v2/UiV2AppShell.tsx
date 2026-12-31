import type * as React from 'react';
import { Link, useLocation, useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarProvider, SidebarRail, SidebarTrigger,
} from '@/components/ui/sidebar';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { Activity, ArrowLeftRight, BookOpen, Briefcase, ChevronDown, ChevronRight, FileText, Import, LogOut, Mail, Megaphone, Settings, UserRound, Users, Wallet } from 'lucide-react';
import logo from '../assets/mfsl_logo_systm.png';

type NavLeaf = { label: string; to: string };
type NavItem = { label: string; to?: string; icon: React.ComponentType<{ className?: string }>; children?: NavLeaf[] };

const nav: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: Activity },
  { label: 'Client', to: '/clients', icon: Users },
  { label: 'Accounts', icon: Wallet, children: [
    { label: 'Applications', to: '/account/loan-application' },
    { label: 'Loans', to: '/account/loan' },
    { label: 'Savings', to: '/account/saving' },
    { label: 'Savings transactions', to: '/account/saving/transactions' },
    { label: 'Member exit', to: '/account/member-exit' },
    { label: 'Early settlement', to: '/account/early-settlement' },
    { label: 'Write-off and recovery', to: '/account/write-off' },
    { label: 'Guarantors', to: '/account/guarantors' },
    { label: 'Group membership', to: '/account/groups' },
    { label: 'Arrears classification', to: '/account/arrears' },
    { label: 'Overpayments', to: '/account/overpayments' },
    { label: 'Restructuring', to: '/account/restructuring' },
  ]},
  { label: 'Transactions', icon: ArrowLeftRight, children: [
    { label: 'Teller', to: '/transaction/teller-transaction' },
    { label: 'Online', to: '/transaction/online-transaction' },
    { label: 'All', to: '/transaction/all-transaction' },
  ]},
  { label: 'Accounting', icon: BookOpen, children: [
    { label: 'Chart of accounts', to: '/accounting/chart-of-accounts' },
    { label: 'Entries', to: '/accounting/entries' },
    { label: 'Ledger entries', to: '/accounting/ledger-entries' },
    { label: 'Asset types', to: '/accounting/assets' },
    { label: 'Fixed asset', to: '/accounting/fixed-asset' },
    { label: 'Reports', to: '/accounting/reports' },
  ]},
  { label: 'Requests', to: '/requests', icon: FileText },
  { label: 'Messages', to: '/messages', icon: Mail },
  { label: 'Campaigns', icon: Megaphone, children: [
    { label: 'Run campaign', to: '/campaigns' },
    { label: 'Active campaigns', to: '/active-campaigns' },
  ]},
  { label: 'Reports', icon: FileText, children: [
    { label: 'Loan', to: '/reports/loan' },
    { label: 'Savings', to: '/reports/saving' },
    { label: 'Transactions', to: '/reports/transaction' },
    { label: 'Client', to: '/reports/client' },
    { label: 'MSP', to: '/reports/msp' },
    { label: 'Statement', to: '/reports/statement' },
  ]},
  { label: 'Import', icon: Import, children: [
    { label: 'Member', to: '/import/member' },
    { label: 'Account', to: '/import/account' },
    { label: 'Transaction', to: '/import/transaction' },
  ]},
  { label: 'Business account', to: '/core/wba/business-account', icon: Briefcase },
  { label: 'Settings', icon: Settings, children: [
    { label: 'General', to: '/settings/account' },
    { label: 'Institution profile', to: '/settings/regulatory-profile' },
    { label: 'Accounting', to: '/settings/accounting-settings' },
    { label: 'Branches', to: '/settings/branch' },
    { label: 'Products', to: '/settings/products' },
    { label: 'Policies', to: '/settings/policies' },
    { label: 'Auto debit', to: '/settings/auto-debit' },
    { label: 'Users', to: '/settings/administrator' },
    { label: 'Roles', to: '/settings/role' },
    { label: 'Services', to: '/settings/service-provider' },
  ]},
];

export function UiV2AppShell({ children, title }: { children: React.ReactNode; title: string }) {
  const { user, signOut } = useAuth();
  const { navigate } = useRouter();
  const { pathname } = useLocation();
  const displayName = user?.name?.trim() || 'Account';
  const branch = user?.branchNames?.[0] || (user?.hasAccessToAllBranches ? 'All branches' : 'Branch');

  return (
    <SidebarProvider className="ui-v2-root" style={{ fontFamily: 'Roboto, sans-serif' }}>
      <Sidebar collapsible="icon" className="border-r border-[var(--color-border)] bg-[var(--color-surface)]">
        <SidebarHeader className="h-12 border-b border-[var(--color-border)] px-3 py-2">
          <div className="flex h-full items-center gap-2 px-1">
            <img src={logo} alt="Mafanikio" className="h-7 w-auto max-w-[140px] object-contain" />
          </div>
        </SidebarHeader>
        <SidebarContent className="px-2 py-2">
          <SidebarGroup className="p-0">
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {nav.map((item) => item.children ? (
                  <Collapsible key={item.label} defaultOpen={item.children.some(c => pathname === c.to || pathname.startsWith(c.to + '/'))} className="group/collapsible">
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton tooltip={item.label} className="h-[34px] rounded-md px-2 text-[13px] text-[var(--color-text)] hover:bg-[var(--color-app-bg)] hover:text-[var(--color-text)]">
                          <item.icon className="size-4 text-[var(--color-text-muted)]" />
                          <span>{item.label}</span>
                          <ChevronRight className="ml-auto size-4 text-slate-400 transition-transform duration-150 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub className="mx-0 ml-4 mr-0 mt-1 gap-0.5 border-l border-[var(--color-border)] pl-2 pr-0">
                          {item.children.map((child) => {
                            const active = pathname === child.to || pathname.startsWith(child.to + '/');
                            return (
                              <SidebarMenuSubItem key={child.to}>
                                <SidebarMenuSubButton asChild isActive={active} className="h-[30px] rounded-md px-2 text-[12px] text-[var(--color-text-muted)] hover:bg-[var(--color-app-bg)] hover:text-[var(--color-text)] data-[active=true]:bg-[var(--color-hover)] data-[active=true]:text-[var(--color-blue)]">
                                  <Link to={child.to}><span>{child.label}</span></Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            );
                          })}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                ) : (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton asChild isActive={item.to ? pathname === item.to || pathname.startsWith(item.to + '/') : false} tooltip={item.label} className="h-[34px] rounded-md px-2 text-[13px] text-[var(--color-text)] hover:bg-[var(--color-app-bg)] hover:text-[var(--color-text)] data-[active=true]:bg-[var(--color-hover)] data-[active=true]:text-[var(--color-blue)]">
                      <Link to={item.to ?? '/dashboard'}><item.icon className="size-4 text-[var(--color-text-muted)]" /><span>{item.label}</span></Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="border-t border-[var(--color-border)] p-2 text-xs text-[var(--color-text-muted)]">
          <div className="px-2 py-1 truncate">AIMSCAMS Enterprise</div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset className="bg-[var(--color-app-bg)] min-w-0">
        <header className="sticky top-0 z-20 flex h-12 items-center gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4">
          <SidebarTrigger className="-ml-1 h-8 w-8 rounded-md text-[var(--color-text-muted)] hover:bg-[var(--color-surface-3)] hover:text-[var(--color-text)]" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <div className="text-sm font-medium text-slate-800">{title}</div>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden md:flex h-8 items-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs text-[var(--color-text-muted)]">English</div>
            <div className="hidden sm:flex h-8 items-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-text-muted)]">{branch}</div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 gap-2 rounded-md px-2 hover:bg-[var(--color-surface-3)]">
                  <Avatar className="h-6 w-6 border border-sky-100">
                    <AvatarFallback className="bg-[var(--color-hover)] text-[var(--color-blue)] text-[11px]"><UserRound size={13} /></AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline max-w-[160px] truncate text-[13px] font-medium text-[var(--color-text)]">{displayName}</span>
                  <ChevronDown size={14} className="text-slate-400" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="w-60 bg-[var(--color-surface)] border-[var(--color-border)] shadow-lg">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-slate-800">{displayName}</span>
                    {user?.email && <span className="text-xs text-[var(--color-text-muted)] break-all">{user.email}</span>}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled className="text-[var(--color-text-muted)]">My groups</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={(e) => { e.preventDefault(); void signOut().then((result) => { if (result.ok) navigate('/access', { replace: true }); }); }} className="cursor-pointer">
                  <LogOut size={14} />Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <div className="flex-1 min-w-0 overflow-y-auto">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}


