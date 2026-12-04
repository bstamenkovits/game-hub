/** Messages shown after "Check". */

/** Shown when a check on a partly filled board finds no wrong cells. One is picked with the seeded RNG. */
export const FUN_MESSAGES: readonly string[] = [
  'So far, so flawless.',
  'Not a single goof. Suspicious.',
  'Your pencil is on fire. Metaphorically.',
  'Zero mistakes. The numbers fear you.',
  'Clean so far. Keep going!',
  'No slip-ups. Big brain energy.',
  'All good. Somewhere a math teacher smiles.',
  'Flawless. Are you a robot?',
  'Nothing wrong here. Carry on, genius.',
  'The grid approves.',
  'No errors. Have a cookie. (Cookie not included.)',
  'Mistakes found: 0. Smugness allowed: 100%.',
  "Still perfect. Don't jinx it.",
  'Sudoku sensei in the making.',
];

/** Shown when a check on a full board finds it correct. */
export const SOLVED_MESSAGE = 'Solved';

/** Shown when a check on a full board finds wrong cells. */
export const NOT_CORRECT_MESSAGE = 'Not correct';
