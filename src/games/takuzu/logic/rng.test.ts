import { describe, expect, it } from 'vitest';
import { getNextRandom, getRandomInt, shuffle } from './rng';

function getSequence(seed: number, count: number): number[] {
  const values: number[] = [];
  let state = seed;
  for (let i = 0; i < count; i++) {
    const step = getNextRandom(state);
    values.push(step.value);
    state = step.state;
  }
  return values;
}

describe('getNextRandom', () => {
  it('gives the same sequence for the same seed', () => {
    expect(getSequence(42, 20)).toEqual(getSequence(42, 20));
  });

  it('gives a different sequence for a different seed', () => {
    expect(getSequence(42, 20)).not.toEqual(getSequence(43, 20));
  });

  it('gives values in [0, 1)', () => {
    for (const value of getSequence(12345, 10000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('changes the state on each step', () => {
    const first = getNextRandom(7);
    const second = getNextRandom(first.state);

    expect(first.state).not.toBe(7);
    expect(second.state).not.toBe(first.state);
  });
});

describe('getRandomInt', () => {
  it('gives integers in [0, max)', () => {
    let state = 99;
    for (let i = 0; i < 1000; i++) {
      const step = getRandomInt(state, 9);
      expect(Number.isInteger(step.value)).toBe(true);
      expect(step.value).toBeGreaterThanOrEqual(0);
      expect(step.value).toBeLessThan(9);
      state = step.state;
    }
  });

  it('is deterministic for the same seed', () => {
    expect(getRandomInt(5, 100)).toEqual(getRandomInt(5, 100));
  });

  it('throws for a max that is not a positive integer', () => {
    expect(() => getRandomInt(1, 0)).toThrow(RangeError);
    expect(() => getRandomInt(1, -3)).toThrow(RangeError);
    expect(() => getRandomInt(1, 2.5)).toThrow(RangeError);
  });
});

describe('shuffle', () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

  it('returns a permutation of the input', () => {
    const { value } = shuffle(2024, input);

    expect(value).toHaveLength(input.length);
    expect([...value].sort((left, right) => left - right)).toEqual([...input]);
  });

  it('does not mutate the input', () => {
    const copy = [...input];
    shuffle(2024, copy);

    expect(copy).toEqual([...input]);
  });

  it('returns a new array', () => {
    const copy = [...input];

    expect(shuffle(2024, copy).value).not.toBe(copy);
  });

  it('is deterministic for the same seed', () => {
    expect(shuffle(11, input)).toEqual(shuffle(11, input));
  });

  it('returns the input state for an empty array', () => {
    expect(shuffle(11, [])).toEqual({ value: [], state: 11 });
  });
});
