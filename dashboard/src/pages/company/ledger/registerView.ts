export type RegisterView = 'activity' | 'awards' | 'documents' | 'shareholders' | 'member-access' | 'register';

export type HeldShareholderView = 'shareholders' | 'awards' | 'member-access' | undefined;

export function registerView(activity: boolean, hash: string, documents: string | undefined): RegisterView {
  return activity
    ? 'activity'
    : hash === '#awards'
      ? 'awards'
      : documents
        ? 'documents'
        : hash === '#shareholders'
          ? 'shareholders'
          : hash === '#member-access'
            ? 'member-access'
            : 'register';
}

export function heldShareholderView(
  personHeld: boolean,
  memberHeld: boolean,
  heldClasses: ReadonlySet<string>,
): HeldShareholderView {
  return personHeld
    ? 'shareholders'
    : memberHeld
      ? 'member-access'
      : [...heldClasses].some((key) => key.startsWith('awards/'))
        ? 'awards'
        : undefined;
}
