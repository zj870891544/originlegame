import { createChallenge, getChallenge, recordChallengeResult } from "./challenges";
import {
  attachPercentiles,
  readDailyStats,
  readGridRarity,
  recordDailyStat,
  recordGridRarity,
  type BaseDailyStats,
  type GridRarityResponse,
} from "./stats";
import {
  challengeIdSchema,
  gameDateSchema,
  gameModeSchema,
  parseOptionalScoreParam,
  postChallengeResultSchema,
  postChallengeSchema,
  postGridRaritySchema,
  postStatsSchema,
} from "./validation";

/**
 * Worker-mounted JSON API for interactive game stats, grid rarity, and UGC challenges.
 *
 * Mounted directly in `worker/index.ts` (before vinext) so it has zero React/RSC
 * overhead and shares zero modules with the App Router bundle.
 */

export const GAME_API_PREFIX = "/api/game";

const MAX_BODY_BYTES = 16_384;
const EDGE_CACHE_TTL_SECONDS = 30;
const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
} as const;
const EDGE_CACHE_HEADERS = {
  "Cache-Control": `public, max-age=0, s-maxage=${EDGE_CACHE_TTL_SECONDS}`,
  "X-Robots-Tag": "noindex, nofollow",
} as const;

const CHALLENGE_ITEM_RE = /^\/api\/game\/challenges\/([^/]+)$/;
const CHALLENGE_RESULT_RE = /^\/api\/game\/challenges\/([^/]+)\/result$/;

export interface GameApiCacheStore {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}

export interface GameApiOptions {
  cache?: GameApiCacheStore;
  defer?: (work: Promise<unknown>) => void;
  /** Only requests for this host read/write the edge cache; previews/localhost hit D1 directly. */
  host?: string;
  version?: string;
  now?: Date;
}

export interface GameApiEnv {
  DB?: D1Database;
}

export function isGameApiPath(pathname: string): boolean {
  return pathname === GAME_API_PREFIX || pathname.startsWith(`${GAME_API_PREFIX}/`);
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = NO_STORE_HEADERS): Response {
  return Response.json(body, { status, headers });
}

function methodNotAllowed(allowed: string): Response {
  return jsonResponse({ error: "Method not allowed." }, 405, {
    ...NO_STORE_HEADERS,
    Allow: allowed,
  });
}

function firstIssueMessage(issues: ReadonlyArray<{ message: string }>): string {
  return issues[0]?.message || "Invalid request payload.";
}

async function readJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader !== null) {
    const length = Number(lengthHeader);
    if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
      return { ok: false, response: jsonResponse({ error: "Payload too large." }, 413) };
    }
  }
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, response: jsonResponse({ error: "Unable to read request body." }, 400) };
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return { ok: false, response: jsonResponse({ error: "Payload too large." }, 413) };
  }
  try {
    return { ok: true, data: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, response: jsonResponse({ error: "Invalid JSON body." }, 400) };
  }
}

function edgeCacheKey(url: URL, options: GameApiOptions, canonicalPathAndQuery: string): string | null {
  if (!options.cache) return null;
  if (options.host && url.hostname !== options.host) return null;
  const host = options.host ?? url.hostname;
  const key = new URL(`https://${host}${canonicalPathAndQuery}`);
  if (options.version) key.searchParams.set("v", options.version);
  return key.toString();
}

function schedule(options: GameApiOptions, work: Promise<unknown>): void {
  const safe = work.catch(() => undefined);
  if (options.defer) options.defer(safe);
}

async function readCachedJson<T>(cache: GameApiCacheStore, key: string): Promise<T | null> {
  try {
    const hit = await cache.match(key);
    if (!hit || hit.status !== 200) return null;
    return (await hit.json()) as T;
  } catch {
    return null;
  }
}

function writeCachedJson(
  cache: GameApiCacheStore,
  options: GameApiOptions,
  key: string,
  payload: unknown,
): void {
  const stored = Response.json(payload, {
    status: 200,
    headers: { "Cache-Control": `public, s-maxage=${EDGE_CACHE_TTL_SECONDS}` },
  });
  schedule(options, cache.put(key, stored));
}

async function handleStats(
  request: Request,
  url: URL,
  db: D1Database,
  options: GameApiOptions,
): Promise<Response> {
  if (request.method === "GET") {
    const modeParsed = gameModeSchema.safeParse(url.searchParams.get("mode"));
    if (!modeParsed.success) {
      return jsonResponse({ error: firstIssueMessage(modeParsed.error.issues) }, 400);
    }
    const dateParsed = gameDateSchema.safeParse(url.searchParams.get("date"));
    if (!dateParsed.success) {
      return jsonResponse({ error: firstIssueMessage(dateParsed.error.issues) }, 400);
    }
    const scoreParsed = parseOptionalScoreParam(url.searchParams.get("score"));
    if (!scoreParsed.ok) {
      return jsonResponse({ error: scoreParsed.error }, 400);
    }

    const mode = modeParsed.data;
    const gameDate = dateParsed.data;
    const key = edgeCacheKey(url, options, `/api/game/stats?mode=${mode}&date=${gameDate}`);

    let base: BaseDailyStats | null = null;
    if (key && options.cache) {
      base = await readCachedJson<BaseDailyStats>(options.cache, key);
    }
    if (!base) {
      base = await readDailyStats(db, mode, gameDate);
      if (key && options.cache) {
        writeCachedJson(options.cache, options, key, base);
      }
    }

    return jsonResponse(attachPercentiles(base, scoreParsed.value), 200, EDGE_CACHE_HEADERS);
  }

  if (request.method === "POST") {
    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const parsed = postStatsSchema.safeParse(body.data);
    if (!parsed.success) {
      return jsonResponse({ error: firstIssueMessage(parsed.error.issues) }, 400);
    }
    const stats = await recordDailyStat(db, parsed.data, options.now);
    return jsonResponse({ ok: true, stats }, 200, NO_STORE_HEADERS);
  }

  return methodNotAllowed("GET, POST");
}

async function handleGridRarity(
  request: Request,
  url: URL,
  db: D1Database,
  options: GameApiOptions,
): Promise<Response> {
  if (request.method === "GET") {
    const dateParsed = gameDateSchema.safeParse(url.searchParams.get("date"));
    if (!dateParsed.success) {
      return jsonResponse({ error: firstIssueMessage(dateParsed.error.issues) }, 400);
    }

    const gameDate = dateParsed.data;
    const key = edgeCacheKey(url, options, `/api/game/grid-rarity?date=${gameDate}`);

    let rarity: GridRarityResponse | null = null;
    if (key && options.cache) {
      rarity = await readCachedJson<GridRarityResponse>(options.cache, key);
    }
    if (!rarity) {
      rarity = await readGridRarity(db, gameDate);
      if (key && options.cache) {
        writeCachedJson(options.cache, options, key, rarity);
      }
    }

    return jsonResponse(rarity, 200, EDGE_CACHE_HEADERS);
  }

  if (request.method === "POST") {
    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const parsed = postGridRaritySchema.safeParse(body.data);
    if (!parsed.success) {
      return jsonResponse({ error: firstIssueMessage(parsed.error.issues) }, 400);
    }
    const rarity = await recordGridRarity(db, parsed.data);
    return jsonResponse({ ok: true, rarity }, 200, NO_STORE_HEADERS);
  }

  return methodNotAllowed("GET, POST");
}

async function handleChallengesCollection(
  request: Request,
  db: D1Database,
  options: GameApiOptions,
): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed("POST");
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = postChallengeSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonResponse({ error: firstIssueMessage(parsed.error.issues) }, 400);
  }
  const created = await createChallenge(db, parsed.data, options.now);
  return jsonResponse(created, 201, NO_STORE_HEADERS);
}

async function handleChallengeItem(
  request: Request,
  rawId: string,
  db: D1Database,
): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed("GET");
  const idParsed = challengeIdSchema.safeParse(rawId);
  if (!idParsed.success) {
    return jsonResponse({ error: firstIssueMessage(idParsed.error.issues) }, 400);
  }
  const challenge = await getChallenge(db, idParsed.data);
  if (!challenge) {
    return jsonResponse({ error: "Challenge not found." }, 404);
  }
  return jsonResponse(challenge, 200, NO_STORE_HEADERS);
}

async function handleChallengeResult(
  request: Request,
  rawId: string,
  db: D1Database,
): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed("POST");
  const idParsed = challengeIdSchema.safeParse(rawId);
  if (!idParsed.success) {
    return jsonResponse({ error: firstIssueMessage(idParsed.error.issues) }, 400);
  }
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;
  const parsed = postChallengeResultSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonResponse({ error: firstIssueMessage(parsed.error.issues) }, 400);
  }
  const summary = await recordChallengeResult(db, idParsed.data, parsed.data);
  if (!summary) {
    return jsonResponse({ error: "Challenge not found." }, 404);
  }
  return jsonResponse(summary, 200, NO_STORE_HEADERS);
}

export async function handleGameApi(
  request: Request,
  env: GameApiEnv,
  options: GameApiOptions = {},
): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

  // Match route shape first so 404/405 work even without touching D1.
  const isStats = pathname === "/api/game/stats";
  const isGridRarity = pathname === "/api/game/grid-rarity";
  const isChallenges = pathname === "/api/game/challenges";
  const itemMatch = CHALLENGE_ITEM_RE.exec(pathname);
  const resultMatch = CHALLENGE_RESULT_RE.exec(pathname);

  if (!isStats && !isGridRarity && !isChallenges && !itemMatch && !resultMatch) {
    return jsonResponse({ error: "Not found." }, 404);
  }

  const db = env.DB;
  if (!db) {
    return jsonResponse({ error: "Game storage temporarily unavailable." }, 503);
  }

  try {
    if (isStats) return await handleStats(request, url, db, options);
    if (isGridRarity) return await handleGridRarity(request, url, db, options);
    if (isChallenges) return await handleChallengesCollection(request, db, options);
    if (itemMatch) return await handleChallengeItem(request, itemMatch[1], db);
    if (resultMatch) return await handleChallengeResult(request, resultMatch[1], db);
    return jsonResponse({ error: "Not found." }, 404);
  } catch (error) {
    console.error(`[game-api] ${request.method} ${pathname}: ${error instanceof Error ? error.message : String(error)}`);
    return jsonResponse({ error: "Game storage temporarily unavailable." }, 503);
  }
}

export {
  GAME_MODES,
  VALID_COUNTRY_CODES,
  checkModeration,
  isValidIsoDate,
  sanitizeText,
  scoreToBucket,
  type ChallengeClue,
  type GameMode,
  type PostChallengeInput,
  type PostChallengeResultInput,
  type PostGridRarityInput,
  type PostStatsInput,
} from "./validation";
export {
  attachPercentiles,
  computePercentiles,
  type BaseDailyStats,
  type DailyStatsResponse,
  type GridRarityResponse,
} from "./stats";
export {
  generateChallengeId,
  type ChallengeDetail,
  type ChallengeResultSummary,
} from "./challenges";
