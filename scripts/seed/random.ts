/** Small seeded random generator (mulberry32), so every run creates the same data. */
export function createRandom(seed: number) {
  let state = seed;

  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
  const chance = (probability: number) => next() < probability;

  /** Up to `size` different items in random order. */
  const sample = <T>(items: readonly T[], size: number): T[] => {
    const pool = [...items];
    const result: T[] = [];
    while (result.length < size && pool.length > 0) {
      result.push(...pool.splice(int(0, pool.length - 1), 1));
    }
    return result;
  };

  return { next, int, pick, chance, sample };
}

export type Random = ReturnType<typeof createRandom>;

export const random = createRandom(20260803);
