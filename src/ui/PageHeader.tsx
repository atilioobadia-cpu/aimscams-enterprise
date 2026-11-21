import type { ReactNode } from 'react';
import { Link } from '../routing/router';

export type Crumb = {
  label: string;
  to?: string;
};

type PageHeaderProps = {
  title: string;
  description?: string;
  trail?: Crumb[];
  actions?: ReactNode;
  meta?: ReactNode;
};

export function PageHeader({ title, description, trail, actions, meta }: PageHeaderProps) {
  return (
    <header className="ui-page-header">
      {trail && trail.length > 0 && (
        <nav className="shell-breadcrumb" aria-label="Breadcrumb">
          {trail.map((crumb, index) => (
            <span key={crumb.to ?? `current-${crumb.label}`}>
              {index > 0 && <span aria-hidden="true">&gt;</span>}
              {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <span className="shell-breadcrumb-current">{crumb.label}</span>}
            </span>
          ))}
        </nav>
      )}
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
