import type { ReactNode } from 'react';

export type RecordDetailField = { label: string; value: ReactNode };

export function RecordDetailFields({ fields }: { fields: readonly RecordDetailField[] }) {
  return (
    <dl className="record-detail-fields">
      {fields.map(({ label, value }) => (
        <div className="record-detail-field" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
