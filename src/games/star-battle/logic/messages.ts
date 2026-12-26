/** Messages shown to the player. */

/** Solved dialog title. Shown when all stars are correct. */
export const SOLVED_MESSAGE = 'Solved';

/** Shown while the worker generates a puzzle. */
export const GENERATING_MESSAGE = 'Generating puzzle...';

/**
 * Shown when the worker fails. A new version of the app can remove the worker file while the
 * app is open. A restart of the app loads the new version.
 */
export const GENERATION_FAILED_MESSAGE =
  'Could not generate a puzzle. Close the app and open it again.';
