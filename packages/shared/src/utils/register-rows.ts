import { firstOfEach } from './pagination';

export function registerRows<Row extends { uuid: string; createdAt: string }>(
  rows: Row[],
  valid: (row: Row) => boolean,
  message: string,
  keep: 'first' | 'last' | 'none' = 'last',
) {
  if (rows.some((row) => !valid(row))) throw new Error(message);
  let values = rows;
  if (keep === 'first') values = firstOfEach(rows, ({ uuid }) => uuid);
  if (keep === 'last') values = [...new Map(rows.map((row) => [row.uuid, row])).values()];
  return [...values].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}
