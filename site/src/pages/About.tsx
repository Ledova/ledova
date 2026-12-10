import { PageHeader } from '../components/PageHeader';
import { GITHUB_URL } from '../appLinks';
import { INLINE_LINK, PAGE_SECTION, SECTION_HEADING } from '../styles';

const CAPABILITIES = [
  {
    title: 'Understand ownership',
    body: 'Bring existing share classes, shareholders and holdings together, then explore how issued shares are distributed. Recording existing holdings does not issue new shares.',
  },
  {
    title: 'Keep company changes organised',
    body: 'Keep company-approved share issues and transfers, external investment evidence, employee awards and recorded vesting together. An award is a promised entitlement, separate from issued shares.',
  },
  {
    title: 'Give people access to their records',
    body: 'Invite shareholders and employees to their own holdings, awards and available unsigned certificates, plus any ownership overview the company shares with them. One account can connect to several companies.',
  },
];

export function About() {
  return (
    <>
      <PageHeader
        title="About Ledova"
        lead="A simpler way for private companies and their shareholders to understand ownership and keep records organised."
      />

      <section className="border-t border-border-subtle">
        <div className={PAGE_SECTION}>
          <h2 className={SECTION_HEADING}>What Ledova helps you do</h2>
          <ul className="mt-8">
            {CAPABILITIES.map(({ title, body }) => (
              <li key={title} className="flex flex-col gap-1.5 border-t border-border-subtle py-5 last:pb-0 lg:py-6">
                <h3 className="text-base font-semibold text-text-primary lg:text-lg">{title}</h3>
                <p className="text-[15px] leading-relaxed text-text-muted lg:text-base">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-border-subtle">
        <div className={`${PAGE_SECTION} flex flex-col gap-4`}>
          <h2 className={SECTION_HEADING}>Companies stay in control</h2>
          <p className="text-base leading-relaxed text-text-muted lg:text-lg">
            Ledova mirrors company-supplied ownership records. Companies keep responsibility for their legal register,
            historical records, lawful access arrangements, approvals, regulatory compliance, who may hold their shares,
            any identity checks they need and their filings. Ledova provides the software; it does not review or approve
            companies or their records, and company decisions stay with the people authorised to make them.
          </p>
        </div>
      </section>

      <section className="border-t border-border-subtle">
        <div className={`${PAGE_SECTION} flex flex-col gap-4`}>
          <h2 className={SECTION_HEADING}>Free</h2>
          <p className="text-base leading-relaxed text-text-muted lg:text-lg">
            Ledova is free, experimental and unaudited. It records company-supplied information; it does not accept
            investment money, hold assets or execute trades. Do not upload identity documents or private keys.
          </p>
          <p className="text-base leading-relaxed text-text-muted lg:text-lg">
            Ledova&apos;s source code is published on{' '}
            <a href={GITHUB_URL} className={INLINE_LINK}>
              GitHub
            </a>{' '}
            under the{' '}
            <a href={`${GITHUB_URL}/blob/main/LICENSE`} className={INLINE_LINK}>
              Ledova Noncommercial License 1.0
            </a>
            .
          </p>
        </div>
      </section>
    </>
  );
}
