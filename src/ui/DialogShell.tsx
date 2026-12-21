import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { Modal, type DialogSize, type DialogVariant, type ModalProps } from './Modal';

export type DialogShellProps = Omit<ModalProps, 'children' | 'footer' | 'title'> & {
  title: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
};

/** Canonical compatibility shell for new dialogs. Existing Modal call sites remain valid. */
export function DialogShell({ title, children, footer, ...props }: DialogShellProps) {
  return <Modal {...props} title={title} footer={footer}>{children}</Modal>;
}

export function DialogHeader({ children, ...props }: HTMLAttributes<HTMLElement>) {
  return <header className="ui-modal-header" {...props}>{children}</header>;
}

export function DialogBody({ children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className="ui-modal-body" {...props}>{children}</div>;
}

export function DialogFooter({ children, ...props }: HTMLAttributes<HTMLElement>) {
  return <footer className="ui-modal-footer" {...props}>{children}</footer>;
}

export function DialogCloseButton({ children = '×', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="ui-modal-close" aria-label="Close dialog" title="Close" {...props}>{children}</button>;
}

export type { DialogSize, DialogVariant };
