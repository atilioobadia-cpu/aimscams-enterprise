import { useEffect, useRef, useState } from 'react';
import type { ViewerRendererProps } from './types';
import { useContentSearch } from './useContentSearch';
import { useReportSearchInfo } from './useReportSearchInfo';

type WordRendererProps = ViewerRendererProps & {
  buffer: ArrayBuffer;
  fileName: string;
};

const allowedTags = new Set([
  'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE',
  'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'BR', 'HR',
  'BLOCKQUOTE', 'PRE', 'CODE', 'A', 'IMG', 'SPAN', 'DIV', 'SUP', 'SUB',
]);

/** The document body is untrusted, so mammoth output is reduced to a safe tag and attribute set. */
function sanitizeWordHtml(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const walk = (parent: Element) => {
    for (const child of Array.from(parent.children)) {
      if (!allowedTags.has(child.tagName)) {
        walk(child);
        child.replaceWith(...Array.from(child.childNodes));
        continue;
      }
      for (const attribute of Array.from(child.attributes)) {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.trim();
        const keepHref = name === 'href' && child.tagName === 'A' && /^(https?:|mailto:)/i.test(value);
        const keepSrc = name === 'src' && child.tagName === 'IMG' && /^data:image\/(?:png|jpeg|gif|webp|bmp);base64,/i.test(value);
        const keepAlt = name === 'alt' && child.tagName === 'IMG';
        const keepSpan = (name === 'colspan' || name === 'rowspan') && /^\d{1,3}$/.test(value);
        if (!keepHref && !keepSrc && !keepAlt && !keepSpan) child.removeAttribute(attribute.name);
      }
      if (child.tagName === 'A') {
        child.setAttribute('target', '_blank');
        child.setAttribute('rel', 'noreferrer noopener');
      }
      walk(child);
    }
  };
  walk(parsed.body);
  return parsed.body.innerHTML;
}

export function WordRenderer({ buffer, fileName, query, zoom, onSearchInfo }: WordRendererProps) {
  const [html, setHtml] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const matchCount = useContentSearch(containerRef, query, html.length);
  useReportSearchInfo(matchCount, onSearchInfo);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setHtml('');
    (async () => {
      try {
        const mammoth = await import('mammoth');
        const result = await mammoth.convertToHtml({ arrayBuffer: buffer.slice(0) });
        if (cancelled) return;
        setHtml(sanitizeWordHtml(result.value));
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [buffer]);

  if (status === 'loading') return <div className="record-viewer-state">Preparing Word preview…</div>;
  if (status === 'error') {
    return (
      <div className="record-viewer-state">
        <strong>This Word document could not be previewed.</strong>
      </div>
    );
  }
  if (!html.trim()) return <div className="record-viewer-state">{fileName} has no readable text.</div>;

  return (
    <div className="record-viewer-word-shell">
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: html is sanitized to an allowlist before rendering. */}
      <div className="record-viewer-word" ref={containerRef} style={{ zoom }} dangerouslySetInnerHTML={{ __html: html }} />
      {query.trim() && (
        <p className="record-viewer-search-summary" role="status">
          {matchCount === 0 ? 'No matches in this document.' : `${matchCount} ${matchCount === 1 ? 'match' : 'matches'} highlighted.`}
        </p>
      )}
    </div>
  );
}
