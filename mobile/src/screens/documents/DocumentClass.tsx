import { SelectField } from '../../components/SelectField';

export function DocumentClass({
  classes,
  selected,
  disabled,
  onChoose,
}: {
  classes: { uuid: string; name: string; symbol: string }[];
  selected?: string;
  disabled: boolean;
  onChoose: (token: string) => void;
}) {
  if (!classes.length || (classes.length === 1 && classes[0].uuid === selected)) return null;
  return (
    <SelectField
      label="Share class"
      placeholder="Choose a share class"
      options={classes.map((item) => ({ value: item.uuid, label: `${item.name} · ${item.symbol}` }))}
      value={selected ?? ''}
      disabled={disabled}
      onChange={onChoose}
    />
  );
}
