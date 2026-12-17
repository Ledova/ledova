import type { ReactNode } from 'react';
import { LegalPage } from './LegalPage';

export function TermsPage({
  lead,
  terms,
  footer,
}: {
  lead: string;
  terms: readonly (readonly [string, string])[];
  footer: ReactNode;
}) {
  return (
    <LegalPage lead={lead}>
      <p>
        These terms apply when you explicitly accept them for your Ledova account and, where authorised, your company.
      </p>
      {terms.map(([title, text]) => (
        <div key={title}>
          <h2 className="font-display text-2xl text-text-primary">{title}</h2>
          <p className="mt-2">{text}</p>
        </div>
      ))}
      <p>{footer}</p>
    </LegalPage>
  );
}
