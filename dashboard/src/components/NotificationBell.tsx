import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { BellIcon, XIcon } from '@phosphor-icons/react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import {
  formatDateTime,
  DESTINATIONS,
  ownMemberRecordsKey,
  useNotifications,
  useSubmissionOwner,
} from '@ledova/shared';
import { ICON_SM, ICON_MD } from './iconSizes';
import { Actions, PageAction } from './Page';
import { LoadMore } from './List';
import type { Notification, OwnMemberRecord } from '@ledova/shared';
import { Failure, LoadError, Loading } from './Ledger';

function useFollowNotice(open: boolean, close: () => void) {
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

interface NotificationBellProps {
  align: 'start' | 'end';
}

function NotificationItem({
  notification,
  register,
  onRead,
  onArchive,
  onFollow,
}: {
  notification: Notification;
  register: (button: HTMLButtonElement | null) => void;
  onRead: (uuid: string) => void;
  onArchive: (uuid: string) => void;
  onFollow: (notification: Notification) => void;
}) {
  return (
    <div className="relative border-b border-border-subtle last:border-b-0 hover:bg-surface-base">
      <button
        ref={register}
        onClick={() => {
          if (!notification.isRead) onRead(notification.uuid);
          onFollow(notification);
        }}
        className="flex w-full items-start gap-3 py-3 pl-4 pr-11 text-left"
      >
        <span
          aria-hidden="true"
          className={`mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${notification.isRead ? '' : 'bg-brand-mid'}`}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-text-primary">{notification.title}</span>
          <span className="mt-0.5 line-clamp-2 text-xs text-text-muted">{notification.body}</span>
          <span className="mt-1 block text-xs text-text-subtle">{formatDateTime(notification.createdAt)}</span>
        </span>
      </button>
      <button
        onClick={() => onArchive(notification.uuid)}
        aria-label={`Dismiss ${notification.title}`}
        className="absolute right-0.5 top-0.5 inline-flex h-11 w-11 items-center justify-center rounded-md text-text-subtle transition-colors hover:bg-surface-tertiary hover:text-text-primary"
      >
        <XIcon size={ICON_SM} aria-hidden="true" />
      </button>
    </div>
  );
}

function NotificationList({
  load,
  notifications,
  isLoading,
  failed,
  more,
  heading,
  onRead,
  onArchive,
  open,
  close,
}: {
  load: () => unknown;
  notifications: Notification[];
  isLoading: boolean;
  failed: boolean;
  more: { hasMore: boolean; failed: boolean; loading: boolean; onLoad: () => void };
  heading: RefObject<HTMLHeadingElement | null>;
  onRead: (uuid: string) => void;
  onArchive: (uuid: string) => void;
  open: boolean;
  close: () => void;
}) {
  const { follow, error, cancel } = useFollowNotice(open, close);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const dismissed = useRef<{ uuid: string; index: number } | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const pending = dismissed.current;
    if (!pending || notifications.some(({ uuid }) => uuid === pending.uuid)) return;
    dismissed.current = null;
    const next = notifications[Math.min(pending.index, notifications.length - 1)];
    (next ? buttons.current.get(next.uuid) : heading.current)?.focus();
  }, [notifications, heading]);

  const dismiss = (uuid: string) => {
    cancel();
    dismissed.current = { uuid, index: notifications.findIndex((notification) => notification.uuid === uuid) };
    onArchive(uuid);
  };

  if (isLoading && notifications.length === 0) {
    return (
      <div className="px-4 py-5">
        <Loading>Loading your notifications…</Loading>
      </div>
    );
  }
  if (failed && notifications.length === 0) {
    return (
      <div className="px-4 py-5">
        <LoadError retry={load} busy={isLoading}>
          Your notifications could not be loaded.
        </LoadError>
      </div>
    );
  }
  if (notifications.length === 0) {
    return <p className="px-4 py-8 text-center text-sm text-text-muted">No notifications yet.</p>;
  }
  return (
    <>
      {failed && (
        <div className="px-4 pt-3">
          <LoadError retry={load} busy={isLoading}>
            Your notifications could not be refreshed.
          </LoadError>
        </div>
      )}
      {error && (
        <div className="sticky top-0 z-10 bg-surface-raised px-4 py-3">
          <Failure>{error}</Failure>
        </div>
      )}
      {notifications.map((notification) => (
        <NotificationItem
          key={notification.uuid}
          notification={notification}
          register={(button) => {
            if (button) buttons.current.set(notification.uuid, button);
            else buttons.current.delete(notification.uuid);
          }}
          onRead={onRead}
          onArchive={dismiss}
          onFollow={follow}
        />
      ))}
      {(more.hasMore || more.failed) && (
        <div className="px-4 py-3">
          <LoadMore noun={['notification', 'notifications']} disabled={isLoading} {...more} />
        </div>
      )}
    </>
  );
}

export function NotificationBell({ align }: NotificationBellProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const {
    unreadCount,
    notifications,
    isLoadingNotifications,
    notificationsFailed,
    fetchNotifications,
    refreshUnreadCount,
    markAsRead,
    archive,
    markAllAsRead,
    isMarkingAllRead,
    hasMoreNotifications,
    isLoadingMoreNotifications,
    moreNotificationsFailed,
    loadMoreNotifications,
  } = useNotifications({ refetchInterval: false });
  const load = useCallback(() => {
    void refreshUnreadCount();
    return fetchNotifications();
  }, [fetchNotifications, refreshUnreadCount]);

  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <Popover>
      <PopoverButton
        aria-label={unreadCount > 0 ? `Notifications, ${badgeText} unread` : 'Notifications'}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-tertiary hover:text-text-primary"
      >
        <BellIcon size={ICON_MD} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-white"
          >
            {badgeText}
          </span>
        )}
      </PopoverButton>

      <PopoverPanel
        anchor={align === 'start' ? 'bottom start' : 'bottom end'}
        transition
        className="z-50 flex w-80 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-lg border border-border bg-surface-raised shadow-lg transition [--anchor-gap:8px] data-[closed]:opacity-0 data-[enter]:duration-150 data-[leave]:duration-100"
      >
        {({ open, close }) => (
          <>
            <h2
              ref={heading}
              tabIndex={-1}
              className="border-b border-border-subtle px-4 py-3 text-sm font-medium text-text-primary focus:outline-none"
            >
              Notifications
            </h2>
            <div className="max-h-96 overflow-y-auto">
              <NotificationList
                load={load}
                notifications={notifications}
                isLoading={isLoadingNotifications}
                failed={notificationsFailed}
                more={{
                  hasMore: hasMoreNotifications,
                  failed: moreNotificationsFailed,
                  loading: isLoadingMoreNotifications,
                  onLoad: () => void loadMoreNotifications(),
                }}
                heading={heading}
                onRead={markAsRead}
                onArchive={archive}
                open={open}
                close={close}
              />
            </div>
            {unreadCount > 0 && (
              <div className="border-t border-border-subtle px-4 py-3">
                <Actions>
                  <PageAction
                    label="Mark all as read"
                    disabled={isMarkingAllRead}
                    onClick={() => markAllAsRead(undefined, { onSuccess: () => heading.current?.focus() })}
                  />
                </Actions>
              </div>
            )}
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}
