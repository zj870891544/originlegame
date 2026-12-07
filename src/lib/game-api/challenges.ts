import type {
  ChallengeClue,
  PostChallengeInput,
  PostChallengeResultInput,
} from "./validation";

export interface ChallengeDetail {
  id: string;
  countryCode: string;
  creatorName: string;
  clues: ChallengeClue[];
  plays: number;
  solves: number;
  avgScore: number;
  createdAt: string;
}

export interface ChallengeResultSummary {
  plays: number;
  solves: number;
  avgScore: number;
}

interface ChallengeRow {
  id: string;
  country_code: string;
  creator_name: string;
  clues_json: string;
  plays: number;
  solves: number;
  total_score: number;
  created_at: string;
}

interface ChallengeResultRow {
  plays: number;
  solves: number;
  total_score: number;
}

const ID_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";
const MAX_UNBIASED_BYTE = 256 - (256 % ID_ALPHABET.length); // 252
const MAX_INSERT_ATTEMPTS = 3;

/** Generate a URL-safe lowercase alphanumeric ID using rejection-sampled crypto randomness. */
export function generateChallengeId(length = 8): string {
  let out = "";
  const buf = new Uint8Array(length * 2);
  while (out.length < length) {
    crypto.getRandomValues(buf);
    for (const byte of buf) {
      if (byte >= MAX_UNBIASED_BYTE) continue;
      out += ID_ALPHABET[byte % ID_ALPHABET.length];
      if (out.length === length) break;
    }
  }
  return out;
}

function isUniqueConstraintError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /UNIQUE constraint failed|SQLITE_CONSTRAINT/i.test(message);
}

export async function createChallenge(
  db: D1Database,
  input: PostChallengeInput,
  now = new Date(),
  idFactory: () => string = () => generateChallengeId(8),
): Promise<{ id: string; path: string }> {
  const cluesJson = JSON.stringify(input.clues);
  const createdAt = now.toISOString();

  for (let attempt = 0; attempt < MAX_INSERT_ATTEMPTS; attempt += 1) {
    const id = idFactory();
    try {
      await db
        .prepare(
          `INSERT INTO ugc_challenges (id, country_code, creator_name, clues_json, plays, solves, total_score, created_at)
           VALUES (?1, ?2, ?3, ?4, 0, 0, 0, ?5)`,
        )
        .bind(id, input.countryCode, input.creatorName, cluesJson, createdAt)
        .run();
      return { id, path: `/play/c/${id}` };
    } catch (error) {
      if (attempt < MAX_INSERT_ATTEMPTS - 1 && isUniqueConstraintError(error)) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Could not allocate a unique challenge ID.");
}

function parseClues(raw: string): ChallengeClue[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChallengeClue =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as ChallengeClue).label === "string" &&
        typeof (item as ChallengeClue).text === "string",
    );
  } catch {
    return [];
  }
}

export async function getChallenge(db: D1Database, id: string): Promise<ChallengeDetail | null> {
  const row = await db
    .prepare(
      `SELECT id, country_code, creator_name, clues_json, plays, solves, total_score, created_at
       FROM ugc_challenges
       WHERE id = ?1`,
    )
    .bind(id)
    .first<ChallengeRow>();

  if (!row) return null;
  const plays = Number(row.plays);
  const solves = Number(row.solves);
  const totalScore = Number(row.total_score);

  return {
    id: row.id,
    countryCode: row.country_code,
    creatorName: row.creator_name,
    clues: parseClues(row.clues_json),
    plays,
    solves,
    avgScore: plays > 0 ? Math.round(totalScore / plays) : 0,
    createdAt: row.created_at,
  };
}

export async function recordChallengeResult(
  db: D1Database,
  id: string,
  input: PostChallengeResultInput,
): Promise<ChallengeResultSummary | null> {
  const row = await db
    .prepare(
      `UPDATE ugc_challenges
       SET plays = plays + 1,
           solves = solves + ?1,
           total_score = total_score + ?2
       WHERE id = ?3
       RETURNING plays, solves, total_score`,
    )
    .bind(input.solved ? 1 : 0, input.score, id)
    .first<ChallengeResultRow>();

  if (!row) return null;
  const plays = Number(row.plays);
  const solves = Number(row.solves);
  const totalScore = Number(row.total_score);

  return {
    plays,
    solves,
    avgScore: plays > 0 ? Math.round(totalScore / plays) : 0,
  };
}
