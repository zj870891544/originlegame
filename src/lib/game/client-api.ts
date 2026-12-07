import type {
  ApiGameMode,
  ChallengeClueInput,
  ChallengeDetail,
  ChallengeResultSummary,
  DailyStatsResponse,
  DossiersMap,
  GridRarityResponse,
  SilhouettesMap,
} from "./types";

/**
 * Browser-side runtime fetchers for static data JSON (`/data/*.json`) and Worker
 * `/api/game/*` endpoints.
 *
 * Intentionally never imports `public/data/*.json` or `src/lib/game-api/*` so
 * SSR Worker JS stays tiny and shares zero modules with Worker API routes.
 */

let dossiersPromise: Promise<DossiersMap> | null = null;
let silhouettesPromise: Promise<SilhouettesMap> | null = null;

/** Load all 197 country dossiers at runtime from `/data/dossiers.json` (in-memory cached). */
export function fetchDossiers(): Promise<DossiersMap> {
  if (!dossiersPromise) {
    dossiersPromise = fetch("/data/dossiers.json")
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load dossiers (${res.status})`);
        return res.json() as Promise<DossiersMap>;
      })
      .catch((error) => {
        dossiersPromise = null;
        throw error;
      });
  }
  return dossiersPromise;
}

/** Load all 197 country silhouettes at runtime from `/data/silhouettes.json` (in-memory cached). */
export function fetchSilhouettes(): Promise<SilhouettesMap> {
  if (!silhouettesPromise) {
    silhouettesPromise = fetch("/data/silhouettes.json")
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load silhouettes (${res.status})`);
        return res.json() as Promise<SilhouettesMap>;
      })
      .catch((error) => {
        silhouettesPromise = null;
        throw error;
      });
  }
  return silhouettesPromise;
}

/** Submit a daily score and receive updated global percentile stats (null on graceful degradation). */
export async function postDailyStats(input: {
  mode: ApiGameMode;
  gameDate: string;
  score: number;
  solvedClue: number;
}): Promise<DailyStatsResponse | null> {
  try {
    const res = await fetch("/api/game/stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; stats?: DailyStatsResponse };
    return data.stats ?? null;
  } catch {
    return null;
  }
}

/** Fetch today's live global distribution and optional percentile rank for a score. */
export async function getDailyStats(
  mode: ApiGameMode,
  gameDate: string,
  score?: number,
): Promise<DailyStatsResponse | null> {
  try {
    const params = new URLSearchParams({ mode, date: gameDate });
    if (score !== undefined) params.set("score", String(Math.round(score)));
    const res = await fetch(`/api/game/stats?${params.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as DailyStatsResponse;
  } catch {
    return null;
  }
}

/** Submit filled Geo Rarity Grid cells and receive updated daily pick counts. */
export async function postGridRarity(input: {
  gameDate: string;
  picks: { cellIndex: number; countryCode: string }[];
}): Promise<GridRarityResponse | null> {
  if (input.picks.length === 0) return null;
  try {
    const res = await fetch("/api/game/grid-rarity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; rarity?: GridRarityResponse };
    return data.rarity ?? null;
  } catch {
    return null;
  }
}

/** Fetch today's live Geo Rarity Grid pick distribution. */
export async function getGridRarity(
  gameDate: string,
): Promise<GridRarityResponse | null> {
  try {
    const params = new URLSearchParams({ date: gameDate });
    const res = await fetch(`/api/game/grid-rarity?${params.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as GridRarityResponse;
  } catch {
    return null;
  }
}

/** Create a persistent D1 UGC friend challenge via Worker API. */
export async function createUgcChallenge(input: {
  countryCode: string;
  creatorName: string;
  clues: ChallengeClueInput[];
}): Promise<
  | { ok: true; id: string; path: string }
  | { ok: false; status: number; error: string; transient: boolean }
> {
  try {
    const res = await fetch("/api/game/challenges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      path?: string;
      error?: string;
    };
    if (res.ok && data.id && data.path) {
      return { ok: true, id: data.id, path: data.path };
    }
    return {
      ok: false,
      status: res.status,
      error: data.error ?? "Could not save challenge online.",
      transient: res.status >= 500 || res.status === 404,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "Network unavailable.",
      transient: true,
    };
  }
}

/** Fetch a D1 UGC friend challenge by ID. */
export async function fetchUgcChallenge(id: string): Promise<ChallengeDetail | null> {
  try {
    const res = await fetch(`/api/game/challenges/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as Omit<ChallengeDetail, "source">;
    return { ...data, source: "api" };
  } catch {
    return null;
  }
}

/** Record a friend's completion on a D1 UGC challenge and return updated aggregate friend stats. */
export async function postUgcChallengeResult(
  id: string,
  input: { solved: boolean; score: number },
): Promise<ChallengeResultSummary | null> {
  try {
    const res = await fetch(`/api/game/challenges/${encodeURIComponent(id)}/result`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) return null;
    return (await res.json()) as ChallengeResultSummary;
  } catch {
    return null;
  }
}
