import type { ReactNode } from 'react';
import { useTabTitle } from '@hooks/useTabTitle';

interface AuthHeaderProps {
  title: ReactNode;
  documentTitle?: string;
  icon?: ReactNode;
  children?: ReactNode;
  review?: boolean;
}

export function AuthHeader({ title, documentTitle, icon, children, review = false }: AuthHeaderProps) {
  useTabTitle(documentTitle ?? (typeof title === 'string' ? title : undefined));
  const rootClass = review ? 'text-center mb-8' : 'text-center mb-6';
  const iconWrapperClass = review ? 'flex justify-center mb-4' : 'flex justify-center mb-3';
  const iconClass = review
    ? 'p-3 rounded-full bg-surface-raised border border-border'
    : 'p-2 rounded-full bg-surface-raised border border-border';
  const titleClass = review
    ? 'mb-2 font-display text-3xl tracking-[-0.01em] text-text-primary'
    : 'font-display text-3xl tracking-[-0.01em] text-text-primary';
  return (
    <div className={rootClass}>
      {icon && (
        <div className={iconWrapperClass}>
          <div className={iconClass}>{icon}</div>
        </div>
      )}
      <h1 className={titleClass}>{title}</h1>
      {children}
    </div>
  );
}
