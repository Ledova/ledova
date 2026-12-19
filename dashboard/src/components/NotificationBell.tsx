import { useRef } from 'react';
import { BellIcon } from '@phosphor-icons/react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { useNotifications } from '@ledova/shared';
import { ICON_MD } from './iconSizes';
import { Actions, PageAction } from './Page';
import { NotificationList } from './NotificationList';

interface NotificationBellProps {
  align: 'start' | 'end';
}

export function NotificationBell({ align }: NotificationBellProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const {
    unreadCount,
    notifications,
    isLoadingNotifications,
    notificationsFailed,
    load,
    markAsRead,
    archive,
    markAllAsRead,
    isMarkingAllRead,
    hasMoreNotifications,
    isLoadingMoreNotifications,
    moreNotificationsFailed,
    loadMoreNotifications,
  } = useNotifications({ refetchInterval: false });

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
