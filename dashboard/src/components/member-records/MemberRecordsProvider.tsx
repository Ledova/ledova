import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { DESTINATIONS, useMemberRecords } from '@ledova/shared';
import { MemberWorkspaceContext } from './useMemberWorkspace';

export function MemberRecordsProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const certificates = pathname === DESTINATIONS.certificates.path;
  const read = useMemberRecords(undefined, {
    coordinatedRefresh: true,
    enabled: certificates,
    readList: certificates,
  });
  return (
    <MemberState
      key={`${read.scopeOwner?.userUuid}/${read.scopeOwner?.ownerAccountUuid}`}
      read={read}
      certificates={certificates}
    >
      {children}
    </MemberState>
  );
}

function MemberState({
  children,
  read,
  certificates,
}: {
  children: ReactNode;
  read: ReturnType<typeof useMemberRecords>;
  certificates: boolean;
}) {
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const requested = query.get('company');
  const requestedClass = query.get('class');
  const notice = location.state?.noticeRecord;
  const record = read.records.find(({ company }) => company.uuid === requested);
  const wanted = record && (!notice || notice === record.uuid) ? record.uuid : '';
  const selectionOwner = useRef<typeof read.owner>(null);
  const initialHistory = useRef('');
  const held = read.refreshing || read.readFailed || !read.owner;
  useEffect(() => {
    if (!certificates || !read.owner || !read.listReady || read.refreshing) return;
    if (selectionOwner.current !== read.owner || read.selectedUuid !== wanted) {
      selectionOwner.current = read.owner;
      initialHistory.current = '';
      read.select(wanted);
    }
  }, [certificates, read.owner, read.listReady, read.refreshing, read.selectedUuid, read.select, wanted]);
  useEffect(() => {
    if (!certificates) {
      if (!initialHistory.current || held) return;
      initialHistory.current = '';
      read.selectToken('');
    } else if (read.record && read.record.uuid === wanted && !held) {
      const item = requestedClass
        ? read.record.classes.find((item) => item.uuid === requestedClass)
        : read.record.classes.length === 1
          ? read.record.classes[0]
          : undefined;
      const selection = item ? `${read.record.uuid}/${item.uuid}` : '';
      if (selection === initialHistory.current) return;
      initialHistory.current = selection;
      read.selectToken(item?.uuid ?? '');
    }
  }, [certificates, read.record, read.selectToken, held, requestedClass, wanted]);
  return <MemberWorkspaceContext.Provider value={{ read, held }}>{children}</MemberWorkspaceContext.Provider>;
}
