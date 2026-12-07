import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO } from "@/data/country-geo";
import { countryByCode } from "@/lib/countries";
import { SITE } from "@/lib/seo/site";
import { LAUNCH_DATE, daysBetween, type GameDate } from "@/lib/time/game-day";
import { createSeededRng, getDailyPuzzleNumber, seededShuffle } from "./rng";

export interface BorderHopPair {
  startCode: string;
  endCode: string;
  optimalPath: string[];
  /** Number of intermediate countries required along a shortest path. */
  par: number;
  maxGuesses: number;
}

export type BorderHopGuessQuality = "optimal" | "helpful" | "detour";

export interface BorderHopGuessEntry {
  code: string;
  name: string;
  flag: string;
  quality: BorderHopGuessQuality;
  connectedToStart: boolean;
  connectedToEnd: boolean;
}

export interface BorderHopEvaluation {
  startCode: string;
  endCode: string;
  par: number;
  maxGuesses: number;
  optimalPath: string[];
  connectedFromStart: Set<string>;
  connectedToEnd: Set<string>;
  solved: boolean;
  status: "playing" | "won" | "lost" | "gave-up";
  winningPath: string[] | null;
  hopsRemaining: number;
  guesses: BorderHopGuessEntry[];
  score: number;
}

const EXCLUDED_EXOTIC_EDGES = new Set([
  "BR-FR",
  "FR-BR",
  "FR-SR",
  "SR-FR",
]);

function edgeKey(a: string, b: string): string {
  return `${a}-${b}`;
}

/** Deterministic BFS shortest land-border path over `COUNTRY_GEO[code].neighbors`. */
export function shortestBorderPath(
  startCode: string,
  endCode: string,
  allowedNodes?: ReadonlySet<string>,
): string[] | null {
  const start = startCode.trim().toUpperCase();
  const end = endCode.trim().toUpperCase();
  if (!COUNTRY_GEO[start] || !COUNTRY_GEO[end]) return null;
  if (allowedNodes && (!allowedNodes.has(start) || !allowedNodes.has(end))) return null;
  if (start === end) return [start];

  const queue: string[] = [start];
  const parent = new Map<string, string | null>([[start, null]]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = COUNTRY_GEO[current]?.neighbors ?? [];
    for (const next of neighbors) {
      if (allowedNodes && !allowedNodes.has(next)) continue;
      if (parent.has(next)) continue;
      parent.set(next, current);
      if (next === end) {
        const path: string[] = [];
        let cursor: string | null = end;
        while (cursor !== null) {
          path.push(cursor);
          cursor = parent.get(cursor) ?? null;
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

/** Shortest number of additional intermediate countries needed to connect set A to set B. */
function minAdditionalCountriesBetween(
  componentA: ReadonlySet<string>,
  componentB: ReadonlySet<string>,
): number {
  for (const node of componentA) {
    if (componentB.has(node)) return 0;
  }
  const dist = new Map<string, number>();
  const queue: string[] = [];
  for (const node of componentA) {
    dist.set(node, 0);
    queue.push(node);
  }
  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentDist = dist.get(current)!;
    for (const next of COUNTRY_GEO[current]?.neighbors ?? []) {
      if (componentB.has(next)) {
        // Edges traversed = currentDist + 1; intermediate nodes needed = edges - 1 = currentDist.
        return currentDist;
      }
      if (!dist.has(next)) {
        dist.set(next, currentDist + 1);
        queue.push(next);
      }
    }
  }
  return Infinity;
}

/** Find all nodes reachable from `root` using only nodes in `allowed`. */
function reachableWithin(root: string, allowed: ReadonlySet<string>): Set<string> {
  const visited = new Set<string>();
  if (!allowed.has(root)) return visited;
  visited.add(root);
  const queue = [root];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of COUNTRY_GEO[current]?.neighbors ?? []) {
      if (allowed.has(next) && !visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited;
}

/** Compute the set of all intermediate countries that lie on at least one shortest path. */
function shortestPathNodeSet(start: string, end: string): Set<string> {
  const distFromStart = new Map<string, number>([[start, 0]]);
  const q1 = [start];
  while (q1.length > 0) {
    const u = q1.shift()!;
    const d = distFromStart.get(u)!;
    for (const v of COUNTRY_GEO[u]?.neighbors ?? []) {
      if (!distFromStart.has(v)) {
        distFromStart.set(v, d + 1);
        q1.push(v);
      }
    }
  }
  const shortestEdges = distFromStart.get(end);
  if (shortestEdges === undefined) return new Set();

  const distFromEnd = new Map<string, number>([[end, 0]]);
  const q2 = [end];
  while (q2.length > 0) {
    const u = q2.shift()!;
    const d = distFromEnd.get(u)!;
    for (const v of COUNTRY_GEO[u]?.neighbors ?? []) {
      if (!distFromEnd.has(v)) {
        distFromEnd.set(v, d + 1);
        q2.push(v);
      }
    }
  }

  const onOptimal = new Set<string>();
  for (const [node, d1] of distFromStart.entries()) {
    const d2 = distFromEnd.get(node);
    if (d2 !== undefined && d1 + d2 === shortestEdges) {
      onOptimal.add(node);
    }
  }
  return onOptimal;
}

function usesExoticOverseasEdge(path: readonly string[]): boolean {
  for (let i = 0; i < path.length - 1; i += 1) {
    if (EXCLUDED_EXOTIC_EDGES.has(edgeKey(path[i], path[i + 1]))) return true;
  }
  return false;
}

function sameMacroLandmass(a: string, b: string): boolean {
  const ca = countryByCode(a)?.continent;
  const cb = countryByCode(b)?.continent;
  if (!ca || !cb) return false;
  const americas = new Set(["North America", "South America"]);
  const afroEurasia = new Set(["Europe", "Asia", "Africa"]);
  if (americas.has(ca) && americas.has(cb)) return true;
  if (afroEurasia.has(ca) && afroEurasia.has(cb)) return true;
  return ca === cb;
}

let cachedPairPool: BorderHopPair[] | null = null;

/**
 * Deterministic pool of playable Border Hop country pairs:
 * - Optimal intermediate hops (`par`) in 3..6
 * - Same macro landmass (Americas or Afro-Eurasia), no French Guiana overseas bridge
 * - Well-connected countries (excludes tiny microstates with only 1 neighbor on tiny islands)
 */
export function getBorderHopPairPool(): readonly BorderHopPair[] {
  if (cachedPairPool) return cachedPairPool;

  const eligible = COUNTRY_ROWS.filter((c) => {
    const geo = COUNTRY_GEO[c.code];
    return geo && geo.neighbors.length >= 1 && geo.areaKm2 >= 2_500;
  })
    .map((c) => c.code)
    .sort((a, b) => a.localeCompare(b));

  const pairs: BorderHopPair[] = [];
  for (let i = 0; i < eligible.length; i += 1) {
    const start = eligible[i];
    // Run single BFS from start to get shortest paths to all targets at depth 4..7 (par 3..6)
    const parent = new Map<string, string | null>([[start, null]]);
    const depth = new Map<string, number>([[start, 0]]);
    const queue = [start];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const d = depth.get(current)!;
      if (d >= 7) continue;
      for (const next of COUNTRY_GEO[current]?.neighbors ?? []) {
        if (!depth.has(next)) {
          depth.set(next, d + 1);
          parent.set(next, current);
          queue.push(next);
        }
      }
    }

    for (let j = i + 1; j < eligible.length; j += 1) {
      const end = eligible[j];
      const edges = depth.get(end);
      if (edges === undefined || edges < 4 || edges > 7) continue;
      if (!sameMacroLandmass(start, end)) continue;

      const path: string[] = [];
      let cursor: string | null = end;
      while (cursor !== null) {
        path.push(cursor);
        cursor = parent.get(cursor) ?? null;
      }
      path.reverse();
      if (usesExoticOverseasEdge(path)) continue;

      const par = path.length - 2; // 3..6
      pairs.push({
        startCode: start,
        endCode: end,
        optimalPath: path,
        par,
        maxGuesses: Math.min(12, par + 4),
      });
    }
  }

  cachedPairPool = pairs;
  return cachedPairPool;
}

/** Pick today's deterministic Border Hop country pair (cycles cleanly without consecutive repeats). */
export function pickDailyBorderHopPair(gameDate: GameDate): BorderHopPair {
  const pool = getBorderHopPairPool();
  const dayIndex = daysBetween(LAUNCH_DATE, gameDate);
  const rng = createSeededRng(`border-hop:daily:v1:${dayIndex}`);
  const prevRng = createSeededRng(`border-hop:daily:v1:${dayIndex - 1}`);
  const prevIndex = Math.floor(prevRng() * pool.length);
  let index = Math.floor(rng() * pool.length);

  // Avoid repeating start or end country on consecutive days.
  const prev = pool[prevIndex];
  for (let guard = 0; guard < 12; guard += 1) {
    const candidate = pool[index];
    if (
      candidate.startCode !== prev.startCode &&
      candidate.startCode !== prev.endCode &&
      candidate.endCode !== prev.startCode &&
      candidate.endCode !== prev.endCode
    ) {
      break;
    }
    index = (index + 97) % pool.length;
  }

  const chosen = pool[index];
  // Deterministically flip direction half the time for variety.
  if (rng() >= 0.5) {
    return {
      startCode: chosen.endCode,
      endCode: chosen.startCode,
      optimalPath: [...chosen.optimalPath].reverse(),
      par: chosen.par,
      maxGuesses: chosen.maxGuesses,
    };
  }
  return chosen;
}

/** Pick a random Border Hop pair for Unlimited play. */
export function pickUnlimitedBorderHopPair(seed?: string): BorderHopPair {
  const pool = getBorderHopPairPool();
  const rng = seed ? createSeededRng(seed) : () => Math.random();
  const chosen = seededShuffle(pool, rng)[0];
  if (rng() >= 0.5) {
    return {
      startCode: chosen.endCode,
      endCode: chosen.startCode,
      optimalPath: [...chosen.optimalPath].reverse(),
      par: chosen.par,
      maxGuesses: chosen.maxGuesses,
    };
  }
  return chosen;
}

/** Compute Border Hop score out of 10,000. */
export function scoreBorderHop(params: {
  solved: boolean;
  guessCount: number;
  par: number;
  hopsRemaining: number;
}): number {
  const { solved, guessCount, par, hopsRemaining } = params;
  if (solved) {
    const extra = Math.max(0, guessCount - par);
    return Math.max(3_000, 10_000 - extra * 1_500);
  }
  if (par <= 0) return 0;
  const closedRatio = Math.max(0, Math.min(1, (par - hopsRemaining) / par));
  return Math.round((closedRatio * 1_000) / 10) * 10;
}

/** Evaluate a Border Hop game state from start, end, and ordered user guesses. */
export function evaluateBorderHop(
  pair: BorderHopPair,
  rawGuesses: readonly string[],
  gaveUp = false,
): BorderHopEvaluation {
  const optimalSet = shortestPathNodeSet(pair.startCode, pair.endCode);

  const uniqueGuesses: string[] = [];
  const seen = new Set<string>([pair.startCode, pair.endCode]);
  for (const raw of rawGuesses) {
    const code = raw.trim().toUpperCase();
    if (!COUNTRY_GEO[code] || seen.has(code)) continue;
    seen.add(code);
    uniqueGuesses.push(code);
  }

  const allowedSoFar = new Set<string>([pair.startCode, pair.endCode]);
  const guessEntries: BorderHopGuessEntry[] = [];
  let prevRemaining = pair.par;

  for (const code of uniqueGuesses) {
    allowedSoFar.add(code);
    const startComp = reachableWithin(pair.startCode, allowedSoFar);
    const endComp = reachableWithin(pair.endCode, allowedSoFar);
    const nextRemaining = minAdditionalCountriesBetween(startComp, endComp);

    let quality: BorderHopGuessQuality = "detour";
    if (optimalSet.has(code) || nextRemaining < prevRemaining) {
      quality = "optimal";
    } else if (startComp.has(code) || endComp.has(code)) {
      quality = "helpful";
    }
    prevRemaining = nextRemaining;

    const country = countryByCode(code);
    guessEntries.push({
      code,
      name: country?.name ?? code,
      flag: country?.flag ?? "🏳️",
      quality,
      connectedToStart: startComp.has(code),
      connectedToEnd: endComp.has(code),
    });
  }

  const connectedFromStart = reachableWithin(pair.startCode, allowedSoFar);
  const connectedToEnd = reachableWithin(pair.endCode, allowedSoFar);

  // Refresh final connection badges for all guesses against the latest graph state
  const finalEntries = guessEntries.map((entry) => ({
    ...entry,
    connectedToStart: connectedFromStart.has(entry.code),
    connectedToEnd: connectedToEnd.has(entry.code),
  }));

  const solved = connectedFromStart.has(pair.endCode);
  const winningPath = solved
    ? shortestBorderPath(pair.startCode, pair.endCode, allowedSoFar)
    : null;
  const hopsRemaining = solved
    ? 0
    : minAdditionalCountriesBetween(connectedFromStart, connectedToEnd);

  let status: "playing" | "won" | "lost" | "gave-up" = "playing";
  if (solved) status = "won";
  else if (gaveUp) status = "gave-up";
  else if (finalEntries.length >= pair.maxGuesses) status = "lost";

  const score =
    status === "playing"
      ? 0
      : scoreBorderHop({
          solved,
          guessCount: finalEntries.length,
          par: pair.par,
          hopsRemaining,
        });

  return {
    startCode: pair.startCode,
    endCode: pair.endCode,
    par: pair.par,
    maxGuesses: pair.maxGuesses,
    optimalPath: pair.optimalPath,
    connectedFromStart,
    connectedToEnd,
    solved,
    status,
    winningPath,
    hopsRemaining,
    guesses: finalEntries,
    score,
  };
}

/** Build a spoiler-free share card for Border Hop (shows Start -> End prompt, hides hops). */
export function buildBorderHopShareText(params: {
  evaluation: BorderHopEvaluation;
  gameDate?: GameDate;
  topPercent?: number | null;
  totalPlays?: number;
}): string {
  const { evaluation, gameDate, topPercent, totalPlays } = params;
  const start = countryByCode(evaluation.startCode);
  const end = countryByCode(evaluation.endCode);
  const title = gameDate
    ? `🧭 Border Hop #${getDailyPuzzleNumber(gameDate)}`
    : "🧭 Border Hop Unlimited";
  const routeLine = `${start?.flag ?? ""} ${start?.name ?? evaluation.startCode} → ${end?.flag ?? ""} ${end?.name ?? evaluation.endCode}`;
  const blocks = evaluation.guesses
    .map((g) =>
      g.quality === "optimal" ? "🟩" : g.quality === "helpful" ? "🟨" : "⬜",
    )
    .join("");
  const resultLine = evaluation.solved
    ? `Connected in ${evaluation.guesses.length} ${
        evaluation.guesses.length === 1 ? "hop" : "hops"
      } (Par ${evaluation.par}) · ${evaluation.score.toLocaleString("en-US")} / 10,000 pts`
    : `${evaluation.hopsRemaining} ${
        evaluation.hopsRemaining === 1 ? "hop" : "hops"
      } short (Par ${evaluation.par}) · ${evaluation.score.toLocaleString("en-US")} pts`;

  const lines = [title, routeLine, resultLine, blocks || "🏳️"];
  if (
    topPercent !== undefined &&
    topPercent !== null &&
    totalPlays !== undefined &&
    totalPlays >= 5
  ) {
    lines.push(
      `Global Rank: Top ${topPercent}% today (${totalPlays.toLocaleString("en-US")} players)`,
    );
  }
  lines.push(`${SITE.origin}/play/border-hop`);
  return lines.join("\n");
}
