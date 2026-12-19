import { useId, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CaretDownIcon, CaretRightIcon } from '@phosphor-icons/react';
import { ICON_MD } from '@components/iconSizes';
import { GroupLink } from './GroupLink';
import { IDLE_CLASS, ITEM_CLASS, type GroupItem, type Icon } from './navigation';

export function NavGroup({
  icon: Icon,
  label,
  state,
  active,
  items,
  onNavigate,
}: {
  icon: Icon;
  label: string;
  state?: unknown;
  active: boolean;
  items: GroupItem[];
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const place = `${location.pathname}${location.hash}`;
  const [shownPlace, setShownPlace] = useState(place);
  const [expanded, setExpanded] = useState(active);
  const id = useId();
  const Caret = expanded ? CaretDownIcon : CaretRightIcon;

  if (shownPlace !== place) {
    setShownPlace(place);
    if (active) setExpanded(true);
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        aria-controls={id}
        className={`${ITEM_CLASS} ${IDLE_CLASS}`}
      >
        <Icon size={ICON_MD} weight={active ? 'fill' : 'regular'} />
        <span className="min-w-0 flex-1 text-left">{label}</span>
        <Caret size={16} aria-hidden="true" />
      </button>
      <div id={id} hidden={!expanded} className="ml-5 mt-1 space-y-1 border-l border-border-subtle pl-3">
        {items.map(({ key, label, ...item }) => (
          <GroupLink key={key} {...item} state={state} onNavigate={onNavigate}>
            {label}
          </GroupLink>
        ))}
      </div>
    </div>
  );
}
