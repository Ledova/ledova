import { Navigate, useLocation } from 'react-router-dom';
import { useSubmissionOwner } from '@ledova/shared';
import { AccountCheck } from '@components/AccountCheck';
import { certificatesLocation } from '@utils/paths';
import { RegisterPage } from './RegisterPage';
import { OwnRegister } from './OwnRegister';

export default function CompanyRegisterPage() {
  const location = useLocation();
  const { owner, boundary } = useSubmissionOwner();
  if (location.hash === '#certificates' || location.hash === '#documents')
    return <Navigate to={certificatesLocation(location)} state={location.state} replace />;
  if (owner)
    return (
      <OwnRegister key={`${owner.userUuid}/${owner.ownerAccountUuid}`} owner={owner} currentOwner={boundary.get} />
    );
  return (
    <RegisterPage>
      <AccountCheck />
    </RegisterPage>
  );
}
