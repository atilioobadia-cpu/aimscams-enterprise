import { useEffect, useState, type ReactNode } from 'react';

type Props = {
  open: boolean;
  id: string;
  children: ReactNode;
};

export function ColumnVisibilityMenu({ open, id, children }: Props) {
  const [mounted, setMounted] = useState(open);
  const [phase, setPhase] = useState<'opening' | 'open' | 'closing' | 'closed'>(open ? 'opening' : 'closed');

  useEffect(() => {
    if (open) {
      setMounted(true);
      setPhase('opening');
      const timer = window.setTimeout(() => setPhase('open'), 180);
      return () => window.clearTimeout(timer);
    }
    if (mounted) {
      setPhase('closing');
      const timer = window.setTimeout(() => {
        setMounted(false);
        setPhase('closed');
      }, 150);
      return () => window.clearTimeout(timer);
    }
    setPhase('closed');
  }, [open, mounted]);

  if (!mounted) return null;
  return (
    <fieldset
      id={id}
      className={`clients-column-menu is-${phase}`}
      aria-label="Table columns"
      aria-hidden={!open}
    >
      <legend className="visually-hidden">Table columns</legend>
      {children}
    </fieldset>
  );
}
