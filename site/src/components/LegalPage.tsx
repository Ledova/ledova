import type { ReactNode } from 'react';
import { PageHeader } from './PageHeader';
import { PAGE_SECTION } from '../styles';

export function LegalPage({
  title = 'Terms of Service',
  lead,
  children,
}: {
  title?: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <>
      <PageHeader title={title} lead={lead} />
      <section className="border-t border-border-subtle">
        <div className={`${PAGE_SECTION} space-y-8 text-base leading-relaxed text-text-muted`}>{children}</div>
      </section>
    </>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="font-display text-2xl text-text-primary">{title}</h2>
      <div className="mt-2 space-y-2">{children}</div>
    </div>
  );
}
