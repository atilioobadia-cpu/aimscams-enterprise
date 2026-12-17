import { useEffect, useState, type CSSProperties } from 'react';
import { ChevronRight, ChevronDown, Plus, FolderPlus, Pencil, ArrowLeft, RotateCcw } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './coa.css';
import CoaDialog from './CoaDialog';

function toSentenceCase(str: string): string {
  const normalized = str.trim().toLocaleLowerCase();
  return normalized ? normalized[0].toLocaleUpperCase() + normalized.slice(1) : normalized;
}

type CoaGroupRecord = { id: string; name: string; code: string; groupType: string; parentGroupId: string | null; sortOrder: number; isActive: boolean };
type CoaLedgerRecord = { id: string; name: string; code: string; groupId: string; description: string | null; isActive: boolean; openingBalanceMinorUnits?: number | null; openingBalanceDc?: string; debitMinorUnits?: number | null; creditMinorUnits?: number | null };

type CoaNode = {
  id: string;
  name: string;
  code: string;
  type: 'Group' | 'Ledger';
  category: string;
  openingBalance: string;
  closingBalance: string;
  openingBalanceMinor: number | null;
  closingBalanceMinor: number | null;
  children: CoaNode[];
};

function normalizeGroupType(type: string): string {
  const t = type.trim().toLowerCase();
  if (t === 'asset' || t === 'assets') return 'Assets';
  if (t === 'liability' || t === 'liabilities' || t === 'liabilities and owners equity') return 'Liabilities and Owners Equity';
  if (t === 'equity' || t === 'capital account') return 'Capital Account';
  if (t === 'income' || t === 'incomes') return 'Incomes';
  if (t === 'expense' || t === 'expenses') return 'Expenses';
  return type.trim();
}

function buildTree(groups: CoaGroupRecord[], ledgers: CoaLedgerRecord[]): CoaNode[] {
  const nodes = new Map<string, CoaNode>();
  for (const group of groups) {
    nodes.set(group.id, { id: group.id, name: group.name, code: group.code, type: 'Group', category: normalizeGroupType(group.groupType), openingBalance: '—', closingBalance: '—', openingBalanceMinor: null, closingBalanceMinor: null, children: [] });
  }

  for (const ledger of ledgers) {
    const parent = nodes.get(ledger.groupId);
    if (!parent) continue;
    const opening = ledger.openingBalanceMinorUnits == null ? '—' : 'TZS ' + (ledger.openingBalanceMinorUnits / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (ledger.openingBalanceDc === 'Credit' ? 'Cr' : 'Dr');
    const debit = ledger.debitMinorUnits ?? 0;
    const credit = ledger.creditMinorUnits ?? 0;
    const openingMinor = ledger.openingBalanceMinorUnits ?? 0;
    const openingSign = ledger.openingBalanceDc === 'Credit' ? -1 : 1;
    const openingSigned = openingSign * openingMinor;
    const closingMinor = openingSigned + debit - credit;
    const closing = (debit === 0 && credit === 0 && openingMinor === 0) ? '—' : 'TZS ' + (Math.abs(closingMinor) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (closingMinor >= 0 ? 'Dr' : 'Cr');
    parent.children.push({ id: ledger.id, name: ledger.name, code: ledger.code, type: 'Ledger', category: parent.category, openingBalance: opening, closingBalance: closing, openingBalanceMinor: openingSigned, closingBalanceMinor: closingMinor, children: [] });
  }

  const topLevelByType = new Map<string, CoaNode[]>();
  const sortOrderById = new Map(groups.map((group) => [group.id, group.sortOrder]));
  for (const group of groups) {
    const node = nodes.get(group.id);
    if (!node) continue;

    const parent = group.parentGroupId ? nodes.get(group.parentGroupId) : undefined;
    if (parent && parent.id !== node.id) {
      parent.children.push(node);
      continue;
    }

    const normalized = normalizeGroupType(group.groupType);
    const topLevel = topLevelByType.get(normalized) ?? [];
    topLevel.push(node);
    topLevelByType.set(normalized, topLevel);
  }

  const order = ['Assets', 'Liabilities and Owners Equity', 'Capital Account', 'Incomes', 'Expenses'];

  function aggregateBalances(node: CoaNode): void {
    if (node.children.length === 0) return;
    let opening = 0;
    let closing = 0;
    let hasOpening = false;
    let hasClosing = false;
    for (const child of node.children) {
      aggregateBalances(child);
      if (child.openingBalanceMinor != null) { opening += child.openingBalanceMinor; hasOpening = true; }
      if (child.closingBalanceMinor != null) { closing += child.closingBalanceMinor; hasClosing = true; }
    }
    if (hasOpening) {
      node.openingBalanceMinor = opening;
      node.openingBalance = 'TZS ' + (Math.abs(opening) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (opening >= 0 ? 'Dr' : 'Cr');
    }
    if (hasClosing) {
      node.closingBalanceMinor = closing;
      node.closingBalance = 'TZS ' + (Math.abs(closing) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + (closing >= 0 ? 'Dr' : 'Cr');
    }
  }

  const tree = [...topLevelByType.entries()]
    .sort(([a], [b]) => {
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    })
    .flatMap(([category, categoryRoots]) => {
      categoryRoots.sort((a, b) => (sortOrderById.get(a.id) ?? 0) - (sortOrderById.get(b.id) ?? 0));
      const categoryRootIndex = categoryRoots.findIndex((root) => toSentenceCase(root.name) === toSentenceCase(category));
      if (categoryRootIndex >= 0) {
        const [categoryRoot] = categoryRoots.splice(categoryRootIndex, 1);
        categoryRoot.children.push(...categoryRoots);
        return [categoryRoot];
      }
      return [{
        id: 'vparent-' + category,
        name: category,
        code: '',
        type: 'Group' as const,
        category,
        openingBalance: '—',
        closingBalance: '—',
        openingBalanceMinor: null,
        closingBalanceMinor: null,
        children: categoryRoots,
      }];
    });

  tree.forEach(aggregateBalances);
  return tree;
}

function TreeNode({ node, depth = 0, onSelect, onEditLedger }: { node: CoaNode; depth?: number; onSelect: (node: CoaNode) => void; onEditLedger: (node: CoaNode) => void }) {
  const [expanded, setExpanded] = useState(false);
  const hasChildren = node.children.length > 0;
  const treeNodeStyle = {
    '--coa-row-indent': `${depth * 28}px`,
    '--coa-guide-position': `${depth * 28}px`,
    '--coa-child-guide': `${(depth + 1) * 28}px`,
  } as CSSProperties;

  return (
    <div className="coa-tree-node" data-depth={depth} style={treeNodeStyle}>
      <div className={`coa-tree-row${depth === 0 ? ' is-root' : ''}`}>
        <div className="coa-tree-account">
          <span className="coa-tree-toggle-slot">
            {hasChildren && (
              <button
                type="button"
                className="coa-tree-toggle"
                aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.name}`}
                aria-expanded={expanded}
                onClick={() => setExpanded((open) => !open)}
              >
                {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>
            )}
          </span>
          {depth > 0 ? (
            <button type="button" className="coa-tree-entry" aria-label={`Open statement for ${node.name}`} onClick={() => onSelect(node)}>{toSentenceCase(node.name)}</button>
          ) : (
            <span className="coa-tree-root">{toSentenceCase(node.name)}</span>
          )}
        </div>
        <span className="coa-tree-code">{node.code || '—'}</span>
        <span className="coa-tree-type">{node.type}</span>
        <span className={`coa-tree-balance${node.openingBalance === '—' ? ' is-empty' : ''}`}>{node.openingBalance}</span>
        <span className={`coa-tree-balance${node.closingBalance === '—' ? ' is-empty' : ''}`}>{node.closingBalance}</span>
        <span className="coa-tree-actions">{node.type === 'Ledger' ? <RowActionsMenu ariaLabel={`Actions for ${node.name}`} items={[{ ariaLabel: `Edit ledger ${node.name}`, label: 'Edit ledger', onSelect: () => onEditLedger(node) }]} /> : null}</span>
      </div>
      {expanded && hasChildren && <div className="coa-tree-children">
        {node.children.map((child) => <TreeNode key={child.id} node={child} depth={depth + 1} onSelect={onSelect} onEditLedger={onEditLedger} />)}
      </div>}
    </div>
  );
}

export default function ChartOfAccountsPage() {
  const [groups, setGroups] = useState<CoaGroupRecord[]>([]);
  const [ledgers, setLedgers] = useState<CoaLedgerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [period, setPeriod] = useState('2026');
  const [selectedNode, setSelectedNode] = useState<CoaNode | null>(null);
  const [view, setView] = useState<'tree' | 'statement'>('tree');
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [showAddLedger, setShowAddLedger] = useState(false);
  const [editingLedger, setEditingLedger] = useState<CoaLedgerRecord | null>(null);
const [repairing, setRepairing] = useState(false);
  const tree = buildTree(groups, ledgers);

const primaryGroupNames = ['Assets', 'Liabilities', 'Equity', 'Income', 'Expense'] as const;
async function repairHierarchy() {
  setRepairing(true);
  setError(null);
  try {
    const current = await apiGet<CoaGroupRecord[]>('/api/accounting/groups');
    const primaryByName = new Map<string, CoaGroupRecord>();
    for (const name of primaryGroupNames) {
      const existing = current.find((group) => group.name === name && group.parentGroupId === null);
      if (existing) {
        primaryByName.set(name, existing);
        continue;
      }
      const created = await apiSend<CoaGroupRecord>('POST', '/api/accounting/groups', {
        name,
        code: '',
        groupType: name === 'Assets' ? 'Asset' : name === 'Liabilities' ? 'Liability' : name === 'Equity' ? 'Equity' : name === 'Income' ? 'Income' : 'Expense',
        parentGroupId: null,
        sortOrder: primaryGroupNames.indexOf(name) * 1000,
      });
      primaryByName.set(name, created);
    }
    const typeToPrimary: Record<string, string> = {
      Asset: 'Assets',
      Liability: 'Liabilities',
      Equity: 'Equity',
      Income: 'Income',
      Expense: 'Expense',
    };
    for (const group of current) {
      if (primaryByName.has(group.name) && group.parentGroupId === null) continue;
      if (group.parentGroupId !== null) continue;
      const primaryName = typeToPrimary[group.groupType];
      if (!primaryName) continue;
      const primary = primaryByName.get(primaryName);
      if (!primary || primary.id === group.id) continue;
      await apiSend('PUT', `/api/accounting/groups/${group.id}`, {
        name: group.name,
        code: group.code,
        groupType: group.groupType,
        parentGroupId: primary.id,
        clearParent: false,
        sortOrder: group.sortOrder,
        isActive: group.isActive,
      });
    }
    setRefreshKey((key) => key + 1);
  } catch (failure: unknown) {
    setError(isApiError(failure) ? failure.message : 'Could not repair the chart of accounts hierarchy.');
  } finally {
    setRepairing(false);
  }
}

  // biome-ignore lint/correctness/useExhaustiveDependencies: refreshKey intentionally reloads the COA after save.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setForbidden(false);
    Promise.all([
      apiGet<CoaGroupRecord[]>('/api/accounting/groups', controller.signal),
      apiGet<CoaLedgerRecord[]>('/api/accounting/ledgers', controller.signal),
    ])
      .then(([groupRows, ledgerRows]) => {
        if (controller.signal.aborted) return;
        setGroups(groupRows);
        setLedgers(ledgerRows);
        setError(null);
        setForbidden(false);
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        if (isApiError(failure) && failure.status === 403) setForbidden(true);
        else setError(isApiError(failure) ? failure.message : 'Could not load the chart of accounts.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refreshKey]);

  function handleSelect(node: CoaNode) {
    setSelectedNode(node);
    setView('statement');
  }

  function handleBack() {
    setView('tree');
    setSelectedNode(null);
  }

  if (forbidden) return <ForbiddenState message="Your role cannot view the chart of accounts." />;
  if (error) return <ErrorState message={error} />;
  if (loading) return <LoadingState label="Loading chart of accounts…" />;

  if (view === 'statement' && selectedNode) {
    return (
      <>
        <div className="shell-heading">
          <div>
            <h1>Chart of accounts</h1>
          </div>
        </div>
        <section className="shell-panel" aria-label="Ledger statement">
          <div className="shell-panel-header">
            <h2 id="coa-statement-title">{selectedNode.type === 'Group' ? 'Group' : 'Ledger'} Statement</h2>
            <div className="panel-actions">
              <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={handleBack}>Back to chart</ActionButton>
            </div>
          </div>
          <div style={{ padding: 'var(--space-3) var(--space-4)' }}>
            <p style={{ color: 'var(--color-text)', fontSize: 'var(--font-size-base)', fontWeight: 600, margin: '0 0 var(--space-3)' }}>
              {selectedNode.type === 'Group' ? 'Group' : 'Ledger'} Statement for [{selectedNode.code || selectedNode.name}] {selectedNode.name}
            </p>
            <EmptyState title="Statement unavailable." description="This view does not load journal entries for the selected account." />
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Chart of accounts</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Chart of accounts">
        <div className="shell-panel-header">
          <div className="panel-actions">
            <ActionButton type="button" icon={<FolderPlus />} className="button-secondary" onClick={() => setShowAddGroup(true)}>Add group</ActionButton>
<ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => void repairHierarchy()} disabled={repairing}>{repairing ? 'Repairing…' : 'Repair hierarchy'}</ActionButton>
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowAddLedger(true)} disabled={groups.length === 0} title={groups.length === 0 ? 'Add a group before adding a ledger.' : undefined}>Add ledger</ActionButton>
            <ActionButton type="button" icon={<Pencil />} className="button-secondary" disabled title="Category management is unavailable.">Manage categories</ActionButton>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
          <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>Period:</span>
          <PopupSelect
            ariaLabel="Accounting period"
            value={period}
            onChange={setPeriod}
            options={[{ value: '2026', label: '01-Jan-2026 to 31-Dec-2026' }]}
          />
        </div>
        <div className="coa-tree-scroll">
          <div className="coa-table-header">
            <span>Account Name</span>
            <span>Code</span>
            <span>Type</span>
            <span>O/P Balance (TZS)</span>
            <span>C/L Balance (TZS)</span>
            <span>Actions</span>
          </div>
          {tree.length === 0 ? <EmptyState title="No chart accounts are configured." description="Groups and ledger accounts will appear here when configured in the backend." /> : tree.map((node) => (
            <TreeNode key={node.id} node={node} depth={0} onSelect={handleSelect} onEditLedger={(selected) => {
              const ledger = ledgers.find((item) => item.id === selected.id);
              if (ledger) setEditingLedger(ledger);
            }} />
          ))}
        </div>
      </section>
      {showAddGroup && <CoaDialog mode="group" groups={groups} onClose={() => setShowAddGroup(false)} onCreated={() => { setShowAddGroup(false); setRefreshKey((key) => key + 1); }} />}
      {showAddLedger && <CoaDialog mode="ledger" groups={groups} onClose={() => setShowAddLedger(false)} onCreated={() => { setShowAddLedger(false); setRefreshKey((key) => key + 1); }} />}
      {editingLedger && <CoaDialog mode="ledger" groups={groups} ledger={editingLedger} onClose={() => setEditingLedger(null)} onCreated={() => { setEditingLedger(null); setRefreshKey((key) => key + 1); }} />}
    </>
  );
}
