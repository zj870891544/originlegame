import { COUNTRY_GEO } from "@/data/country-geo";
import { countryByCode, type Country } from "@/lib/countries";

export const DEFAULT_MAX_ROUTES = 5;
export const MAX_ROUTES_LIMIT = 20;
export const MAX_WAYPOINTS = 4;

export interface RouteFinderInput {
  startCode: string;
  endCode: string;
  excludeCodes?: readonly string[];
  mustIncludeCodes?: readonly string[];
  maxRoutes?: number;
}

export interface BorderRoute {
  codes: string[];
  countries: Country[];
  /** Intermediate countries needed between start and destination (matches Travle scoring). */
  intermediateCount: number;
  /** Number of land border crossings (edges) along the route. */
  borderCrossings: number;
}

export type RouteStatus = "found" | "same" | "no-path" | "invalid";

export interface RouteResult {
  status: RouteStatus;
  start: Country | null;
  end: Country | null;
  /** Intermediate countries required on the shortest route (0 for direct border neighbors). */
  totalHops: number;
  /** Number of border crossings (edges) on the shortest route (1 for direct border neighbors). */
  borderCrossings: number;
  routes: BorderRoute[];
  excludedCodes: string[];
  mustIncludeCodes: string[];
  message?: string;
  suggestions?: string[];
}

function normalizeCode(raw: string): string {
  return typeof raw === "string" ? raw.trim().toUpperCase() : "";
}

function isValidCode(code: string): boolean {
  return Boolean(code && COUNTRY_GEO[code] && countryByCode(code));
}

function neighborsOf(code: string, excluded: ReadonlySet<string>): string[] {
  const geo = COUNTRY_GEO[code];
  if (!geo) return [];
  return geo.neighbors.filter((neighbor) => !excluded.has(neighbor) && isValidCode(neighbor));
}

function buildRoute(codes: string[]): BorderRoute {
  const countries = codes.map((code) => countryByCode(code)!);
  const borderCrossings = Math.max(0, codes.length - 1);
  const intermediateCount = Math.max(0, codes.length - 2);
  return { codes, countries, intermediateCount, borderCrossings };
}

function hasAnyPathIgnoringExclusions(startCode: string, endCode: string): boolean {
  const visited = new Set<string>([startCode]);
  const queue: string[] = [startCode];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    if (current === endCode) return true;
    const geo = COUNTRY_GEO[current];
    if (!geo) continue;
    for (const next of geo.neighbors) {
      if (!visited.has(next) && isValidCode(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

/** Standard BFS enumerating up to `maxRoutes` shortest simple paths with no waypoints. */
function findShortestDirect(
  startCode: string,
  endCode: string,
  excluded: ReadonlySet<string>,
  maxRoutes: number,
): string[][] {
  const dist = new Map<string, number>([[startCode, 0]]);
  const parents = new Map<string, string[]>();
  const queue: string[] = [startCode];
  let head = 0;
  let targetDist = Infinity;

  while (head < queue.length) {
    const current = queue[head++];
    const currentDist = dist.get(current)!;
    if (currentDist >= targetDist) continue;

    for (const next of neighborsOf(current, excluded)) {
      const nextDist = currentDist + 1;
      const seen = dist.get(next);
      if (seen === undefined) {
        dist.set(next, nextDist);
        parents.set(next, [current]);
        if (next === endCode) {
          targetDist = nextDist;
        } else {
          queue.push(next);
        }
      } else if (seen === nextDist) {
        parents.get(next)!.push(current);
      }
    }
  }

  if (!dist.has(endCode)) return [];

  const results: string[][] = [];
  const suffix: string[] = [endCode];

  function backtrack(node: string): void {
    if (results.length >= maxRoutes) return;
    if (node === startCode) {
      results.push([...suffix].reverse());
      return;
    }
    const preds = parents.get(node);
    if (!preds) return;
    const sorted = [...preds].sort();
    for (const pred of sorted) {
      suffix.push(pred);
      backtrack(pred);
      suffix.pop();
      if (results.length >= maxRoutes) return;
    }
  }

  backtrack(endCode);
  return results;
}

/**
 * Shortest simple paths passing through every waypoint in `waypoints`.
 * First checks exact state-space BFS over `(node, visitedWaypointMask)`; if
 * the shortest walk repeats a node (e.g. a narrow bottleneck), runs a bounded
 * simple-path BFS to find genuinely non-repeating routes.
 */
function findShortestWithWaypoints(
  startCode: string,
  endCode: string,
  waypoints: readonly string[],
  excluded: ReadonlySet<string>,
  maxRoutes: number,
): string[][] {
  const waypointIndex = new Map<string, number>(waypoints.map((code, idx) => [code, idx]));
  const fullMask = (1 << waypoints.length) - 1;
  const stateKey = (code: string, mask: number) => `${code}:${mask}`;

  const dist = new Map<string, number>([[stateKey(startCode, 0), 0]]);
  const parents = new Map<string, Array<{ code: string; mask: number }>>();
  const queue: Array<{ code: string; mask: number }> = [{ code: startCode, mask: 0 }];
  let head = 0;
  let targetDist = Infinity;

  while (head < queue.length) {
    const current = queue[head++];
    const currentKey = stateKey(current.code, current.mask);
    const currentDist = dist.get(currentKey)!;
    if (currentDist >= targetDist) continue;

    for (const next of neighborsOf(current.code, excluded)) {
      const bit = waypointIndex.get(next);
      const nextMask = bit !== undefined ? current.mask | (1 << bit) : current.mask;
      const nextKey = stateKey(next, nextMask);
      const nextDist = currentDist + 1;
      const seen = dist.get(nextKey);

      if (seen === undefined) {
        dist.set(nextKey, nextDist);
        parents.set(nextKey, [current]);
        if (next === endCode && nextMask === fullMask) {
          targetDist = nextDist;
        } else {
          queue.push({ code: next, mask: nextMask });
        }
      } else if (seen === nextDist) {
        parents.get(nextKey)!.push(current);
      }
    }
  }

  const endKey = stateKey(endCode, fullMask);
  if (!dist.has(endKey)) return [];

  const simpleResults: string[][] = [];
  const seenSignatures = new Set<string>();
  const suffix: string[] = [endCode];
  const usedInSuffix = new Set<string>([endCode]);

  function backtrack(code: string, mask: number): void {
    if (simpleResults.length >= maxRoutes) return;
    if (code === startCode && mask === 0) {
      const path = [...suffix].reverse();
      const sig = path.join(">");
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        simpleResults.push(path);
      }
      return;
    }
    const preds = parents.get(stateKey(code, mask));
    if (!preds) return;
    const sorted = [...preds].sort((a, b) => a.code.localeCompare(b.code) || a.mask - b.mask);
    for (const pred of sorted) {
      if (usedInSuffix.has(pred.code)) continue;
      suffix.push(pred.code);
      usedInSuffix.add(pred.code);
      backtrack(pred.code, pred.mask);
      usedInSuffix.delete(pred.code);
      suffix.pop();
      if (simpleResults.length >= maxRoutes) return;
    }
  }

  backtrack(endCode, fullMask);
  if (simpleResults.length > 0) return simpleResults;

  // Fallback: bounded simple-path BFS when shortest walk backtracked across a bottleneck.
  const MAX_EXPANDED = 12_000;
  let expanded = 0;
  let bestLen = Infinity;
  const fallbackQueue: Array<{ path: string[]; mask: number }> = [{ path: [startCode], mask: 0 }];
  let fbHead = 0;

  while (fbHead < fallbackQueue.length && expanded < MAX_EXPANDED) {
    const item = fallbackQueue[fbHead++];
    expanded++;
    if (item.path.length >= bestLen) continue;
    const current = item.path[item.path.length - 1];

    for (const next of neighborsOf(current, excluded)) {
      if (item.path.includes(next)) continue;
      const bit = waypointIndex.get(next);
      const nextMask = bit !== undefined ? item.mask | (1 << bit) : item.mask;
      const nextPath = [...item.path, next];

      if (next === endCode && nextMask === fullMask) {
        if (nextPath.length < bestLen) {
          bestLen = nextPath.length;
          simpleResults.length = 0;
          seenSignatures.clear();
        }
        if (nextPath.length === bestLen && simpleResults.length < maxRoutes) {
          const sig = nextPath.join(">");
          if (!seenSignatures.has(sig)) {
            seenSignatures.add(sig);
            simpleResults.push(nextPath);
          }
        }
      } else if (nextPath.length < bestLen && next !== endCode) {
        fallbackQueue.push({ path: nextPath, mask: nextMask });
      }
    }
  }

  return simpleResults;
}

/**
 * Find the shortest land-border routes between two countries using the Natural Earth
 * zero-distance border graph (`COUNTRY_GEO[code].neighbors`).
 */
export function findShortestBorderRoutes(input: RouteFinderInput): RouteResult {
  const startCode = normalizeCode(input.startCode);
  const endCode = normalizeCode(input.endCode);
  const maxRoutes = input.maxRoutes ?? DEFAULT_MAX_ROUTES;

  const invalid = (message: string): RouteResult => ({
    status: "invalid",
    start: isValidCode(startCode) ? countryByCode(startCode)! : null,
    end: isValidCode(endCode) ? countryByCode(endCode)! : null,
    totalHops: 0,
    borderCrossings: 0,
    routes: [],
    excludedCodes: [],
    mustIncludeCodes: [],
    message,
  });

  if (!isValidCode(startCode) || !isValidCode(endCode)) {
    return invalid("Choose valid start and destination countries from the list.");
  }
  if (!Number.isInteger(maxRoutes) || maxRoutes < 1 || maxRoutes > MAX_ROUTES_LIMIT) {
    return invalid(`Choose between 1 and ${MAX_ROUTES_LIMIT} routes.`);
  }

  const excludedCodes: string[] = [];
  const excludedSet = new Set<string>();
  for (const raw of input.excludeCodes ?? []) {
    const code = normalizeCode(raw);
    if (!code) continue;
    if (!isValidCode(code)) return invalid(`Unknown excluded country code: ${raw}.`);
    if (!excludedSet.has(code)) {
      excludedSet.add(code);
      excludedCodes.push(code);
    }
  }

  if (excludedSet.has(startCode) || excludedSet.has(endCode)) {
    return invalid("Start and destination countries cannot be excluded.");
  }

  const mustIncludeCodes: string[] = [];
  const mustSet = new Set<string>();
  for (const raw of input.mustIncludeCodes ?? []) {
    const code = normalizeCode(raw);
    if (!code) continue;
    if (!isValidCode(code)) return invalid(`Unknown waypoint country code: ${raw}.`);
    if (code === startCode || code === endCode) continue;
    if (!mustSet.has(code)) {
      mustSet.add(code);
      mustIncludeCodes.push(code);
    }
  }

  if (mustIncludeCodes.length > MAX_WAYPOINTS) {
    return invalid(`Choose up to ${MAX_WAYPOINTS} required waypoint countries.`);
  }

  for (const code of mustIncludeCodes) {
    if (excludedSet.has(code)) {
      return invalid("A required waypoint country cannot also be excluded.");
    }
  }

  const start = countryByCode(startCode)!;
  const end = countryByCode(endCode)!;

  if (startCode === endCode) {
    if (mustIncludeCodes.length > 0) {
      return invalid("Start and destination must be different countries when using waypoints.");
    }
    return {
      status: "same",
      start,
      end,
      totalHops: 0,
      borderCrossings: 0,
      routes: [buildRoute([startCode])],
      excludedCodes,
      mustIncludeCodes,
      message: `${start.name} is both the start and destination country — 0 intermediate guesses needed.`,
    };
  }

  const paths = mustIncludeCodes.length === 0
    ? findShortestDirect(startCode, endCode, excludedSet, maxRoutes)
    : findShortestWithWaypoints(startCode, endCode, mustIncludeCodes, excludedSet, maxRoutes);

  if (paths.length === 0) {
    const suggestions: string[] = [];
    const startNeighbors = COUNTRY_GEO[startCode].neighbors;
    const endNeighbors = COUNTRY_GEO[endCode].neighbors;

    if (startNeighbors.length === 0) {
      suggestions.push(`${start.name} has no land borders in the Natural Earth border graph (island / maritime nation).`);
    }
    if (endNeighbors.length === 0) {
      suggestions.push(`${end.name} has no land borders in the Natural Earth border graph (island / maritime nation).`);
    }

    for (const wp of mustIncludeCodes) {
      const wpNeighbors = COUNTRY_GEO[wp].neighbors;
      const wpCountry = countryByCode(wp)!;
      if (wpNeighbors.length === 0) {
        suggestions.push(`Required waypoint ${wpCountry.name} is an island nation with no land borders.`);
      } else if (wpNeighbors.length === 1) {
        const onlyNeighbor = countryByCode(wpNeighbors[0])?.name ?? wpNeighbors[0];
        suggestions.push(`${wpCountry.name} only borders ${onlyNeighbor}, so a non-repeating route cannot pass through it between two other countries.`);
      }
    }

    if (suggestions.length === 0 && (excludedCodes.length > 0 || mustIncludeCodes.length > 0) && hasAnyPathIgnoringExclusions(startCode, endCode)) {
      if (excludedCodes.length > 0) {
        suggestions.push("One or more excluded countries block every remaining land corridor. Try removing an excluded country.");
      }
      if (mustIncludeCodes.length > 0) {
        suggestions.push("No non-repeating land path visits every selected waypoint. Try removing a waypoint.");
      }
    }

    if (suggestions.length === 0) {
      suggestions.push(
        `${start.name} and ${end.name} sit on separate landmasses with no continuous land border between them (note that bridges and sea tunnels like the Channel Tunnel or Øresund Bridge are not treated as land borders here).`,
      );
    }

    return {
      status: "no-path",
      start,
      end,
      totalHops: 0,
      borderCrossings: 0,
      routes: [],
      excludedCodes,
      mustIncludeCodes,
      message: `No land-border route found between ${start.name} and ${end.name}.`,
      suggestions,
    };
  }

  const routes = paths.map(buildRoute);
  const totalHops = routes[0].intermediateCount;
  const borderCrossings = routes[0].borderCrossings;

  return {
    status: "found",
    start,
    end,
    totalHops,
    borderCrossings,
    routes,
    excludedCodes,
    mustIncludeCodes,
    message:
      totalHops === 0
        ? `${start.name} and ${end.name} share a direct land border (0 intermediate countries needed).`
        : `Shortest route needs ${totalHops} intermediate ${totalHops === 1 ? "country" : "countries"} (${borderCrossings} border crossings).`,
  };
}
