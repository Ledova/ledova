import { useEffect, useRef, type RefObject } from 'react';
import { XIcon } from '@phosphor-icons/react';
import { formatDateTime } from '@ledova/shared';
import type { Notification } from '@ledova/shared';
import { ICON_SM } from './iconSizes';
import { LoadMore } from './List';
import { Failure, LoadError, Loading } from './Ledger';
import { useFollowNotice } from './useFollowNotice';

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

export function NotificationList({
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
