import { formatRegisterChanges } from '@ledova/shared';

type Changes = Parameters<typeof formatRegisterChanges>[0];

export function RegisterChanges({ changes }: { changes: Changes }) {
  return (
    <>
      {formatRegisterChanges(changes).map((line, index) => (
        <span key={index} className="block break-words">
          {line}
        </span>
      ))}
    </>
  );
}
