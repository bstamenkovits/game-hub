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
  /** Water in the top water row of the aquarium. It shows the wave. */
  readonly isWaterSurface: boolean;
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
  readonly isWaterSurface: boolean;
  readonly isPreview: boolean;
}

/** Water fills the cell. The wave starts and ends at the same height, so neighbor cells connect. */
function CellMarkShape({
  cellMark,
  isWaterSurface,
  isPreview,
}: CellMarkShapeProps) {
  const previewClassName = isPreview ? ' aquarium-mark--preview' : '';
  return (
    <svg
      className={`aquarium-mark aquarium-mark--${cellMark}${previewClassName}`}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {cellMark === 'dry' && <path d="M24 24L76 76M76 24L24 76" />}
      {cellMark === 'water' &&
        (isWaterSurface ? (
          <path className="aquarium-wave" d="M0 18Q25 4 50 18T100 18V100H0Z" />
        ) : (
          <path d="M0 0H100V100H0Z" />
        ))}
    </svg>
  );
}

/** One cell. A tap places or removes the mark of the tap mode. */
export function AquariumCell(props: AquariumCellProps) {
  const { cellIdx, cellMark, hintPreviewMark, isLocked, dispatch } = props;
  const shownMark = cellMark ?? hintPreviewMark;
  return (
    <button
      type="button"
      className={createCellClassName(props)}
      aria-label={createCellLabel(props)}
      disabled={isLocked}
      onClick={() => {
        dispatch({ type: 'tapCell', cellIdx });
      }}
    >
      {shownMark !== null && (
        <CellMarkShape
          cellMark={shownMark}
          isWaterSurface={props.isWaterSurface}
          isPreview={cellMark === null}
        />
      )}
    </button>
  );
}
