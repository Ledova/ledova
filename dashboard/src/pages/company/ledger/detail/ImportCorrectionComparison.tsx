import { formatDate, formatShareCount, type RegisterImportDecisionPreview } from '@ledova/shared';
import { Table } from '@components/List';

export function ImportCorrectionComparison({
  comparison,
}: {
  comparison: RegisterImportDecisionPreview['comparison'];
}) {
  return (
    <>
      <p aria-hidden="true" className="text-sm text-text-muted">
        Correction compared with the current mirror
      </p>
      <Table
        caption="Correction compared with the current mirror"
        columns={[{ label: 'Shareholder' }, { label: 'Before', align: 'right' }, { label: 'After', align: 'right' }]}
      >
        {comparison.map((row) => (
          <tr key={row.member}>
            <th scope="row" className="px-4 py-3 text-left font-normal">
              {row.name ?? 'Earlier shareholder'}
            </th>
            <td className="px-4 py-3 text-right tabular-nums">
              {row.stored === null ? 'Not held' : formatShareCount(row.stored)}
              <p className="text-xs text-text-muted">{formatDate(row.enteredOn, 'Not recorded')}</p>
            </td>
            <td className="px-4 py-3 text-right tabular-nums">
              {row.imported === null ? 'Not held' : formatShareCount(row.imported)}
              <p className="text-xs text-text-muted">{formatDate(row.importedEnteredOn, 'Not recorded')}</p>
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
