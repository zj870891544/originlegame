import {
  scoreToBucket,
  type GameMode,
  type PostGridRarityInput,
  type PostStatsInput,
} from "./validation";

export interface BaseDailyStats {
  mode: GameMode;
  gameDate: string;
  totalPlays: number;
  avgScore: number;
  buckets: Record<string, number>;
  solvedByClue: Record<string, number>;
}

export interface DailyStatsResponse extends BaseDailyStats {
  percentile: number | null;
  beatsPercent: number | null;
  topPercent: number | null;
}

export interface GridRarityResponse {
  gameDate: string;
  cellTotals: Record<string, number>;
  picks: Record<string, Record<string, number>>;
}

interface BucketRow {
  bucket: number;
  solved_clue: number;
  plays: number;
}

interface GridPickRow {
  cell_index: number;
  country_code: string;
  picks: number;
}

/**
 * Compute percentile rank for a score against bucketed plays.
 * `percentile` and `beatsPercent` reflect the share of plays this score beats or ties;
 * `topPercent` is `clamp(1, 100, round(100 - beatsPercent))` so UI can render "Top N% today".
 */
export function computePercentiles(
  buckets: Record<string, number>,
  totalPlays: number,
  score?: number,
): { percentile: number | null; beatsPercent: number | null; topPercent: number | null } {
  if (score === undefined || totalPlays <= 0) {
    return { percentile: null, beatsPercent: null, topPercent: null };
  }
  const playerBucket = scoreToBucket(score);
  let beatsOrTies = 0;
  for (const [bucketKey, count] of Object.entries(buckets)) {
    if (Number(bucketKey) <= playerBucket) {
      beatsOrTies += count;
    }
  }
  const beatsPercent = Math.max(0, Math.min(100, Math.round((beatsOrTies / totalPlays) * 100)));
  const topPercent = Math.max(1, Math.min(100, Math.round(100 - beatsPercent)));
  return { percentile: beatsPercent, beatsPercent, topPercent };
}

export function attachPercentiles(base: BaseDailyStats, score?: number): DailyStatsResponse {
  return {
    ...base,
    ...computePercentiles(base.buckets, base.totalPlays, score),
  };
}

export async function readDailyStats(
  db: D1Database,
  mode: GameMode,
  gameDate: string,
): Promise<BaseDailyStats> {
  const { results } = await db
    .prepare(
      `SELECT bucket, solved_clue, plays
       FROM daily_score_buckets
       WHERE mode = ?1 AND game_date = ?2`,
    )
    .bind(mode, gameDate)
    .all<BucketRow>();

  const buckets: Record<string, number> = {};
  const solvedByClue: Record<string, number> = {};
  let totalPlays = 0;
  let weightedScoreSum = 0;

  for (const row of results) {
    const plays = Number(row.plays);
    const bucket = Number(row.bucket);
    const solvedClue = Number(row.solved_clue);
    if (!Number.isFinite(plays) || plays <= 0) continue;

    totalPlays += plays;
    weightedScoreSum += bucket * plays;

    const bucketKey = String(bucket);
    buckets[bucketKey] = (buckets[bucketKey] ?? 0) + plays;

    const clueKey = String(solvedClue);
    solvedByClue[clueKey] = (solvedByClue[clueKey] ?? 0) + plays;
  }

  return {
    mode,
    gameDate,
    totalPlays,
    avgScore: totalPlays > 0 ? Math.round(weightedScoreSum / totalPlays) : 0,
    buckets,
    solvedByClue,
  };
}

export async function recordDailyStat(
  db: D1Database,
  input: PostStatsInput,
  now = new Date(),
): Promise<DailyStatsResponse> {
  const bucket = scoreToBucket(input.score);
  const updatedAt = now.toISOString();

  await db
    .prepare(
      `INSERT INTO daily_score_buckets (mode, game_date, bucket, solved_clue, plays, updated_at)
       VALUES (?1, ?2, ?3, ?4, 1, ?5)
       ON CONFLICT (mode, game_date, bucket, solved_clue)
       DO UPDATE SET plays = plays + 1, updated_at = excluded.updated_at`,
    )
    .bind(input.mode, input.gameDate, bucket, input.solvedClue, updatedAt)
    .run();

  const base = await readDailyStats(db, input.mode, input.gameDate);
  return attachPercentiles(base, input.score);
}

export async function readGridRarity(db: D1Database, gameDate: string): Promise<GridRarityResponse> {
  const { results } = await db
    .prepare(
      `SELECT cell_index, country_code, picks
       FROM grid_cell_picks
       WHERE game_date = ?1`,
    )
    .bind(gameDate)
    .all<GridPickRow>();

  const cellTotals: Record<string, number> = {};
  const picks: Record<string, Record<string, number>> = {};
  for (let i = 0; i < 9; i += 1) {
    const key = String(i);
    cellTotals[key] = 0;
    picks[key] = {};
  }

  for (const row of results) {
    const cellKey = String(row.cell_index);
    const count = Number(row.picks);
    if (!(cellKey in cellTotals) || !Number.isFinite(count) || count <= 0) continue;
    picks[cellKey][row.country_code] = (picks[cellKey][row.country_code] ?? 0) + count;
    cellTotals[cellKey] += count;
  }

  return { gameDate, cellTotals, picks };
}

export async function recordGridRarity(
  db: D1Database,
  input: PostGridRarityInput,
): Promise<GridRarityResponse> {
  const statement = db.prepare(
    `INSERT INTO grid_cell_picks (game_date, cell_index, country_code, picks)
     VALUES (?1, ?2, ?3, 1)
     ON CONFLICT (game_date, cell_index, country_code)
     DO UPDATE SET picks = picks + 1`,
  );
  const batch = input.picks.map((pick) =>
    statement.bind(input.gameDate, pick.cellIndex, pick.countryCode),
  );
  await db.batch(batch);
  return readGridRarity(db, input.gameDate);
}
