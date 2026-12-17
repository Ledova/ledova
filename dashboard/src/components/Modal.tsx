import { Fragment, type ReactNode } from 'react';
import { Description, Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from '@headlessui/react';
import { PageAction } from './Page';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  cancelLabel?: string;
  cancelDisabled?: boolean;
  confirmLabel?: string;
  onConfirm?: () => void;
  confirmDisabled?: boolean;
  busy?: boolean;
  busyLabel?: string;
  destructive?: boolean;
  formId?: string;
  size?: keyof typeof sizeClasses;
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  '2xl': 'max-w-2xl',
};

export function Confirmation({
  isOpen,
  title,
  confirmLabel,
  confirmDisabled = false,
  busy = false,
  busyLabel,
  onConfirm,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: string;
  confirmLabel: string;
  confirmDisabled?: boolean;
  busy?: boolean;
  busyLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      confirmLabel={confirmLabel}
      confirmDisabled={confirmDisabled}
      destructive
      busy={busy}
      busyLabel={busyLabel}
      onConfirm={onConfirm}
    >
      <Description className="text-sm text-text-primary">{children}</Description>
    </Modal>
  );
}

function ModalActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  cancelLabel = 'Cancel',
  cancelDisabled = false,
  confirmLabel = 'Confirm',
  onConfirm,
  confirmDisabled = false,
  busy = false,
  busyLabel,
  destructive = false,
  formId,
  size = 'md',
}: ModalProps) {
  const confirm = formId ? { type: 'submit' as const, form: formId } : onConfirm && { onClick: onConfirm };
  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={busy || cancelDisabled ? () => undefined : onClose}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
        </TransitionChild>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <TransitionChild
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-100"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <DialogPanel
                className={`flex w-full ${sizeClasses[size]} transform flex-col gap-4 rounded-xl border border-border bg-surface-raised p-4 shadow-2xl transition-all sm:p-5`}
              >
                <DialogTitle className="break-words font-display text-xl tracking-[-0.01em] text-text-primary">
                  {title}
                </DialogTitle>

                <div>{children}</div>

                <ModalActions>
                  <PageAction label={cancelLabel} onClick={onClose} disabled={busy || cancelDisabled} />
                  {confirm && (
                    <PageAction
                      {...confirm}
                      label={confirmLabel}
                      primary={!destructive}
                      destructive={destructive}
                      busy={busy}
                      busyLabel={busyLabel}
                      disabled={confirmDisabled}
                    />
                  )}
                </ModalActions>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
