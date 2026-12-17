import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { INLINE_LINK } from '../styles';

const LICENSE = 'https://github.com/Ledova/ledova/blob/main/LICENSE';

export function TermsFooter({
  earlier,
  singular = false,
}: {
  earlier: readonly (readonly [string, string])[];
  singular?: boolean;
}) {
  return (
    <>
      Read our{' '}
      <Link to="/privacy-policy" className={INLINE_LINK}>
        Privacy policy
      </Link>{' '}
      {singular ? 'and the ' : 'and the earlier Terms, '}
      {earlier.map(([path, label], index) => (
        <Fragment key={path}>
          {!singular && index > 0 && (index === earlier.length - 1 ? ' and the ' : ', ')}
          <Link to={path} className={INLINE_LINK}>
            {label}
          </Link>
        </Fragment>
      ))}
      . The{' '}
      <a href={LICENSE} className={INLINE_LINK}>
        software licence
      </a>{' '}
      governs source-code use separately; these terms grant no additional rights to operate or distribute the code.
    </>
  );
}
