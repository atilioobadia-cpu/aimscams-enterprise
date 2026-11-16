import { useState, type ReactNode } from 'react';
import ShellHeader from './ShellHeader';
import ShellSidebar from './ShellSidebar';
import './dashboard-preview.css';

type ShellLayoutProps = {
  currentPath: string;
  children: ReactNode;
};

export default function ShellLayout({ currentPath, children }: ShellLayoutProps) {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 600px)').matches);

  return (
    <div className="shell-preview">
      <ShellHeader />
      <div className="shell-layout">
        <ShellSidebar
          collapsed={collapsed}
          currentPath={currentPath}
          onToggle={() => setCollapsed((current) => !current)}
        />
        <main className="shell-main">{children}</main>
      </div>
    </div>
  );
}
