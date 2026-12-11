import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: ReactNode;
  iconPosition?: 'start' | 'end';
};

export function ActionButton({ icon, iconPosition = 'start', className, children, ...buttonProps }: Props) {
  const iconElement = <span className="ui-action-button-icon" aria-hidden="true">{icon}</span>;
  return (
    <button {...buttonProps} className={`ui-action-button${className ? ` ${className}` : ''}`}>
      {iconPosition === 'start' && iconElement}
      {children}
      {iconPosition === 'end' && iconElement}
    </button>
  );
}
