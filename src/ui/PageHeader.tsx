import type { ReactNode } from 'react';

export type Crumb = {
  label: string;
  to?: string;
};

type PageHeaderProps = {
  title: string;
  /** Retained for compatibility; route context is presented as a breadcrumb. */
  description?: string;
  trail?: Crumb[];
  actions?: ReactNode;
  meta?: ReactNode;
};

export function PageHeader({ title, trail, actions, meta }: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      <div className="shell-heading">
        <div>
          {trail && trail.length > 0 && (
            <nav className="ui-breadcrumbs" aria-label="Breadcrumb">
              <ol>
                {trail.map((crumb, index) => (
                  <li key={crumb.label}>
                    {index > 0 && <span className="ui-breadcrumb-separator" aria-hidden="true">›</span>}
                    <span>{crumb.label}</span>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <h1>{title}</h1>
        </div>
        {meta}
        {actions && <div className="ui-page-actions">{actions}</div>}
      </div>
    </header>
  );
}
