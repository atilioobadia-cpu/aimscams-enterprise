import type { ReactNode } from 'react';

type DescriptionStep = {
  number: number;
  text: string;
};

type DescriptionPanelProps = {
  systemName?: string;
  title: string;
  stepLabel?: string;
  breadcrumb?: string[];
  outline?: string;
  steps?: DescriptionStep[];
  notes?: string[];
  children?: ReactNode;
};

export default function DescriptionPanel({
  systemName = 'AIMSCAMS Enterprise',
  title,
  stepLabel,
  breadcrumb,
  outline,
  steps,
  notes,
  children,
}: DescriptionPanelProps) {
  return (
    <aside className="ui-description-panel" aria-label={`Description for ${title}`}>
      <div className="ui-description-header">
        <span className="ui-description-system">{systemName}</span>
        <h2 className="ui-description-title">
          {title}
          {stepLabel ? <span className="ui-description-step"> ({stepLabel})</span> : null}
        </h2>
        {breadcrumb && breadcrumb.length > 0 && (
          <nav className="ui-description-breadcrumb" aria-label="Breadcrumb">
            <ol>
              {breadcrumb.map((item, index) => (
                <li key={item}>
                  {index > 0 && <span className="ui-breadcrumb-separator"> &gt; </span>}
                  {item}
                </li>
              ))}
            </ol>
          </nav>
        )}
      </div>
      {outline && (
        <section className="ui-description-outline">
          <h3>Outline</h3>
          <p>{outline}</p>
        </section>
      )}
      {steps && steps.length > 0 && (
        <ol className="ui-description-steps">
          {steps.map((step) => (
            <li key={step.number}>
              <span className="ui-description-step-number">{step.number}.</span>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
      )}
      {notes && notes.length > 0 && (
        <section className="ui-description-notes">
          <h3>Notes</h3>
          <ul>
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      )}
      {children}
    </aside>
  );
}
