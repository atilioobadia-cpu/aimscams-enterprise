type Props = { text: string };

/** Displays a required-field asterisk with the shared danger color. */
export function RequiredText({ text }: Props) {
  const markerIndex = text.lastIndexOf('*');
  if (markerIndex < 0 || text.slice(markerIndex + 1).trim()) return <>{text}</>;

  const label = text.slice(0, markerIndex).replace(/\s+$/, '\u00a0');
  return <>{label}<span className="required-marker" aria-hidden="true">{'*'}</span>{text.slice(markerIndex + 1)}</>;
}
