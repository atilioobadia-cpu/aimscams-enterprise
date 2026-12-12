import { useEffect, useRef, useState } from 'react';
import type { ViewerRendererProps } from './types';
import { useContentSearch } from './useContentSearch';
import { useReportSearchInfo } from './useReportSearchInfo';

type TextRendererProps = ViewerRendererProps & {
  buffer: ArrayBuffer;
  mimeType?: string | null;
  fileName: string;
};

function decodeText(buffer: ArrayBuffer): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(buffer));
}

function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** Decodes bytes without trusting a preview-specific conversion. */
export function decodeViewerText(buffer: ArrayBuffer, fileName: string): string {
  const text = decodeText(buffer);
  return /\.(json|jsonc)$/i.test(fileName) ? prettyJson(text) : text;
}

export function TextRenderer({ buffer, fileName, mimeType, query, zoom, onSearchInfo }: TextRendererProps) {
  const [text, setText] = useState('');
  const containerRef = useRef<HTMLPreElement | null>(null);
  const matchCount = useContentSearch(containerRef, query, text.length);
  useReportSearchInfo(matchCount, onSearchInfo);

  useEffect(() => {
    const decoded = decodeViewerText(buffer, fileName);
    setText(decoded);
    return () => setText('');
  }, [buffer, fileName]);

  if (!text) return <div className="record-viewer-state">This text document is empty.</div>;

  return (
    <pre
      ref={containerRef}
      className="record-viewer-text"
      style={{ zoom }}
      data-mime={mimeType ?? undefined}
    >
      {text}
    </pre>
  );
}
