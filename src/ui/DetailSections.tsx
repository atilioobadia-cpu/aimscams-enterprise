import { useEffect, useRef, useState, type ReactNode } from 'react';
import './DetailSections.css';

export type DetailField = {
  label: string;
  value: ReactNode;
  wide?: boolean;
  tooltip?: string;
};

export type DetailSection = {
  title?: string;
  fields: DetailField[];
};

export type DetailSectionsProps = {
  sections: DetailSection[];
};

function pairsForWidth(width: number): number {
  if (width <= 0) return 3;
  if (width >= 780) return 3;
  if (width >= 520) return 2;
  return 1;
}

export function DetailSections({ sections }: DetailSectionsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pairs, setPairs] = useState(3);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setPairs(pairsForWidth(el.clientWidth));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="detail-sections" ref={containerRef}>
      {sections.map((section) => {
        const cells: ReactNode[] = [];
        const totalCols = pairs * 2;
        let current = 0;
        for (const field of section.fields) {
          if (field.wide) {
            if (current > 0 && current < totalCols) {
              const filler = totalCols - current;
              for (let i = 0; i < filler; i++) cells.push(<span key={`filler-${cells.length}`} className="detail-cell detail-cell--filler" />);
              current = 0;
            }
            cells.push(
              <dt key={`dt-${field.label}`} className="detail-label detail-label--wide">{field.label}</dt>,
            );
            cells.push(
              <dd key={`dd-${field.label}`} className="detail-value detail-value--wide" style={{ gridColumn: `span ${pairs * 2 - 1}` }} title={field.tooltip ?? (typeof field.value === 'string' ? field.value : undefined)}>
                {field.value}
              </dd>,
            );
            current = 0;
            continue;
          }
          if (current + 2 > totalCols) {
            const filler = totalCols - current;
            for (let i = 0; i < filler; i++) cells.push(<span key={`filler-${cells.length}`} className="detail-cell detail-cell--filler" />);
            current = 0;
          }
          cells.push(
            <dt key={`dt-${field.label}`} className="detail-label">{field.label}</dt>,
          );
          cells.push(
            <dd key={`dd-${field.label}`} className="detail-value" title={field.tooltip ?? (typeof field.value === 'string' ? field.value : undefined)}>
              {field.value}
            </dd>,
          );
          current += 2;
        }
        if (current > 0 && current < totalCols) {
          const filler = totalCols - current;
          for (let i = 0; i < filler; i++) cells.push(<span key={`filler-${cells.length}`} className="detail-cell detail-cell--filler" />);
        }

        return (
          <section key={section.title} className="detail-section">
            {section.title && <h3 className="detail-section-title">{section.title}</h3>}
            <dl className={`detail-grid detail-grid--${pairs}`}>
              {cells}
            </dl>
          </section>
        );
      })}
    </div>
  );
}