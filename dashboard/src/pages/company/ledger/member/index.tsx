import { useParams, useSearchParams } from 'react-router-dom';
import { useSubmissionOwner } from '@ledova/shared';
import { Page } from '@components/Page';
import { AccountCheck } from '@components/AccountCheck';
import { OwnShareholder } from './OwnShareholder';

export default function CompanyShareholderPage() {
  const { member = '' } = useParams();
  const [params] = useSearchParams();
  const company = params.get('company') ?? '';
  const { owner, boundary } = useSubmissionOwner();
  if (owner)
    return (
      <OwnShareholder
        key={`${owner.userUuid}/${owner.ownerAccountUuid}/${company}/${member}`}
        owner={owner}
        currentOwner={boundary.get}
        company={company}
        member={member}
      />
    );
  return (
    <Page back={{ state: company ? { registerCompany: company } : undefined }}>
      <AccountCheck />
    </Page>
  );
}
