import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { ActionButton } from './ActionButton';
import { DetailSections, type DetailSection } from './DetailSections';
import { DialogShell } from './DialogShell';

export type RecordDetailModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  sections: DetailSection[];
  headerExtra?: ReactNode;
  extraContent?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function RecordDetailModal({
  open,
  title,
  onClose,
  sections,
  headerExtra,
  extraContent,
  actions,
  className,
}: RecordDetailModalProps) {
  return (
    <DialogShell
      open={open}
      title={title}
      onClose={onClose}
      className={className}
      footer={
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={onClose}>
            Close
          </ActionButton>
          {actions}
        </>
      }
    >
      {open && (
        <div className="record-detail-modal-body">
          {headerExtra && <div className="record-detail-header-strip">{headerExtra}</div>}
          {sections.length > 0 && <DetailSections sections={sections} />}
          {extraContent && <div className="record-detail-extra">{extraContent}</div>}
        </div>
      )}
    </DialogShell>
  );
}
