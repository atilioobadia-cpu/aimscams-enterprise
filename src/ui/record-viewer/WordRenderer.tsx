import { useEffect, useRef, useState } from 'react';
import type { ViewerRendererProps } from './types';
import { useContentSearch } from './useContentSearch';
import { useReportSearchInfo } from './useReportSearchInfo';

type WordRendererProps = ViewerRendererProps & {
  buffer: ArrayBuffer;
  fileName: string;
};

const ALLOWED_WORD_TAGS = [
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
  'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'br', 'hr',
  'blockquote', 'pre', 'code', 'a', 'img', 'span', 'div', 'sup', 'sub',
];

const ALLOWED_WORD_ATTRS = ['href', 'src', 'alt', 'colspan', 'rowspan', 'target', 'rel'];

const FORBIDDEN_WORD_TAGS = ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'input', 'textarea', 'select'];

/** The document body is untrusted, so mammoth output is sanitized with DOMPurify. */
function sanitizeWordHtml(html: string, DOMPurify: typeof import('dompurify').default): string {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ALLOWED_WORD_TAGS,
    ALLOWED_ATTR: ALLOWED_WORD_ATTRS,
    FORBID_TAGS: FORBIDDEN_WORD_TAGS,
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|data:image\/(?:png|jpeg|gif|webp|bmp);base64,)/i,
  });
  const parsed = new DOMParser().parseFromString(clean, 'text/html');
  for (const anchor of Array.from(parsed.body.querySelectorAll('a'))) {
    const href = (anchor.getAttribute('href') ?? '').trim();
    if (!/^(https?:|mailto:)/i.test(href)) {
      anchor.removeAttribute('href');
    } else {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noreferrer noopener');
    }
  }
  for (const img of Array.from(parsed.body.querySelectorAll('img'))) {
    const src = (img.getAttribute('src') ?? '').trim();
    if (!/^data:image\/(?:png|jpeg|gif|webp|bmp);base64,/i.test(src)) {
      img.removeAttribute('src');
    }
  }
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
        const [mammoth, purifyModule] = await Promise.all([
          import('mammoth'),
          import('dompurify'),
        ]);
        const result = await mammoth.convertToHtml({ arrayBuffer: buffer.slice(0) });
        if (cancelled) return;
        setHtml(sanitizeWordHtml(result.value, purifyModule.default));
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
