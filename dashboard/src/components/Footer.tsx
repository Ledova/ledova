import { SITE_PATHS } from '@utils/paths';
import { useAuth, useOperator } from '@ledova/shared';
import { SITE_URL } from '@utils/siteUrl';

const FOOTER_LINKS = [
  { label: 'About', path: SITE_PATHS.about },
  { label: 'Contact', path: SITE_PATHS.contact },
  { label: 'Terms', path: SITE_PATHS.termsOfService },
  { label: 'Privacy', path: SITE_PATHS.privacyPolicy },
];

export default function Footer() {
  const { isAuthenticated } = useAuth();
  const query = useOperator({ enabled: isAuthenticated });
  const operatorName = query.data?.data?.name || null;

  return (
    <footer className="relative mt-auto border-t border-border-subtle">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-text-muted md:flex-row md:items-center md:justify-between md:px-8">
        {operatorName && <p>Operated by {operatorName}</p>}
        <div className="flex flex-wrap gap-x-6 gap-y-2 md:ml-auto">
          {FOOTER_LINKS.map((link) => (
            <a key={link.path} href={`${SITE_URL}${link.path}`} className="transition-colors hover:text-text-primary">
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
