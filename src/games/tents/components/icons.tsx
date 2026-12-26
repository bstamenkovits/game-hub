/** Inline SVG icons for the buttons and the board. The button holds the accessible name. */

const ICON_PROPS = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const;

export function ChevronLeftIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function LightbulbIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M9 18h6" />
      <path d="M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2v.5h5V16c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z" />
    </svg>
  );
}

const BOARD_ICON_PROPS = {
  className: 'tents-icon',
  viewBox: '0 0 24 24',
  'aria-hidden': true,
  focusable: false,
} as const;

export function TreeIcon() {
  return (
    <svg {...BOARD_ICON_PROPS}>
      <circle cx="12" cy="9.5" r="7.5" fill="var(--tents-tree)" />
      <path d="M10.5 15h3v7h-3z" fill="var(--tents-trunk)" />
    </svg>
  );
}

export function TentIcon() {
  return (
    <svg {...BOARD_ICON_PROPS}>
      <path d="M12 4 2 20h20z" fill="var(--tents-tent)" />
      <path d="M12 11 8 20h8z" fill="var(--tents-door)" />
    </svg>
  );
}
