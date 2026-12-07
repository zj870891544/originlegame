import { COUNTRY_ROWS } from "@/data/countries";
import {
  LAUNCH_DATE,
  daysBetween,
  gameDateAt,
  puzzleNumberOn,
  type GameDate,
} from "@/lib/time/game-day";
import type { ApiGameMode } from "./types";

/** Sorted 197 ISO country codes for deterministic indexing across cycles. */
export const SORTED_COUNTRY_CODES: readonly string[] = [...COUNTRY_ROWS]
  .map((c) => c.code)
  .sort((a, b) => a.localeCompare(b));

/** Deterministic 32-bit FNV-1a hash of any string. */
export function hashString(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic Mulberry32 PRNG yielding numbers in [0, 1). */
export function createSeededRng(seed: string): () => number {
  let state = hashString(seed) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic Fisher-Yates shuffle returning a new array. */
export function seededShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Current live game date in America/New_York (`YYYY-MM-DD`). */
export function getDailyGameDate(now: Date = new Date()): GameDate {
  return gameDateAt(now);
}

/** Day-based puzzle number (clamped >= 1 for display safety). */
export function getDailyPuzzleNumber(gameDate: GameDate): number {
  return Math.max(1, puzzleNumberOn(gameDate, LAUNCH_DATE));
}

function buildCyclePermutation(mode: ApiGameMode, cycle: number): string[] {
  const rng = createSeededRng(`passport-dossier:cycle:v1:${mode}:${cycle}`);
  return seededShuffle(SORTED_COUNTRY_CODES, rng);
}

/**
 * Deterministic daily country selector for single-country modes.
 * Cycles cleanly through all 197 countries once per 197-day epoch and
 * guarantees no consecutive repeat even across epoch boundaries.
 */
export function pickDailyCountryCode(
  mode: ApiGameMode,
  gameDate: GameDate,
): string {
  const total = SORTED_COUNTRY_CODES.length;
  const dayIndex = daysBetween(LAUNCH_DATE, gameDate);
  const cycle = Math.floor(dayIndex / total);
  const pos = ((dayIndex % total) + total) % total;

  const perm = buildCyclePermutation(mode, cycle);
  if (pos === 0) {
    const prevPerm = buildCyclePermutation(mode, cycle - 1);
    const prevLast = prevPerm[total - 1];
    if (perm[0] === prevLast && total > 1) {
      [perm[0], perm[1]] = [perm[1], perm[0]];
    }
  }
  return perm[pos];
}

/** Pick an unlimited-mode country, optionally filtered by continent and excluding recent codes. */
export function pickRandomCountryCode(options?: {
  continent?: string;
  excludeCodes?: ReadonlySet<string>;
  seed?: string;
}): string {
  const continent = options?.continent?.trim() || "";
  const excluded = options?.excludeCodes;
  const base = continent
    ? COUNTRY_ROWS.filter((c) => c.continent === continent)
    : COUNTRY_ROWS;
  const filtered = excluded?.size
    ? base.filter((c) => !excluded.has(c.code))
    : base;
  const pool = filtered.length > 0 ? filtered : base.length > 0 ? base : COUNTRY_ROWS;

  const rng = options?.seed
    ? createSeededRng(options.seed)
    : () => Math.random();
  const index = Math.floor(rng() * pool.length);
  return pool[Math.min(pool.length - 1, Math.max(0, index))].code;
}
