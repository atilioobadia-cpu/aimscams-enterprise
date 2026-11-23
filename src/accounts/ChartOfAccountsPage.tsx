import { useState } from 'react';
import { ChevronRight, ChevronDown, Eye } from 'lucide-react';
import { coaSeedData } from './coa-data';
import '../accounts/loan-applications.css';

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

// Build tree from flat seed data
function buildTree(data: typeof coaSeedData): CoaNode[] {
  // Top-level groups (no code or specific names)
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

    // Find sub-groups and ledgers
    const categoryMap: Record<string, string> = {
      'Assets': 'Asset',
      'Liabilities and Owners Equity': 'Liability',
      'Capital Account': 'Equity',
      'Incomes': 'Income',
      'Expenses': 'Expense',
    };
    const cat = categoryMap[name];

    // Get items with this category
    const items = data.filter((d) => d.category === cat && d.name !== name);

    // Build sub-groups: items with type 'Group' that have a code
    const subGroups = items.filter((i) => i.type === 'Group');
    const ledgers = items.filter((i) => i.type === 'Ledger');

    // For each sub-group, find its ledgers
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
      // Find ledgers whose code starts with this group's code prefix
      const sgLedgers = ledgers.filter((l) => {
        if (!l.code) return false;
        const prefix = sg.code.substring(0, 2);
        return l.code.startsWith(prefix) && l.code !== sg.code;
      });
      // Only add if not already claimed by another group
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

    // Add top-level ledgers (those without a parent group)
    const claimedCodes = new Set(subGroups.flatMap((sg) => 
      ledgers.filter((l) => l.code.startsWith(sg.code.substring(0, 2)) && l.code !== sg.code).map((l) => l.id)
    ));
    for (const ledger of ledgers) {
      if (!claimedCodes.has(ledger.id)) {
        // Check if it belongs to any sub-group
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

function TreeNode({ node, depth = 0 }: { node: CoaNode; depth?: number }) {
  const [expanded, setExpanded] = useState(depth === 0);
  const hasChildren = node.children.length > 0;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: `4px ${8 + depth * 20}px`,
          borderBottom: '1px solid var(--color-border)',
          cursor: hasChildren ? 'pointer' : 'default',
          background: depth === 0 ? 'var(--color-surface-3)' : 'transparent',
          minHeight: '32px',
        }}
        onClick={() => hasChildren && setExpanded(!expanded)}
      >
        {hasChildren ? (
          expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
        ) : (
          <span style={{ width: 14 }} />
        )}
        <span style={{ flex: 1, fontWeight: depth === 0 ? 600 : 400, color: 'var(--color-text)' }}>{node.name}</span>
        <span style={{ width: 80, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>{node.code}</span>
        <span style={{ width: 80, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>{node.type}</span>
        <span style={{ width: 120, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>{node.openingBalance}</span>
        <span style={{ width: 120, textAlign: 'right', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>{node.closingBalance}</span>
        <button type="button" style={{ width: 32, height: 32, border: '1px solid #777', background: 'transparent', color: '#04a9f5', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }} aria-label={`View ${node.name}`}>
          <Eye size={14} />
        </button>
      </div>
      {expanded && node.children.map((child) => (
        <TreeNode key={child.id} node={child} depth={depth + 1} />
      ))}
    </div>
  );
}

export default function ChartOfAccountsPage() {
  const [period, setPeriod] = useState('2026');
  const tree = buildTree(coaSeedData);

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
            <button type="button" className="button-secondary">Add Groups</button>
            <button type="button" className="button-secondary">Add Ledgers</button>
            <button type="button" className="button-secondary">Manage categories</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--color-border)' }}>
          <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>Period:</span>
          <select value={period} onChange={(e) => setPeriod(e.target.value)} style={{ height: '32px', border: '1px solid #777', background: 'var(--color-surface)', color: 'var(--color-text)', padding: '0 var(--space-2)' }}>
            <option value="2026">01-Jan-2026 to 31-Dec-2026</option>
          </select>
        </div>
        <div style={{ padding: 'var(--space-2) var(--space-4)', background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', margin: 'var(--space-3) var(--space-4)', borderRadius: '0' }}>
          <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>There is a difference in opening balance of Dr 2,323,429.80</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ display: 'flex', padding: 'var(--space-2) var(--space-4)', borderBottom: '1px solid var(--color-border)', background: 'var(--color-surface-3)', fontWeight: 500, fontSize: 'var(--font-size-small)', color: 'var(--color-text)' }}>
            <span style={{ flex: 1 }}>Account Name</span>
            <span style={{ width: 80, textAlign: 'right' }}>Code</span>
            <span style={{ width: 80, textAlign: 'center' }}>Type</span>
            <span style={{ width: 120, textAlign: 'right' }}>O/P Balance (TSh)</span>
            <span style={{ width: 120, textAlign: 'right' }}>C/L Balance (TSh)</span>
            <span style={{ width: 32 }}>Actions</span>
          </div>
          {tree.map((node) => (
            <TreeNode key={node.id} node={node} />
          ))}
        </div>
      </section>
    </>
  );
}