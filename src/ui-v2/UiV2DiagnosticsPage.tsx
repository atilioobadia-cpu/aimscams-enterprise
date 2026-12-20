import { useEffect } from 'react';

export default function UiV2DiagnosticsPage() {
  useEffect(() => {
    const t = window.setTimeout(() => {
      const probe = (selector: string) => {
        const el = document.querySelector(selector) as HTMLElement | null;
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { selector, display: cs.display, padding: cs.padding, gap: cs.gap, backgroundColor: cs.backgroundColor, borderRadius: cs.borderRadius, boxShadow: cs.boxShadow, color: cs.color, borderWidth: cs.borderWidth };
      };
      const result = {
        flex: probe('[data-probe="flex"]'),
        grid: probe('[data-probe="grid"]'),
        card: probe('[data-probe="card"]'),
        popover: probe('[data-probe="popover"]'),
      };
      console.log('__TW_DIAG__' + JSON.stringify(result));
    }, 500);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div style={{ padding: 24, fontFamily: 'Roboto, sans-serif', background: '#f8fafc', minHeight: '100vh' }}>
      <h1 style={{ margin: '0 0 16px', fontSize: 24 }}>Tailwind diagnostics</h1>
      <p style={{ margin: '0 0 24px', color: '#475569' }}>Phase 0/1 visual check. No legacy CSS intended.</p>

      <div data-probe="flex" className="flex items-center gap-4 rounded-lg border bg-blue-500 p-4 text-white mb-6">
        Tailwind diagnostic test (flex, gap, padding, radius, bg-blue-500, text-white)
      </div>

      <div data-probe="grid" className="grid grid-cols-1 gap-4 md:grid-cols-3 mb-6">
        <div className="rounded-lg border p-4 bg-white shadow-md">Card 1</div>
        <div className="rounded-lg border p-4 bg-white shadow-md">Card 2</div>
        <div className="rounded-lg border p-4 bg-white shadow-md">Card 3</div>
      </div>

      <div data-probe="card" className="flex items-center justify-between gap-4 p-4 m-0 w-full h-10 rounded-lg border bg-card text-foreground mb-6">
        <span>bg-card / text-foreground / justify-between</span>
        <span className="text-primary">text-primary</span>
      </div>

      <div data-probe="popover" className="rounded-lg border bg-popover text-foreground p-4 shadow-md mb-6">
        bg-popover / text-foreground / shadow-md
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="h-10 rounded bg-background border p-2 text-sm">bg-background h-10</div>
        <div className="h-10 rounded bg-muted border p-2 text-sm">bg-muted h-10</div>
      </div>
    </div>
  );
}
