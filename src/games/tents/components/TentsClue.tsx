import type { Size } from '../logic/board';
import type { ClueState } from '../logic/checks';
import { getLineName } from '../logic/hint';

export interface TentsClueProps {
  /** Line of the clue, in `getLineIdxs` order. */
  readonly lineIdx: number;
  readonly size: Size;
  /** Number of tents in the line. */
  readonly count: number;
  readonly state: ClueState;
  /** The hint text refers to this clue. */
  readonly isHintReason: boolean;
}

function createClueLabel(props: TentsClueProps): string {
  const { lineIdx, size, count, state, isHintReason } = props;
  const parts = [
    `${getLineName(lineIdx, size)}: ${String(count)} ${count === 1 ? 'tent' : 'tents'}`,
  ];
  if (state !== 'open') {
    parts.push(state);
  }
  if (isHintReason) {
    parts.push('hint reason');
  }
  return parts.join(', ');
}

/** The number of tents of one row or column. */
export function TentsClue(props: TentsClueProps) {
  const classNames = ['tents-clue', `tents-clue--${props.state}`];
  if (props.isHintReason) {
    classNames.push('tents-clue--hint-reason');
  }
  return (
    <span
      className={classNames.join(' ')}
      role="img"
      aria-label={createClueLabel(props)}
    >
      {props.count}
    </span>
  );
}
