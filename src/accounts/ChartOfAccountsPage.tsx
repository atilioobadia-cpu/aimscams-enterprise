import { useState } from 'react';
import { ChevronRight, ChevronDown, Plus, FolderPlus, Pencil, ArrowLeft, Save } from 'lucide-react';
import { coaSeedData } from './coa-data';
import { DatePicker } from '../ui/DatePicker';
import { ActionButton } from '../ui/ActionButton';
import { Modal } from '../ui/Modal';
import '../accounts/loan-applications.css';
import CoaDialog from './CoaDialog';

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

function buildTree(data: typeof coaSeedData): CoaNode[] {
  const topLevelNames = ['Assets', 'Liabilities and Owners Equity', 'Capital Account', 'Incomes', 'Expenses'];
  const result: CoaNode[] = [];

  for (const name of topLevelNames) {
    const group: CoaNode = {
      id: `group-${name}`,
      name,
      code: '',
      type: 'Group',
      category: name === 'Assets' ? 'Asset' : name === 'Liabilities and Owners Equity' ? 'Liability' : name === 'Capital Account' ? 'Equity' : name === 'Incomes' ? 'Income' : 'Expense',
      openingBalance: 'Dr 0.00',
      closingBalance: 'Dr 0.00',
      children: [],
    };

    const categoryMap: Record<string, string> = {
      'Assets': 'Asset',
      'Liabilities and Owners Equity': 'Liability',
      'Capital Account': 'Equity',
      'Incomes': 'Income',
      'Expenses': 'Expense',
    };
    const cat = categoryMap[name];

    const items = data.filter((d) => d.category === cat && d.name !== name);
    const subGroups = items.filter((i) => i.type === 'Group');
    const ledgers = items.filter((i) => i.type === 'Ledger');

    for (const sg of subGroups) {
      const sgNode: CoaNode = {
        id: sg.id,
        name: sg.name,
        code: sg.code,
        type: 'Group',
        category: cat,
        openingBalance: 'Dr 0.00',
        closingBalance: 'Dr 0.00',
        children: [],
      };
      const sgLedgers = ledgers.filter((l) => {
        if (!l.code || !sg.code) return false;
        const prefix = sg.code.substring(0, 2);
        return l.code.startsWith(prefix) && l.code !== sg.code;
      });
      for (const ledger of sgLedgers) {
        sgNode.children.push({
          id: ledger.id,
          name: ledger.name,
          code: ledger.code,
          type: 'Ledger',
          category: cat,
          openingBalance: 'Dr 0.00',
          closingBalance: 'Dr 0.00',
          children: [],
        });
      }
      group.children.push(sgNode);
    }

    const claimedIds = new Set(subGroups.flatMap((sg) =>
      ledgers.filter((l) => l.code.startsWith(sg.code.substring(0, 2)) && l.code !== sg.code).map((l) => l.id)
    ));
    for (const ledger of ledgers) {
      if (!claimedIds.has(ledger.id)) {
        let claimed = false;
        for (const sg of subGroups) {
          if (ledger.code.startsWith(sg.code.substring(0, 2)) && ledger.code !== sg.code) {
            claimed = true;
            break;
          }
        }
        if (!claimed) {
          group.children.push({
            id: ledger.id,
            name: ledger.name,
            code: ledger.code,
            type: 'Ledger',
            category: cat,
            openingBalance: 'Dr 0.00',
            closingBalance: 'Dr 0.00',
            children: [],
          });
        }
      }
    }

    result.push(group);
  }

  return result;
}

function TreeNode({ node, depth = 0, onSelect, onEdit }: { node: CoaNode; depth?: number; onSelect: (node: CoaNode) => void; onEdit: (node: CoaNode) => void }) {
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
        onClick={() => hasChildren && setExpanded(!expanded)}
      >
        <span style={{ width: 20, flexShrink: 0, paddingLeft: depth * 16 }}>
          {hasChildren ? (
            expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
          ) : null}
        </span>
        <span
          style={{ flex: 1, fontWeight: depth === 0 ? 600 : 400, color: 'var(--color-text)', cursor: 'pointer', textDecoration: 'none' }}
          onClick={(e) => { e.stopPropagation(); if (depth > 0) onSelect(node); }}
        >
          {node.name}
        </span>
        <span style={{ width: 80, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', flexShrink: 0, paddingRight: 8 }}>{node.code}</span>
        <span style={{ width: 80, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', flexShrink: 0 }}>{node.type}</span>
        <span style={{ width: 120, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', flexShrink: 0 }}>{node.openingBalance}</span>
        <span style={{ width: 120, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', flexShrink: 0 }}>{node.closingBalance}</span>
        {node.type === 'Ledger' && (
          <span style={{ width: 90, textAlign: 'center', flexShrink: 0 }}>
            <ActionButton type="button" icon={<Pencil size={14} />} className="button-secondary" title={`Edit ${node.name}`} onClick={(e) => { e.stopPropagation(); onEdit(node); }}>Edit</ActionButton>
          </span>
        )}
        {node.type === 'Group' && <span style={{ width: 90, flexShrink: 0 }} />}
      </div>
      {expanded && node.children.map((child) => (
        <TreeNode key={child.id} node={child} depth={depth + 1} onSelect={onSelect} onEdit={onEdit} />
      ))}
    </div>
  );
}

export default function ChartOfAccountsPage() {
  const [period, setPeriod] = useState('2026');
  const [selectedNode, setSelectedNode] = useState<CoaNode | null>(null);
  const [view, setView] = useState<'tree' | 'statement'>('tree');
  const [editingNode, setEditingNode] = useState<CoaNode | null>(null);
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [showAddLedger, setShowAddLedger] = useState(false);
  const tree = buildTree(coaSeedData);

  function handleSelect(node: CoaNode) {
    setSelectedNode(node);
    setView('statement');
  }

  function handleBack() {
    setView('tree');
    setSelectedNode(null);
  }

  function handleEdit(node: CoaNode) {
    setEditingNode(node);
  }

  function closeEdit() {
    setEditingNode(null);
  }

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
              {selectedNode.type === 'Group' ? 'Group' : 'Ledger'} Statement for [{selectedNode.code || selectedNode.name}] {selectedNode.name} from Jan 1, 2026 to Nov 23, 2026
            </p>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    <th scope="col">Date</th>
                    <th scope="col">Number</th>
                    <th scope="col">Ledger</th>
                    <th scope="col">Type</th>
                    <th scope="col">Debit Amount (TSh)</th>
                    <th scope="col">Credit Amount (TSh)</th>
                    <th scope="col">Balance Amount (TSh)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 'var(--space-2)' }}>Opening Balance: Dr 0.00</td>
                  </tr>
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No transactions found.</td>
                  </tr>
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: 'var(--space-2)' }}>Closing Balance: Dr 0.00</td>
                  </tr>
                </tbody>
              </table>
            </div>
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
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowAddLedger(true)}>Add ledger</ActionButton>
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
            <span style={{ width: 90, textAlign: 'center' }}>Actions</span>
          </div>
          {tree.map((node) => (
            <TreeNode key={node.id} node={node} depth={0} onSelect={handleSelect} onEdit={handleEdit} />
          ))}
        </div>
      </section>

      {showAddGroup && <CoaDialog mode="group" onClose={() => setShowAddGroup(false)} />}
      {showAddLedger && <CoaDialog mode="ledger" onClose={() => setShowAddLedger(false)} />}

      <Modal
        title="Ledger details"
        open={Boolean(editingNode)}
        onClose={closeEdit}
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={closeEdit}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled title="Saving is unavailable until the chart of accounts API is connected">Update unavailable</ActionButton>
          </>
        )}
      >
        {editingNode && <fieldset className="loan-application-fields">
          <legend>Ledger details</legend>
          <label>Name *<input type="text" required defaultValue={editingNode.name} /></label>
          <label>Parent group<input type="text" defaultValue={editingNode.category} /></label>
          <label>Code<input type="text" defaultValue={editingNode.code} /></label>
          <label>Opening Balance<input type="number" defaultValue="0.00" /></label>
          <label>Opening Balance DC<input type="text" /></label>
          <label htmlFor="ledger-opening-date">Opening Date<DatePicker id="ledger-opening-date" /></label>
          <label>Bank or cash account<input type="text" /></label>
          <label>Reconciliation<input type="text" /></label>
          <label>Category<input type="text" defaultValue={editingNode.category} /></label>
          <label htmlFor="ledger-maturity-date">Maturity Date<DatePicker id="ledger-maturity-date" /></label>
          <label>Notes<textarea></textarea></label>
        </fieldset>}
      </Modal>
    </>
  );
}
