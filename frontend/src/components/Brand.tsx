export function Brand({ homeLabel, onHome }: { homeLabel?: string; onHome?: () => void }) {
  const mark = <>
    <svg className="brand-mark" viewBox="0 0 32 28" aria-hidden="true">
      <path d="M2.5 3.5c4-1.4 8.2-.9 13.5 2.1v18.6c-4.7-2.8-9-3.4-13.5-1.8V3.5Z" />
      <path d="M29.5 3.5c-4-1.4-8.2-.9-13.5 2.1v18.6c4.7-2.8 9-3.4 13.5-1.8V3.5Z" />
    </svg>
    <span><strong>ao</strong>note</span>
  </>;
  return onHome
    ? <button type="button" className="brand brand-home" onClick={onHome} aria-label={homeLabel} title={homeLabel}>{mark}</button>
    : <div className="brand" aria-label="aonote">{mark}</div>;
}
