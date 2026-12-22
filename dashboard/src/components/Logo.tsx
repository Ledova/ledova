export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="size-7 shrink-0 fill-logo-cover">
        <path d="M4 17Q25 15 45 30V95Q28 82 4 82Z" />
        <path d="M55 30Q69 10 87 5V49Q87 58 79 61Q63 68 55 80Z" className="fill-logo-page" />
        <path d="M55 95Q72 71 97 69V82Q73 82 55 95Z" />
      </svg>
      <span className="translate-y-[0.115em] font-display text-[26px] font-medium leading-none tracking-[-0.01em] text-text-primary">
        Ledova
      </span>
    </span>
  );
}
