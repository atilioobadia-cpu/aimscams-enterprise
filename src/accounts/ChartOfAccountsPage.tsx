import { useEffect, useState } from 'react';
import { ChevronRight, ChevronDown, Plus, FolderPlus, Pencil, ArrowLeft } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './coa.css';
import CoaDialog from './CoaDialog';

type CoaGroupRecord = { id: string; name: string; code: string; groupType: string; parentGroupId: string | null; sortOrder: number };
type CoaLedgerRecord = { id: string; name: string; code: string; groupId: string; description: string | null; isActive: boolean };

type CoaNode = {
  id: string;
  name: string;
  code: string;
  type: 'Group' | 'Ledger';
  category: string;
  openingBalance: string;
  closingBalance: string;
  children: CoaNode[];
};

function buildTree(groups: CoaGroupRecord[], ledgers: CoaLedgerRecord[]): CoaNode[] {
  const nodes = new Map<string, CoaNode>();
  for (const group of groups) {
    nodes.set(group.id, { id: group.id, name: group.name, code: group.code, type: 'Group', category: group.groupType, openingBalance: '—', closingBalance: '—', children: [] });
  }

  const roots: CoaNode[] = [];
  for (const group of groups) {
    const node = nodes.get(group.id)!;
    const parent = group.parentGroupId ? nodes.get(group.parentGroupId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }

  for (const ledger of ledgers) {
    const parent = nodes.get(ledger.groupId);
    if (!parent) continue;
    parent.children.push({ id: ledger.id, name: ledger.name, code: ledger.code, type: 'Ledger', category: parent.category, openingBalance: '—', closingBalance: '—', children: [] });
  }

  return roots;
}

function TreeNode({ node, depth = 0, onSelect }: { node: CoaNode; depth?: number; onSelect: (node: CoaNode) => void }) {
  const [expanded, setExpanded] = useState(depth === 0 ? false : false);
  const hasChildren = node.children.length > 0;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '4px 8px',
          borderBottom: '1px solid var(--color-border)',
          cursor: hasChildren ? 'pointer' : 'default',
          background: depth === 0 ? 'var(--color-surface-3)' : 'transparent',
          minHeight: '32px',
        }}
      >
        <span style={{ width: 20, flexShrink: 0, paddingLeft: depth * 16 }}>
          {hasChildren ? (
            <button
              type="button"
              className="coa-tree-toggle"
              aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.name}`}
              aria-expanded={expanded}
              onClick={() => setExpanded((open) => !open)}
            >
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : null}
        </span>
        {depth > 0 ? (
          <button type="button" className="coa-tree-entry" aria-label={`Open statement for ${node.name}`} onClick={() => onSelect(node)}>{node.name}</button>
        ) : (
          <span className="coa-tree-root">{node.name}</span>
        )}
        <span style={{ width: 80, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', flexShrink: 0, paddingRight: 8 }}>{node.code}</span>
        <span style={{ width: 80, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', flexShrink: 0 }}>{node.type}</span>
        <span style={{ width: 120, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', flexShrink: 0 }}>{node.openingBalance}</span>
        <span style={{ width: 120, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', flexShrink: 0 }}>{node.closingBalance}</span>
      </div>
      {expanded && node.children.map((child) => (
        <TreeNode key={child.id} node={child} depth={depth + 1} onSelect={onSelect} />
      ))}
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
  const tree = buildTree(groups, ledgers);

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
            <EmptyState title="Ledger statements are not connected yet." description="The backend currently provides chart groups and ledgers. Transaction-level ledger balances and statements need a journal/ledger service." />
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
          <h2 id="coa-title">Chart of accounts</h2>
          <div className="panel-actions">
            <ActionButton type="button" icon={<FolderPlus />} className="button-secondary" onClick={() => setShowAddGroup(true)}>Add group</ActionButton>
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowAddLedger(true)} disabled={groups.length === 0} title={groups.length === 0 ? 'Add a group before adding a ledger.' : undefined}>Add ledger</ActionButton>
            <ActionButton type="button" icon={<Pencil />} className="button-secondary" disabled title="Category management is unavailable until the chart of accounts API is connected">Manage categories</ActionButton>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
          <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>Period:</span>
          <select value={period} onChange={(e) => setPeriod(e.target.value)} style={{ height: '32px', border: '1px solid #777', background: 'var(--color-surface)', color: 'var(--color-text)', padding: '0 var(--space-2)' }}>
            <option value="2026">01-Jan-2026 to 31-Dec-2026</option>
          </select>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ display: 'flex', padding: 'var(--space-2) var(--space-4)', borderBottom: '1px solid var(--color-border)', background: 'var(--color-surface-3)', fontWeight: 500, fontSize: 'var(--font-size-small)', color: 'var(--color-text)' }}>
            <span style={{ width: 20, flexShrink: 0 }} />
            <span style={{ flex: 1 }}>Account Name</span>
            <span style={{ width: 80, textAlign: 'right', paddingRight: 8 }}>Code</span>
            <span style={{ width: 80, textAlign: 'center' }}>Type</span>
            <span style={{ width: 120, textAlign: 'right' }}>O/P Balance (TSh)</span>
            <span style={{ width: 120, textAlign: 'right' }}>C/L Balance (TSh)</span>
          </div>
          {tree.length === 0 ? <EmptyState title="No chart accounts are configured." description="Groups and ledger accounts will appear here when configured in the backend." /> : tree.map((node) => (
            <TreeNode key={node.id} node={node} depth={0} onSelect={handleSelect} />
          ))}
        </div>
      </section>
      {showAddGroup && <CoaDialog mode="group" groups={groups} onClose={() => setShowAddGroup(false)} onCreated={() => { setShowAddGroup(false); setRefreshKey((key) => key + 1); }} />}
      {showAddLedger && <CoaDialog mode="ledger" groups={groups} onClose={() => setShowAddLedger(false)} onCreated={() => { setShowAddLedger(false); setRefreshKey((key) => key + 1); }} />}
    </>
  );
}
