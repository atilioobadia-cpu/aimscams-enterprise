/* biome-ignore-all lint/suspicious/noArrayIndexKey: Structured table rows and cells use stable positions. */

import { useRef } from 'react';
import type { ViewerRecordItem, ViewerReportItem, ViewerRendererProps } from './types';
import { useContentSearch } from './useContentSearch';
import { useReportSearchInfo } from './useReportSearchInfo';

type RecordRendererProps = ViewerRendererProps & {
  item: ViewerRecordItem;
};

export function RecordRenderer({ item, query, onSearchInfo }: RecordRendererProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const matchCount = useContentSearch(containerRef, query, item.id);
  useReportSearchInfo(matchCount, onSearchInfo);
  return (
    <div className="record-viewer-record-shell">
      <div ref={containerRef} className="record-viewer-record">
        {item.meta && item.meta.length > 0 && (
          <dl className="record-viewer-meta">
            {item.meta.map((field) => (
              <div key={field.label}>
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {item.sections.map((section) => (
          <section key={section.heading} className="record-viewer-section">
            <h3>{section.heading}</h3>
            {section.fields && section.fields.length > 0 && (
              <dl className="record-viewer-fields">
                {section.fields.map((field) => (
                  <div key={`${section.heading}-${field.label}`} className={field.wide ? 'is-wide' : undefined}>
                    <dt>{field.label}</dt>
                    <dd>{field.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {section.table && (
              <div className="record-viewer-table-wrap">
                <table>
                  {section.table.caption && <caption>{section.table.caption}</caption>}
                  <thead>
                    <tr>{section.table.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
                  </thead>
                  <tbody>
                    {section.table.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {section.text && <p className="record-viewer-section-text">{section.text}</p>}
          </section>
        ))}
      </div>
      {query.trim() && (
        <p className="record-viewer-search-summary" role="status">
          {matchCount === 0 ? 'No matches in these details.' : `${matchCount} ${matchCount === 1 ? 'match' : 'matches'} highlighted.`}
        </p>
      )}
    </div>
  );
}
type ReportRendererProps = ViewerRendererProps & {
  item: ViewerReportItem;
};

export function ReportRenderer({ item, query, onSearchInfo }: ReportRendererProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const matchCount = useContentSearch(containerRef, query, item.id);
  useReportSearchInfo(matchCount, onSearchInfo);
  return (
    <div className="record-viewer-record-shell">
      <div ref={containerRef} className="record-viewer-report">
        {item.summary && item.summary.length > 0 && (
          <dl className="record-viewer-meta">
            {item.summary.map((field) => (
              <div key={field.label}>
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="record-viewer-table-wrap">
          <table>
            <thead>
              <tr>{item.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
            </thead>
            <tbody>
              {item.rows.length === 0 && (
                <tr><td colSpan={Math.max(item.columns.length, 1)} className="record-viewer-empty">No rows to show.</td></tr>
              )}
              {item.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {query.trim() && (
        <p className="record-viewer-search-summary" role="status">
          {matchCount === 0 ? 'No matches in this report.' : `${matchCount} ${matchCount === 1 ? 'match' : 'matches'} highlighted.`}
        </p>
      )}
    </div>
  );
}