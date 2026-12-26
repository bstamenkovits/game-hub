/**
 * Seeded PRNG (mulberry32) as pure steps.
 * The RNG state is a 32-bit integer. Each call returns the next state.
 */

export interface RandomResult<T> {
  readonly value: T;
  readonly state: number;
}

/** Returns a value in [0, 1) and the next RNG state. */
export function getNextRandom(state: number): RandomResult<number> {
  const nextState = (state + 0x6d2b79f5) | 0;
  let mixed = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  const value = ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  return { value, state: nextState };
}

/** Returns an integer in [0, max) and the next RNG state. `max` must be a positive integer. */
export function getRandomInt(state: number, max: number): RandomResult<number> {
  if (!Number.isInteger(max) || max <= 0) {
    throw new RangeError(`max must be a positive integer, got ${String(max)}`);
  }
  const step = getNextRandom(state);
  return { value: Math.floor(step.value * max), state: step.state };
}

/** Returns a shuffled copy of `items` (Fisher-Yates) and the next RNG state. Does not mutate `items`. */
export function shuffle<T>(
  state: number,
  items: readonly T[],
): RandomResult<readonly T[]> {
  const result = [...items];
  let current = state;
  for (let i = result.length - 1; i > 0; i--) {
    const step = getRandomInt(current, i + 1);
    current = step.state;
    const j = step.value;
    const itemAtI = result[i] as T;
    const itemAtJ = result[j] as T;
    result[i] = itemAtJ;
    result[j] = itemAtI;
  }
  return { value: result, state: current };
}
