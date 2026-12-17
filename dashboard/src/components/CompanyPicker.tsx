import { ownershipLabel, type OwnershipCompany } from '@ledova/shared';
import { SearchSelect } from '@components/SearchSelect';

const COMPANIES = ['company', 'companies'] as const;

export function CompanyPicker({
  companies,
  value,
  onChange,
}: {
  companies: OwnershipCompany[];
  value: string;
  onChange: (uuid: string) => void;
}) {
  return (
    <SearchSelect
      label="Your companies"
      labelHidden
      choices={companies.map((item) => ({ value: item.uuid, label: item.name, detail: ownershipLabel(item) }))}
      value={value}
      onChange={onChange}
      placeholder="Type a company name"
      noun={COMPANIES}
      inline
    />
  );
}
