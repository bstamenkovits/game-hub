import type { ClueStatus } from '../logic/checks';

export interface AquariumClueProps {
  /** "Row 3" or "Column 3". */
  readonly lineTitle: string;
  readonly clue: number;
  readonly status: ClueStatus;
  /** The shown hint names this line. */
  readonly isHintReason: boolean;
}

/** The number of water cells for one row or column. */
export function AquariumClue({
  lineTitle,
  clue,
  status,
  isHintReason,
}: AquariumClueProps) {
  const classNames = ['aquarium-clue', `aquarium-clue--${status}`];
  const labelParts = [`${lineTitle} clue ${String(clue)}`];
  if (status !== 'open') {
    labelParts.push(status);
  }
  if (isHintReason) {
    classNames.push('aquarium-clue--hint-reason');
    labelParts.push('hint reason');
  }
  return (
    <span
      className={classNames.join(' ')}
      role="img"
      aria-label={labelParts.join(', ')}
    >
      {clue}
    </span>
  );
}
