import { invitationDestination } from '@utils/memberInvitation';
import { COMPANY_DASHBOARD_PATH } from '@utils/paths';
import { useNavigate } from 'react-router-dom';

import { canOpen, landingFor, useSignupReview, useRole } from '@ledova/shared';

export const useReview = () => {
  const navigate = useNavigate();
  const { role } = useRole();

  return useSignupReview(role, (guard) => {
    guard();
    navigate(invitationDestination(canOpen(role, 'company') ? COMPANY_DASHBOARD_PATH : landingFor(role)));
  });
};
