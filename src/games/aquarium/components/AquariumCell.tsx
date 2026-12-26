import type { Dispatch } from 'react';
import type { CellMark } from '../logic/aquariums';
import { getColIdx, getRowIdx, type Size } from '../logic/board';
import type { AquariumAction } from '../logic/game';

export interface AquariumCellProps {
  readonly cellIdx: number;
  readonly size: Size;
  readonly aquariumIdx: number;
  /** null when empty. */
  readonly cellMark: CellMark | null;
  /** A cross that contradicts water in the same aquarium. */
  readonly isConflict: boolean;
  /** A cell that the shown hint points to. */
  readonly isHintTarget: boolean;
  /** The mark that the hint places in this empty cell, shown faded. null for no preview. */
  readonly hintPreviewMark: CellMark | null;
  /** A cell without water in the line that the hint text names. */
  readonly isHintReason: boolean;
  readonly isLocked: boolean;
  readonly dispatch: Dispatch<AquariumAction>;
}

const MARK_LABELS = { water: 'water', dry: 'X' } as const;

function createCellLabel(props: AquariumCellProps): string {
  const { cellIdx, size, cellMark, hintPreviewMark } = props;
  const parts = [
    `Row ${String(getRowIdx(cellIdx, size) + 1)}`,
    `column ${String(getColIdx(cellIdx, size) + 1)}`,
    `aquarium ${String(props.aquariumIdx + 1)}`,
    cellMark === null ? 'empty' : MARK_LABELS[cellMark],
  ];
  if (props.isConflict) {
    parts.push('conflict');
  }
  if (props.isHintTarget) {
    parts.push(
      hintPreviewMark === null
        ? 'hint'
        : `hint: ${MARK_LABELS[hintPreviewMark]}`,
    );
  }
  if (props.isHintReason) {
    parts.push('hint reason');
  }
  return parts.join(', ');
}

function createCellClassName(props: AquariumCellProps): string {
  const classNames = ['aquarium-cell'];
  if (props.isHintReason) {
    classNames.push('aquarium-cell--hint-reason');
  }
  if (props.isConflict) {
    classNames.push('aquarium-cell--conflict');
  }
  if (props.isHintTarget) {
    classNames.push('aquarium-cell--hint-target');
  }
  if (props.cellMark === 'water') {
    classNames.push('aquarium-cell--water');
  }
  return classNames.join(' ');
}

interface CellMarkShapeProps {
  readonly cellMark: CellMark;
  readonly isPreview: boolean;
}

/** Water fills the cell. A cross is small, in the cell center. */
function CellMarkShape({ cellMark, isPreview }: CellMarkShapeProps) {
  const previewClassName = isPreview ? ' aquarium-mark--preview' : '';
  const className = `aquarium-mark aquarium-mark--${cellMark}${previewClassName}`;
  return cellMark === 'water' ? (
    <span className={className} aria-hidden="true" />
  ) : (
    <svg
      className={className}
      viewBox="0 0 10 10"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M1 1L9 9M9 1L1 9" />
    </svg>
  );
}

/** One cell. A tap cycles empty, cross, water, empty. A press can start a drag, see the board. */
export function AquariumCell(props: AquariumCellProps) {
  const { cellIdx, cellMark, hintPreviewMark, isLocked, dispatch } = props;
  const shownMark = cellMark ?? hintPreviewMark;
  return (
    <button
      type="button"
      className={createCellClassName(props)}
      aria-label={createCellLabel(props)}
      disabled={isLocked}
      onPointerDown={(event) => {
        if (event.isPrimary && event.button === 0) {
          dispatch({ type: 'startStroke', cellIdx });
        }
      }}
      onClick={() => {
        dispatch({ type: 'tapCell', cellIdx });
      }}
    >
      {shownMark !== null && (
        <CellMarkShape cellMark={shownMark} isPreview={cellMark === null} />
      )}
    </button>
  );
}
