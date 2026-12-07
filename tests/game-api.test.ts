import { describe, expect, it, vi } from "vitest";
import { COUNTRY_ROWS } from "@/data/countries";
import {
  VALID_COUNTRY_CODES,
  checkModeration,
  handleGameApi,
  isGameApiPath,
  scoreToBucket,
  type GameApiCacheStore,
} from "@/lib/game-api";

interface BucketRecord {
  mode: string;
  game_date: string;
  bucket: number;
  solved_clue: number;
  plays: number;
  updated_at: string;
}

interface GridPickRecord {
  game_date: string;
  cell_index: number;
  country_code: string;
  picks: number;
}

interface ChallengeRecord {
  id: string;
  country_code: string;
  creator_name: string;
  clues_json: string;
  plays: number;
  solves: number;
  total_score: number;
  created_at: string;
}

function mockD1() {
  const buckets = new Map<string, BucketRecord>();
  const gridPicks = new Map<string, GridPickRecord>();
  const challenges = new Map<string, ChallengeRecord>();
  let queries = 0;

  function execute(sql: string, params: unknown[]) {
    queries += 1;
    const normalized = sql.replace(/\s+/g, " ").trim();

    if (normalized.startsWith("INSERT INTO daily_score_buckets")) {
      const [mode, game_date, bucket, solved_clue, updated_at] = params as [string, string, number, number, string];
      const key = `${mode}:${game_date}:${bucket}:${solved_clue}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.plays += 1;
        existing.updated_at = updated_at;
      } else {
        buckets.set(key, { mode, game_date, bucket, solved_clue, plays: 1, updated_at });
      }
      return { results: [], first: null };
    }

    if (normalized.startsWith("SELECT bucket, solved_clue, plays FROM daily_score_buckets")) {
      const [mode, game_date] = params as [string, string];
      const rows = [...buckets.values()].filter((row) => row.mode === mode && row.game_date === game_date);
      return { results: rows, first: rows[0] ?? null };
    }

    if (normalized.startsWith("INSERT INTO grid_cell_picks")) {
      const [game_date, cell_index, country_code] = params as [string, number, string];
      const key = `${game_date}:${cell_index}:${country_code}`;
      const existing = gridPicks.get(key);
      if (existing) {
        existing.picks += 1;
      } else {
        gridPicks.set(key, { game_date, cell_index, country_code, picks: 1 });
      }
      return { results: [], first: null };
    }

    if (normalized.startsWith("SELECT cell_index, country_code, picks FROM grid_cell_picks")) {
      const [game_date] = params as [string];
      const rows = [...gridPicks.values()].filter((row) => row.game_date === game_date);
      return { results: rows, first: rows[0] ?? null };
    }

    if (normalized.startsWith("INSERT INTO ugc_challenges")) {
      const [id, country_code, creator_name, clues_json, created_at] = params as [string, string, string, string, string];
      if (challenges.has(id)) {
        throw new Error("UNIQUE constraint failed: ugc_challenges.id");
      }
      challenges.set(id, { id, country_code, creator_name, clues_json, plays: 0, solves: 0, total_score: 0, created_at });
      return { results: [], first: null };
    }

    if (normalized.startsWith("SELECT id, country_code, creator_name, clues_json")) {
      const [id] = params as [string];
      const row = challenges.get(id) ?? null;
      return { results: row ? [row] : [], first: row };
    }

    if (normalized.startsWith("UPDATE ugc_challenges")) {
      const [solveInc, scoreInc, id] = params as [number, number, string];
      const row = challenges.get(id);
      if (!row) return { results: [], first: null };
      row.plays += 1;
      row.solves += solveInc;
      row.total_score += scoreInc;
      const returning = { plays: row.plays, solves: row.solves, total_score: row.total_score };
      return { results: [returning], first: returning };
    }

    throw new Error(`Unexpected SQL in mockD1: ${normalized}`);
  }

  interface BoundStatement {
    _sql: string;
    _params: unknown[];
    bind(...params: unknown[]): BoundStatement;
    run(): Promise<{ success: boolean }>;
    all<T>(): Promise<{ results: T[] }>;
    first<T>(): Promise<T | null>;
  }

  function makeStatement(sql: string, params: unknown[] = []): BoundStatement {
    return {
      _sql: sql,
      _params: params,
      bind(...next: unknown[]) {
        return makeStatement(sql, next);
      },
      async run() {
        execute(sql, params);
        return { success: true };
      },
      async all<T>() {
        const { results } = execute(sql, params);
        return { results: results as T[] };
      },
      async first<T>() {
        const { first } = execute(sql, params);
        return first as T | null;
      },
    };
  }

  const db = {
    prepare(sql: string) {
      return makeStatement(sql);
    },
    async batch(statements: BoundStatement[]) {
      return statements.map((stmt) => {
        const { results } = execute(stmt._sql, stmt._params);
        return { success: true, results };
      });
    },
  } as unknown as D1Database;

  return {
    db,
    get queryCount() {
      return queries;
    },
    resetQueryCount() {
      queries = 0;
    },
  };
}

function mockEdgeCache() {
  const entries = new Map<string, Response>();
  const deferred: Promise<unknown>[] = [];
  const store: GameApiCacheStore = {
    async match(key) {
      return entries.get(key)?.clone();
    },
    async put(key, response) {
      entries.set(key, response.clone());
    },
  };
  return {
    entries,
    store,
    defer: (work: Promise<unknown>) => {
      deferred.push(work);
    },
    async flush() {
      await Promise.all(deferred.splice(0));
    },
  };
}

const VALID_CLUES = [
  { label: "Landscape", text: "Volcanic peaks rise above alpine hot springs and terraced valleys." },
  { label: "Coastline", text: "An island archipelago stretching along the Pacific Ring of Fire." },
  { label: "Cuisine", text: "Fermented soy, seasonal seafood, and slow-simmered noodle broths." },
  { label: "Transit", text: "High-speed bullet trains connect major cities on strict schedules." },
  { label: "Capital", text: "Its capital metro area is home to over 13,000,000 residents." },
];

describe("game API helpers and parity", () => {
  it("keeps the self-contained 197-country validation set in lockstep with COUNTRY_ROWS", () => {
    const expected = new Set(COUNTRY_ROWS.map((country) => country.code));
    expect(VALID_COUNTRY_CODES.size).toBe(expected.size);
    for (const code of expected) {
      expect(VALID_COUNTRY_CODES.has(code)).toBe(true);
    }
  });

  it("matches /api/game paths strictly and rounds scores into 500-point buckets", () => {
    expect(isGameApiPath("/api/game")).toBe(true);
    expect(isGameApiPath("/api/game/stats")).toBe(true);
    expect(isGameApiPath("/api/games")).toBe(false);
    expect(isGameApiPath("/play")).toBe(false);

    expect(scoreToBucket(0)).toBe(0);
    expect(scoreToBucket(249)).toBe(0);
    expect(scoreToBucket(250)).toBe(500);
    expect(scoreToBucket(8499)).toBe(8500);
    expect(scoreToBucket(8750)).toBe(9000);
    expect(scoreToBucket(10000)).toBe(10000);
  });

  it("blocks emails, URLs, phones, and profanity while allowing normal geography facts", () => {
    expect(checkModeration("Contact me at player@example.com for hints")).toBe("email");
    expect(checkModeration("Play at https://spam.example/win")).toBe("url");
    expect(checkModeration("Check out coolsite.io right now")).toBe("url");
    expect(checkModeration("Call +1 (555) 234-5678 today")).toBe("phone");
    expect(checkModeration("Reach me at 555-234-5678")).toBe("phone");
    expect(checkModeration("Text 5551234567")).toBe("phone");
    expect(checkModeration("What the fuck is this country")).toBe("profanity");
    expect(checkModeration("This clue is bullshit")).toBe("profanity");

    // Geography terms & large population counts must not trigger false positives.
    expect(
      checkModeration("Over 12,000,000 people live near the Niger river in Nigeria, far from Montenegro and Bangkok."),
    ).toBeNull();
    expect(checkModeration("Classic St. Lucia passport stamp, e.g. from 1979.")).toBeNull();
  });
});

describe("game stats API (/api/game/stats)", () => {
  it("records bucketed scores, computes avgScore and percentiles, and edge-caches GET reads across scores", async () => {
    const mock = mockD1();
    const { db } = mock;
    const cache = mockEdgeCache();
    const opts = { cache: cache.store, defer: cache.defer, host: "originlegame.app", version: "v1" };

    // Submit 10 plays: 5 at 5000, 4 at 7500, 1 at 9500.
    const submissions = [
      ...Array.from({ length: 5 }, () => ({ score: 5000, solvedClue: 4 })),
      ...Array.from({ length: 4 }, () => ({ score: 7500, solvedClue: 2 })),
      { score: 9500, solvedClue: 1 },
    ];
    let lastPostBody: Record<string, unknown> | null = null;
    for (const sub of submissions) {
      const res = await handleGameApi(
        new Request("https://originlegame.app/api/game/stats", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ mode: "daily", gameDate: "2026-12-07", ...sub }),
        }),
        { DB: db },
        opts,
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("no-store");
      lastPostBody = (await res.json()) as Record<string, unknown>;
    }

    expect(lastPostBody).toEqual({
      ok: true,
      stats: {
        mode: "daily",
        gameDate: "2026-12-07",
        totalPlays: 10,
        avgScore: 6450,
        percentile: 100,
        beatsPercent: 100,
        topPercent: 1,
        buckets: { "5000": 5, "7500": 4, "9500": 1 },
        solvedByClue: { "1": 1, "2": 4, "4": 5 },
      },
    });

    // GET with score=7500: beats or ties 9/10 -> 90%, topPercent = 10.
    mock.resetQueryCount();
    const firstGet = await handleGameApi(
      new Request("https://originlegame.app/api/game/stats?mode=daily&date=2026-12-07&score=7500"),
      { DB: db },
      opts,
    );
    expect(firstGet.status).toBe(200);
    expect(firstGet.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=30");
    expect(await firstGet.json()).toEqual({
      mode: "daily",
      gameDate: "2026-12-07",
      totalPlays: 10,
      avgScore: 6450,
      percentile: 90,
      beatsPercent: 90,
      topPercent: 10,
      buckets: { "5000": 5, "7500": 4, "9500": 1 },
      solvedByClue: { "1": 1, "2": 4, "4": 5 },
    });
    await cache.flush();
    expect(mock.queryCount).toBe(1);
    expect(cache.entries.size).toBe(1);

    // Second GET with a DIFFERENT score (5000) reuses the cached base stats without hitting D1.
    const secondGet = await handleGameApi(
      new Request("https://originlegame.app/api/game/stats?mode=daily&date=2026-12-07&score=5000"),
      { DB: db },
      opts,
    );
    expect(secondGet.status).toBe(200);
    expect(await secondGet.json()).toMatchObject({
      totalPlays: 10,
      percentile: 50,
      beatsPercent: 50,
      topPercent: 50,
    });
    expect(mock.queryCount).toBe(1);

    // GET without score returns null percentiles.
    const noScoreGet = await handleGameApi(
      new Request("https://originlegame.app/api/game/stats?mode=daily&date=2026-12-07"),
      { DB: db },
      opts,
    );
    expect(await noScoreGet.json()).toMatchObject({
      percentile: null,
      beatsPercent: null,
      topPercent: null,
    });
  });

  it("returns null percentiles when there are zero plays and rejects invalid inputs", async () => {
    const { db } = mockD1();

    const empty = await handleGameApi(
      new Request("https://originlegame.app/api/game/stats?mode=food&date=2026-12-07&score=8500"),
      { DB: db },
    );
    expect(empty.status).toBe(200);
    expect(await empty.json()).toEqual({
      mode: "food",
      gameDate: "2026-12-07",
      totalPlays: 0,
      avgScore: 0,
      percentile: null,
      beatsPercent: null,
      topPercent: null,
      buckets: {},
      solvedByClue: {},
    });

    const badDate = await handleGameApi(
      new Request("https://originlegame.app/api/game/stats?mode=daily&date=2026-02-30"),
      { DB: db },
    );
    expect(badDate.status).toBe(400);

    const badScore = await handleGameApi(
      new Request("https://originlegame.app/api/game/stats?mode=daily&date=2026-12-07&score=12000"),
      { DB: db },
    );
    expect(badScore.status).toBe(400);

    const badMethod = await handleGameApi(
      new Request("https://originlegame.app/api/game/stats", { method: "DELETE" }),
      { DB: db },
    );
    expect(badMethod.status).toBe(405);
    expect(badMethod.headers.get("allow")).toBe("GET, POST");
  });
});

describe("grid rarity API (/api/game/grid-rarity)", () => {
  it("batch-upserts picks, returns cell totals 0..8, and edge-caches GET reads", async () => {
    const mock = mockD1();
    const { db } = mock;
    const cache = mockEdgeCache();
    const opts = { cache: cache.store, defer: cache.defer, host: "originlegame.app", version: "v1" };

    const first = await handleGameApi(
      new Request("https://originlegame.app/api/game/grid-rarity", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          gameDate: "2026-12-07",
          picks: [
            { cellIndex: 0, countryCode: "JP" },
            { cellIndex: 4, countryCode: "KE" },
          ],
        }),
      }),
      { DB: db },
      opts,
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toBe("no-store");

    const second = await handleGameApi(
      new Request("https://originlegame.app/api/game/grid-rarity", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          gameDate: "2026-12-07",
          picks: [
            { cellIndex: 0, countryCode: "JP" },
            { cellIndex: 0, countryCode: "BR" },
          ],
        }),
      }),
      { DB: db },
      opts,
    );
    // Duplicate cellIndex in a single request must be rejected.
    expect(second.status).toBe(400);

    const third = await handleGameApi(
      new Request("https://originlegame.app/api/game/grid-rarity", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          gameDate: "2026-12-07",
          picks: [
            { cellIndex: 0, countryCode: "BR" },
            { cellIndex: 4, countryCode: "KE" },
          ],
        }),
      }),
      { DB: db },
      opts,
    );
    expect(third.status).toBe(200);
    const body = (await third.json()) as {
      ok: boolean;
      rarity: { gameDate: string; cellTotals: Record<string, number>; picks: Record<string, Record<string, number>> };
    };
    expect(body.ok).toBe(true);
    expect(body.rarity.cellTotals["0"]).toBe(2);
    expect(body.rarity.cellTotals["4"]).toBe(2);
    expect(body.rarity.cellTotals["8"]).toBe(0);
    expect(body.rarity.picks["0"]).toEqual({ JP: 1, BR: 1 });
    expect(body.rarity.picks["4"]).toEqual({ KE: 2 });

    mock.resetQueryCount();
    const get1 = await handleGameApi(
      new Request("https://originlegame.app/api/game/grid-rarity?date=2026-12-07"),
      { DB: db },
      opts,
    );
    expect(get1.status).toBe(200);
    expect(get1.headers.get("cache-control")).toBe("public, max-age=0, s-maxage=30");
    await cache.flush();
    expect(mock.queryCount).toBe(1);

    const get2 = await handleGameApi(
      new Request("https://originlegame.app/api/game/grid-rarity?date=2026-12-07"),
      { DB: db },
      opts,
    );
    expect(get2.status).toBe(200);
    expect(await get2.json()).toEqual(body.rarity);
    expect(mock.queryCount).toBe(1);
  });

  it("rejects unknown country codes in grid picks", async () => {
    const { db } = mockD1();
    const res = await handleGameApi(
      new Request("https://originlegame.app/api/game/grid-rarity", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          gameDate: "2026-12-07",
          picks: [{ cellIndex: 0, countryCode: "ZZ" }],
        }),
      }),
      { DB: db },
    );
    expect(res.status).toBe(400);
  });
});

describe("UGC challenges API (/api/game/challenges)", () => {
  it("creates, reads, and records results for a challenge", async () => {
    const { db } = mockD1();
    const fixedNow = new Date("2026-12-07T12:00:00.000Z");

    const createRes = await handleGameApi(
      new Request("https://originlegame.app/api/game/challenges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          countryCode: "JP",
          creatorName: "  Atlas   Explorer  ",
          clues: VALID_CLUES,
        }),
      }),
      { DB: db },
      { now: fixedNow },
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get("cache-control")).toBe("no-store");
    const created = (await createRes.json()) as { id: string; path: string };
    expect(created.id).toMatch(/^[a-z0-9]{8}$/);
    expect(created.path).toBe(`/play/c/${created.id}`);

    const getRes = await handleGameApi(
      new Request(`https://originlegame.app/api/game/challenges/${created.id}`),
      { DB: db },
    );
    expect(getRes.status).toBe(200);
    expect(await getRes.json()).toEqual({
      id: created.id,
      countryCode: "JP",
      creatorName: "Atlas Explorer",
      clues: VALID_CLUES,
      plays: 0,
      solves: 0,
      avgScore: 0,
      createdAt: "2026-12-07T12:00:00.000Z",
    });

    const result1 = await handleGameApi(
      new Request(`https://originlegame.app/api/game/challenges/${created.id}/result`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ solved: true, score: 8500 }),
      }),
      { DB: db },
    );
    expect(result1.status).toBe(200);
    expect(await result1.json()).toEqual({ plays: 1, solves: 1, avgScore: 8500 });

    const result2 = await handleGameApi(
      new Request(`https://originlegame.app/api/game/challenges/${created.id}/result`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ solved: false, score: 2500 }),
      }),
      { DB: db },
    );
    expect(result2.status).toBe(200);
    expect(await result2.json()).toEqual({ plays: 2, solves: 1, avgScore: 5500 });

    const afterGet = await handleGameApi(
      new Request(`https://originlegame.app/api/game/challenges/${created.id}`),
      { DB: db },
    );
    expect(await afterGet.json()).toMatchObject({ plays: 2, solves: 1, avgScore: 5500 });
  });

  it("enforces moderation, bounds, ID validation, and 404/413 responses", async () => {
    const { db } = mockD1();

    // Moderation rejection (email in clue)
    const badClues = [...VALID_CLUES];
    badClues[0] = { label: "Hint", text: "Email me at user@example.com for the answer!" };
    const emailRes = await handleGameApi(
      new Request("https://originlegame.app/api/game/challenges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ countryCode: "JP", creatorName: "Tester", clues: badClues }),
      }),
      { DB: db },
    );
    expect(emailRes.status).toBe(400);

    // Too few clues (4 < 5)
    const shortRes = await handleGameApi(
      new Request("https://originlegame.app/api/game/challenges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ countryCode: "JP", creatorName: "Tester", clues: VALID_CLUES.slice(0, 4) }),
      }),
      { DB: db },
    );
    expect(shortRes.status).toBe(400);

    // Invalid ID format
    const invalidIdRes = await handleGameApi(
      new Request("https://originlegame.app/api/game/challenges/BAD_ID!"),
      { DB: db },
    );
    expect(invalidIdRes.status).toBe(400);

    // Unknown valid-format ID -> 404
    const missingGet = await handleGameApi(
      new Request("https://originlegame.app/api/game/challenges/abc12345"),
      { DB: db },
    );
    expect(missingGet.status).toBe(404);

    const missingResult = await handleGameApi(
      new Request("https://originlegame.app/api/game/challenges/abc12345/result", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ solved: true, score: 5000 }),
      }),
      { DB: db },
    );
    expect(missingResult.status).toBe(404);

    // Oversized body -> 413
    const hugeRes = await handleGameApi(
      new Request("https://originlegame.app/api/game/challenges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "x".repeat(20_000),
      }),
      { DB: db },
    );
    expect(hugeRes.status).toBe(413);
  });
});

describe("graceful degradation and routing", () => {
  it("returns 503 JSON without caching when D1 throws or is unavailable", async () => {
    const cache = mockEdgeCache();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const brokenDb = {
      prepare() {
        throw new Error("D1_ERROR: no such table: daily_score_buckets");
      },
    } as unknown as D1Database;

    try {
      const brokenRes = await handleGameApi(
        new Request("https://originlegame.app/api/game/stats?mode=daily&date=2026-12-07"),
        { DB: brokenDb },
        { cache: cache.store, defer: cache.defer, host: "originlegame.app", version: "v1" },
      );
      expect(brokenRes.status).toBe(503);
      expect(brokenRes.headers.get("cache-control")).toBe("no-store");
      expect(await brokenRes.json()).toEqual({ error: "Game storage temporarily unavailable." });
      await cache.flush();
      expect(cache.entries.size).toBe(0);

      const missingDbRes = await handleGameApi(
        new Request("https://originlegame.app/api/game/grid-rarity?date=2026-12-07"),
        {},
      );
      expect(missingDbRes.status).toBe(503);
      expect(missingDbRes.headers.get("cache-control")).toBe("no-store");
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("returns 404 JSON for unknown /api/game subpaths", async () => {
    const { db } = mockD1();
    const res = await handleGameApi(
      new Request("https://originlegame.app/api/game/does-not-exist"),
      { DB: db },
    );
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});
