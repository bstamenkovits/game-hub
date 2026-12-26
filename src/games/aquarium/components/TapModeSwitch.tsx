import type { Dispatch } from 'react';
import type { CellMark } from '../logic/aquariums';
import type { AquariumAction } from '../logic/game';
import { CrossIcon, WaterDropIcon } from './icons';

export interface TapModeSwitchProps {
  readonly tapMode: CellMark;
  readonly isLocked: boolean;
  readonly dispatch: Dispatch<AquariumAction>;
}

const TAP_MODES = [
  { tapMode: 'water', label: 'Water', Icon: WaterDropIcon },
  { tapMode: 'dry', label: 'X', Icon: CrossIcon },
] as const;

/** Sets what a tap on a cell places: water or X. */
export function TapModeSwitch({
  tapMode: activeTapMode,
  isLocked,
  dispatch,
}: TapModeSwitchProps) {
  return (
    <div className="aquarium-mode-switch" role="group" aria-label="Tap mode">
      {TAP_MODES.map(({ tapMode, label, Icon }) => (
        <button
          key={tapMode}
          type="button"
          className="aquarium-mode-button"
          aria-label={label}
          aria-pressed={tapMode === activeTapMode}
          disabled={isLocked}
          onClick={() => {
            dispatch({ type: 'pickTapMode', tapMode });
          }}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}
