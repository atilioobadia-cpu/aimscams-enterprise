import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import type { ViewerRendererProps } from './types';

type PdfRendererProps = ViewerRendererProps & {
  buffer: ArrayBuffer;
  page: number;
  printRequest: number;
  onPageCount: (count: number) => void;
  onPageChange: (page: number) => void;
  onPrintError: (message: string) => void;
  onPrintReady: () => void;
};

type LoadState = 'loading' | 'ready' | 'error';

const PAGE_GAP = 12;

export function PdfRenderer({ buffer, page, printRequest, zoom, rotation, fitMode, query, onPageCount, onPageChange, onPrintError, onPrintReady, onSearchInfo }: PdfRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });
  const [renderError, setRenderError] = useState<string | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const printTaskRef = useRef<RenderTask | null>(null);
  const lastPrintRequestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;
    setLoadState('loading');
    setDocument(null);

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist/build/pdf.min.mjs');
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        loadingTask = pdfjs.getDocument({ data: buffer.slice(0) });
        const loaded: PDFDocumentProxy = await loadingTask.promise;
        if (cancelled) {
          void loadingTask.destroy();
          return;
        }
        setDocument(loaded);
        setLoadState('ready');
        onPageCount(loaded.numPages);
      } catch {
        if (!cancelled) setLoadState('error');
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      void loadingTask?.destroy();
    };
  }, [buffer, onPageCount]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setFrameSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || !canvasRef.current) return;
    let cancelled = false;

    (async () => {
      try {
        renderTaskRef.current?.cancel();
        const pdfPage = await document.getPage(page);
        if (cancelled || !canvasRef.current) return;
        const baseViewport = pdfPage.getViewport({ scale: 1, rotation });
        const availableWidth = Math.max(240, frameSize.width - PAGE_GAP * 2);
        const availableHeight = Math.max(240, frameSize.height - PAGE_GAP * 2);
        const widthScale = availableWidth / baseViewport.width;
        const pageScale = Math.min(widthScale, availableHeight / baseViewport.height);
        const scale = fitMode === 'actual' ? 1 : fitMode === 'page' ? pageScale : widthScale;
        const viewport = pdfPage.getViewport({ scale: Math.max(scale, 0.1) * zoom, rotation });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        context.setTransform(ratio, 0, 0, ratio, 0, 0);

        const task = pdfPage.render({ canvasContext: context, canvas, viewport });
        renderTaskRef.current = task;
        await task.promise;
        if (cancelled) return;

        setRenderError(null);
        const needle = query.trim().toLowerCase();
        if (!needle) return;
        const text = await pdfPage.getTextContent();
        if (cancelled) return;
        context.save();
        context.fillStyle = 'rgba(255, 204, 0, 0.42)';
        for (const item of text.items) {
          if (!('str' in item) || !item.str) continue;
          const haystack = item.str.toLowerCase();
          let index = haystack.indexOf(needle);
          while (index >= 0) {
            const before = haystack.slice(0, index);
            const matched = item.str.slice(index, index + needle.length);
            const transformed = pdfjsTransform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(transformed[2], transformed[3]) || 12;
            const charWidth = item.width / Math.max(item.str.length, 1);
            const x = transformed[4] + before.length * charWidth * viewport.scale;
            const y = transformed[5] - fontHeight * 0.9;
            context.fillRect(x, y, Math.max(matched.length * charWidth * viewport.scale, 2), fontHeight);
            index = haystack.indexOf(needle, index + needle.length);
          }
        }
        context.restore();
      } catch (error) {
        if (cancelled) return;
        if (error instanceof Error && error.name === 'RenderingCancelledException') return;
        setRenderError('This page could not be rendered.');
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [document, page, zoom, rotation, fitMode, query, frameSize]);

  useEffect(() => {
    if (!document || !printRef.current || printRequest <= lastPrintRequestRef.current) return;
    const pdfDocument = document;
    lastPrintRequestRef.current = printRequest;
    const printContainer = printRef.current;
    let cancelled = false;
    let released = false;
    const imageUrls: string[] = [];
    printContainer.replaceChildren();

    function releasePrintResources() {
      if (released) return;
      released = true;
      window.removeEventListener('afterprint', releasePrintResources);
      for (const imageUrl of imageUrls) URL.revokeObjectURL(imageUrl);
      printContainer.replaceChildren();
    }

    async function prepareAndPrint() {
      try {
        for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
          if (cancelled) return;
          const pdfPage = await pdfDocument.getPage(pageNumber);
          const viewport = pdfPage.getViewport({ scale: 1.25, rotation });
          const canvas = window.document.createElement('canvas');
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Canvas is unavailable.');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          printTaskRef.current = pdfPage.render({ canvasContext: context, canvas, viewport });
          await printTaskRef.current.promise;
          if (cancelled) return;

          const imageBlob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((blob) => {
              if (blob) resolve(blob);
              else reject(new Error('Page image generation failed.'));
            }, 'image/png');
          });
          canvas.width = 0;
          canvas.height = 0;

          const imageUrl = URL.createObjectURL(imageBlob);
          imageUrls.push(imageUrl);
          const pageContainer = window.document.createElement('div');
          pageContainer.className = 'record-viewer-pdf-print-page';
          const image = window.document.createElement('img');
          image.alt = `PDF page ${pageNumber}`;
          image.src = imageUrl;
          await image.decode();
          if (cancelled) return;
          pageContainer.append(image);
          printContainer.append(pageContainer);
        }

        if (cancelled) return;
        window.addEventListener('afterprint', releasePrintResources, { once: true });
        onPrintReady();
        window.print();
        window.setTimeout(releasePrintResources, 1500);
      } catch {
        if (!cancelled) onPrintError('This PDF could not be prepared for printing.');
        releasePrintResources();
      }
    }

    void prepareAndPrint();
    return () => {
      cancelled = true;
      printTaskRef.current?.cancel();
      releasePrintResources();
    };
  }, [document, printRequest, rotation, onPrintError, onPrintReady]);

  useEffect(() => {
    if (!document) return;
    let cancelled = false;
    const needle = query.trim().toLowerCase();
    if (!needle) {
      onSearchInfo?.({ total: 0, pages: [] });
      return;
    }
    (async () => {
      const pages: Array<{ page: number; matches: number }> = [];
      let total = 0;
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
        if (cancelled) return;
        try {
          const pdfPage = await document.getPage(pageNumber);
          const text = await pdfPage.getTextContent();
          let matches = 0;
          for (const item of text.items) {
            if (!('str' in item) || !item.str) continue;
            const haystack = item.str.toLowerCase();
            let index = haystack.indexOf(needle);
            while (index >= 0) {
              matches += 1;
              index = haystack.indexOf(needle, index + needle.length);
            }
          }
          if (matches > 0) {
            pages.push({ page: pageNumber, matches });
            total += matches;
          }
        } catch {
          // Skip pages whose text layer cannot be read.
        }
      }
      if (!cancelled) onSearchInfo?.({ total, pages });
    })();
    return () => {
      cancelled = true;
    };
  }, [document, query, onSearchInfo]);

  useEffect(() => {
    if (page > 1 && page > (document?.numPages ?? 1)) onPageChange(document?.numPages ?? 1);
  }, [page, document, onPageChange]);

  if (loadState === 'loading') return <div className="record-viewer-state">Preparing PDF preview…</div>;
  if (loadState === 'error') return <div className="record-viewer-state">This PDF could not be opened.</div>;

  return (
    <div className="record-viewer-pdf" ref={frameRef}>
      {renderError && <p className="record-viewer-inline-error">{renderError}</p>}
      <div className="record-viewer-pdf-canvas">
        <canvas ref={canvasRef} aria-label={`PDF page ${page}`} />
      </div>
      <div className="record-viewer-pdf-print" ref={printRef} aria-hidden="true" />
    </div>
  );
}

// pdf.js viewport transform followed by the text item transform. Kept local so
// the renderer does not need the full pdf.js type surface.
function pdfjsTransform(viewportTransform: number[], itemTransform: number[]): number[] {
  const [a, b, c, d, e, f] = viewportTransform;
  const [ga, gb, gc, gd, ge, gf] = itemTransform;
  return [
    a * ga + c * gb,
    b * ga + d * gb,
    a * gc + c * gd,
    b * gc + d * gd,
    a * ge + c * gf + e,
    b * ge + d * gf + f,
  ];
}
