import { useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { DESTINATIONS, ownMemberRecordsKey, useSubmissionOwner } from '@ledova/shared';
import type { Notification, OwnMemberRecord } from '@ledova/shared';

export function useFollowNotice(open: boolean, close: () => void) {
  const navigate = useNavigate();
  const location = useLocation();
  const client = useQueryClient();
  const { owner, boundary } = useSubmissionOwner();
  const attempt = useRef(0);
  const [error, setError] = useState<string>();
  useLayoutEffect(
    () => () => {
      attempt.current++;
    },
    [location.key, owner, open],
  );

  async function follow({ data }: Notification) {
    if (!open) return;
    const id = ++attempt.current;
    setError(undefined);
    const { type, record, award, token } = (data ?? {}) as Record<string, unknown>;
    if (type === 'company') {
      close();
      return navigate(DESTINATIONS.company.path);
    }
    if (!owner || (type !== 'award' && type !== 'holding')) return;
    const queryKey = ownMemberRecordsKey(owner);
    const associations = { queryKey, exact: true };
    await client.cancelQueries(associations);
    await client.refetchQueries(associations);
    if (id !== attempt.current || owner !== boundary.get()) return;
    const list = client.getQueryState<OwnMemberRecord[]>(queryKey);
    if (list?.status !== 'success' || list.fetchStatus !== 'idle') {
      setError('Your member records could not be confirmed. Try again.');
      return;
    }
    const member = list.data?.find((item) => item.uuid === record);
    const target =
      type === 'award'
        ? member?.awards.find((item) => item.uuid === award)
        : member?.classes?.find((item) => item.uuid === token);
    if (!member || !target?.uuid) {
      setError('This record is no longer available.');
      return;
    }
    const query = new URLSearchParams({ company: member.company.uuid });
    if (type === 'holding') query.set('class', target.uuid);
    const pathname = type === 'award' ? DESTINATIONS.home.path : DESTINATIONS.certificates.path;
    const detail = { queryKey: [...queryKey, member.uuid] };
    await client.cancelQueries(detail);
    void client.invalidateQueries({ ...detail, exact: true });
    if (id !== attempt.current || owner !== boundary.get()) return;
    close();
    void navigate(
      { pathname, search: query.toString() },
      { state: { noticeRecord: member.uuid, noticeAward: type === 'award' ? target.uuid : undefined } },
    );
  }
  return {
    follow,
    error,
    cancel: () => {
      attempt.current++;
      setError(undefined);
    },
  };
}
