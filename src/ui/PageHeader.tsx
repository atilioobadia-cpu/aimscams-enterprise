import type { ReactNode } from 'react';

export type Crumb = {
  label: string;
  to?: string;
};

type PageHeaderProps = {
  title: string;
  description?: string;
  /** Retained for compatibility; compact page headers no longer render breadcrumbs. */
  trail?: Crumb[];
  actions?: ReactNode;
  meta?: ReactNode;
};

export function PageHeader({ title, description, actions, meta }: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      <div className="shell-heading">
        <div>
          {description && <p className="shell-heading-description">{description}</p>}
          <h1>{title}</h1>
        </div>
        {meta}
        {actions && <div className="ui-page-actions">{actions}</div>}
      </div>
    </header>
  );
}
