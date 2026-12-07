import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO, type CountryGeo } from "@/data/country-geo";
import { countryByCode, type Country } from "@/lib/countries";
import { SITE } from "@/lib/seo/site";
import { LAUNCH_DATE, daysBetween, type GameDate } from "@/lib/time/game-day";
import { createSeededRng, getDailyPuzzleNumber, seededShuffle } from "./rng";
import type { GridRarityResponse } from "./types";

export type CriterionGroup =
  | "continent"
  | "coastline"
  | "language"
  | "letter"
  | "borders"
  | "area"
  | "hemisphere"
  | "name";

export interface GridCriterion {
  id: string;
  label: string;
  /** Compact <=14-char label for 375px mobile grid headers. */
  shortLabel: string;
  group: CriterionGroup;
  description: string;
  match: (country: Country, geo: CountryGeo) => boolean;
}

export interface GridCellSpec {
  index: number; // 0..8 (row * 3 + col)
  row: number;
  col: number;
  rowCriterion: GridCriterion;
  colCriterion: GridCriterion;
  validCodes: string[];
}

export interface RarityGridBoard {
  id: string;
  rows: [GridCriterion, GridCriterion, GridCriterion];
  cols: [GridCriterion, GridCriterion, GridCriterion];
  cells: GridCellSpec[];
}

export type RarityTier = "mythical" | "epic" | "rare" | "uncommon" | "common";

export interface CellRarityInfo {
  percent: number | null;
  tier: RarityTier | null;
  label: string;
  isLive: boolean;
  totalPicks: number;
}

export const GRID_MAX_GUESSES = 12;
export const MIN_LIVE_PICKS_FOR_RARITY = 5;

function startsInRange(name: string, from: string, to: string): boolean {
  const first = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .charAt(0)
    .toUpperCase();
  return first >= from && first <= to;
}

function hasLanguage(country: Country, lang: string): boolean {
  return country.languages.includes(lang);
}

/** Rich geography criteria catalog over all 197 countries. */
export const GRID_CRITERIA: readonly GridCriterion[] = [
  // Continents & macro-regions
  {
    id: "cont-europe",
    label: "Europe",
    shortLabel: "Europe",
    group: "continent",
    description: "Country located in Europe",
    match: (c) => c.continent === "Europe",
  },
  {
    id: "cont-africa",
    label: "Africa",
    shortLabel: "Africa",
    group: "continent",
    description: "Country located in Africa",
    match: (c) => c.continent === "Africa",
  },
  {
    id: "cont-asia",
    label: "Asia",
    shortLabel: "Asia",
    group: "continent",
    description: "Country located in Asia",
    match: (c) => c.continent === "Asia",
  },
  {
    id: "cont-americas",
    label: "Americas",
    shortLabel: "Americas",
    group: "continent",
    description: "Country in North or South America",
    match: (c) => c.continent === "North America" || c.continent === "South America",
  },
  {
    id: "cont-north-america",
    label: "North America",
    shortLabel: "N. America",
    group: "continent",
    description: "Country in North America (incl. Central America & Caribbean)",
    match: (c) => c.continent === "North America",
  },
  {
    id: "cont-south-america",
    label: "South America",
    shortLabel: "S. America",
    group: "continent",
    description: "Country in South America",
    match: (c) => c.continent === "South America",
  },
  {
    id: "cont-oceania",
    label: "Oceania",
    shortLabel: "Oceania",
    group: "continent",
    description: "Country in Oceania",
    match: (c) => c.continent === "Oceania",
  },

  // Coastline / landlocked / island
  {
    id: "geo-landlocked",
    label: "Landlocked",
    shortLabel: "Landlocked",
    group: "coastline",
    description: "No open-ocean coastline",
    match: (c) => c.landlocked,
  },
  {
    id: "geo-island",
    label: "Island nation",
    shortLabel: "Island",
    group: "coastline",
    description: "Maritime island state with no land borders",
    match: (c) => c.island,
  },
  {
    id: "geo-coastal",
    label: "Coastal mainland",
    shortLabel: "Coastal",
    group: "coastline",
    description: "Has ocean coastline and at least one land border",
    match: (c, g) => !c.landlocked && !c.island && g.neighbors.length > 0,
  },

  // Official languages
  {
    id: "lang-english",
    label: "Speaks English",
    shortLabel: "English",
    group: "language",
    description: "English is an official language",
    match: (c) => hasLanguage(c, "English"),
  },
  {
    id: "lang-french",
    label: "Speaks French",
    shortLabel: "French",
    group: "language",
    description: "French is an official language",
    match: (c) => hasLanguage(c, "French"),
  },
  {
    id: "lang-spanish",
    label: "Speaks Spanish",
    shortLabel: "Spanish",
    group: "language",
    description: "Spanish is an official language",
    match: (c) => hasLanguage(c, "Spanish"),
  },
  {
    id: "lang-arabic",
    label: "Speaks Arabic",
    shortLabel: "Arabic",
    group: "language",
    description: "Arabic is an official language",
    match: (c) => hasLanguage(c, "Arabic"),
  },
  {
    id: "lang-portuguese",
    label: "Speaks Portuguese",
    shortLabel: "Portuguese",
    group: "language",
    description: "Portuguese is an official language",
    match: (c) => hasLanguage(c, "Portuguese"),
  },
  {
    id: "lang-multi",
    label: "2+ Official Languages",
    shortLabel: "2+ Languages",
    group: "language",
    description: "Lists two or more official languages",
    match: (c) => c.languages.length >= 2,
  },

  // Starting letter buckets
  {
    id: "alpha-af",
    label: "Starts A–F",
    shortLabel: "A–F",
    group: "letter",
    description: "Country name starts with A through F",
    match: (c) => startsInRange(c.name, "A", "F"),
  },
  {
    id: "alpha-gm",
    label: "Starts G–M",
    shortLabel: "G–M",
    group: "letter",
    description: "Country name starts with G through M",
    match: (c) => startsInRange(c.name, "G", "M"),
  },
  {
    id: "alpha-ns",
    label: "Starts N–S",
    shortLabel: "N–S",
    group: "letter",
    description: "Country name starts with N through S",
    match: (c) => startsInRange(c.name, "N", "S"),
  },
  {
    id: "alpha-tz",
    label: "Starts T–Z",
    shortLabel: "T–Z",
    group: "letter",
    description: "Country name starts with T through Z",
    match: (c) => startsInRange(c.name, "T", "Z"),
  },

  // Border counts
  {
    id: "borders-1-2",
    label: "1–2 Land Borders",
    shortLabel: "1–2 Borders",
    group: "borders",
    description: "Shares a land border with 1 or 2 countries",
    match: (_c, g) => g.neighbors.length >= 1 && g.neighbors.length <= 2,
  },
  {
    id: "borders-3-4",
    label: "3–4 Land Borders",
    shortLabel: "3–4 Borders",
    group: "borders",
    description: "Shares a land border with 3 or 4 countries",
    match: (_c, g) => g.neighbors.length >= 3 && g.neighbors.length <= 4,
  },
  {
    id: "borders-5-plus",
    label: "5+ Land Borders",
    shortLabel: "5+ Borders",
    group: "borders",
    description: "Shares a land border with 5 or more countries",
    match: (_c, g) => g.neighbors.length >= 5,
  },

  // Area buckets
  {
    id: "area-large",
    label: "Large (>500k km²)",
    shortLabel: ">500k km²",
    group: "area",
    description: "Total land area above 500,000 km²",
    match: (_c, g) => g.areaKm2 > 500_000,
  },
  {
    id: "area-medium",
    label: "Mid-size (50k–500k)",
    shortLabel: "50k–500k",
    group: "area",
    description: "Total land area between 50,000 and 500,000 km²",
    match: (_c, g) => g.areaKm2 >= 50_000 && g.areaKm2 <= 500_000,
  },
  {
    id: "area-compact",
    label: "Compact (<50k km²)",
    shortLabel: "<50k km²",
    group: "area",
    description: "Total land area under 50,000 km²",
    match: (_c, g) => g.areaKm2 < 50_000,
  },

  // Hemispheres
  {
    id: "hemi-north",
    label: "Northern Hemisphere",
    shortLabel: "N. Hem.",
    group: "hemisphere",
    description: "Primary landmass centroid north of the Equator",
    match: (_c, g) => g.lat > 0,
  },
  {
    id: "hemi-south",
    label: "Southern Hemisphere",
    shortLabel: "S. Hem.",
    group: "hemisphere",
    description: "Primary landmass centroid south of the Equator",
    match: (_c, g) => g.lat < 0,
  },

  // Name structure
  {
    id: "name-short",
    label: "≤ 6 Letters",
    shortLabel: "≤ 6 Letters",
    group: "name",
    description: "Country name has 6 or fewer letters",
    match: (c) => c.name.replace(/[^A-Za-z]/g, "").length <= 6,
  },
  {
    id: "name-long",
    label: "≥ 8 Letters",
    shortLabel: "≥ 8 Letters",
    group: "name",
    description: "Country name has 8 or more letters",
    match: (c) => c.name.replace(/[^A-Za-z]/g, "").length >= 8,
  },
];

const CRITERIA_BY_ID = new Map(GRID_CRITERIA.map((c) => [c.id, c]));

// Precompute matching country codes per criterion once.
const CRITERION_MATCH_SET = new Map<string, Set<string>>(
  GRID_CRITERIA.map((criterion) => {
    const matched = new Set<string>();
    for (const country of COUNTRY_ROWS) {
      const geo = COUNTRY_GEO[country.code];
      if (geo && criterion.match(country, geo)) {
        matched.add(country.code);
      }
    }
    return [criterion.id, matched];
  }),
);

function intersectionCodes(rowId: string, colId: string): string[] {
  const rowSet = CRITERION_MATCH_SET.get(rowId);
  const colSet = CRITERION_MATCH_SET.get(colId);
  if (!rowSet || !colSet) return [];
  const out: string[] = [];
  for (const code of rowSet) {
    if (colSet.has(code)) out.push(code);
  }
  return out;
}

/** Verify all 9 cells can be filled simultaneously with 9 distinct countries (Kuhn bipartite matching). */
function hasDistinctNineSolution(cellCodeLists: readonly (readonly string[])[]): boolean {
  if (cellCodeLists.length !== 9) return false;
  const ownerOfCountry = new Map<string, number>();

  const tryMatch = (cellIdx: number, visited: Set<string>): boolean => {
    for (const code of cellCodeLists[cellIdx]) {
      if (visited.has(code)) continue;
      visited.add(code);
      const currentOwner = ownerOfCountry.get(code);
      if (currentOwner === undefined || tryMatch(currentOwner, visited)) {
        ownerOfCountry.set(code, cellIdx);
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < 9; i += 1) {
    if (!tryMatch(i, new Set())) return false;
  }
  return true;
}

function tryBuildBoard(
  id: string,
  rows: [GridCriterion, GridCriterion, GridCriterion],
  cols: [GridCriterion, GridCriterion, GridCriterion],
): RarityGridBoard | null {
  const rowIds = new Set(rows.map((r) => r.id));
  const rowGroups = new Set(rows.map((r) => r.group));
  for (const col of cols) {
    if (rowIds.has(col.id)) return null;
    if (rowGroups.has(col.group)) return null;
  }

  const cells: GridCellSpec[] = [];
  const lists: string[][] = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const validCodes = intersectionCodes(rows[r].id, cols[c].id);
      if (validCodes.length < 3) return null;
      validCodes.sort((a, b) => a.localeCompare(b));
      lists.push(validCodes);
      cells.push({
        index: r * 3 + c,
        row: r,
        col: c,
        rowCriterion: rows[r],
        colCriterion: cols[c],
        validCodes,
      });
    }
  }

  if (!hasDistinctNineSolution(lists)) return null;
  return { id, rows, cols, cells };
}

// Guaranteed high-variety fallback board if random draws ever exhaust budget.
const FALLBACK_BOARD_SPEC: readonly [
  [string, string, string],
  [string, string, string],
] = [
  ["cont-europe", "cont-africa", "cont-asia"],
  ["geo-landlocked", "borders-5-plus", "alpha-af"],
];

/**
 * Deterministically generate a solvable 3x3 Geo Rarity Grid from a seed.
 * Guarantees every cell has >= 3 valid countries AND a 9-distinct-country full solution exists.
 */
export function generateRarityGrid(seed: string): RarityGridBoard {
  const rng = createSeededRng(`rarity-grid:v1:${seed}`);

  // Prefer crisp geography rows (continents / languages / coastline) vs orthogonal columns.
  const rowCandidates = GRID_CRITERIA.filter((c) =>
    ["continent", "language", "coastline", "hemisphere"].includes(c.group),
  );
  const colCandidates = GRID_CRITERIA.filter((c) =>
    ["coastline", "borders", "area", "letter", "language", "name", "hemisphere"].includes(
      c.group,
    ),
  );

  for (let attempt = 0; attempt < 250; attempt += 1) {
    const shuffledRows = seededShuffle(rowCandidates, rng);
    const pickedRows: GridCriterion[] = [];
    const seenRowIds = new Set<string>();
    const rowGroupCounts = new Map<CriterionGroup, number>();

    for (const candidate of shuffledRows) {
      if (pickedRows.length === 3) break;
      if (seenRowIds.has(candidate.id)) continue;
      // Allow up to 3 continents on the row axis (classic GeoGrid look), max 2 of other groups.
      const maxInGroup = candidate.group === "continent" ? 3 : 2;
      const used = rowGroupCounts.get(candidate.group) ?? 0;
      if (used >= maxInGroup) continue;
      seenRowIds.add(candidate.id);
      rowGroupCounts.set(candidate.group, used + 1);
      pickedRows.push(candidate);
    }
    if (pickedRows.length < 3) continue;

    const usedRowGroups = new Set(pickedRows.map((r) => r.group));
    const eligibleCols = seededShuffle(
      colCandidates.filter((c) => !usedRowGroups.has(c.group)),
      rng,
    );

    // Filter to columns that intersect every chosen row with >= 3 countries!
    const strongCols = eligibleCols.filter((col) =>
      pickedRows.every((row) => intersectionCodes(row.id, col.id).length >= 3),
    );
    if (strongCols.length < 3) continue;

    // Pick 3 columns favoring diverse groups (max 1 per group if possible)
    const pickedCols: GridCriterion[] = [];
    const colGroups = new Set<CriterionGroup>();
    for (const col of strongCols) {
      if (pickedCols.length === 3) break;
      if (!colGroups.has(col.group)) {
        colGroups.add(col.group);
        pickedCols.push(col);
      }
    }
    if (pickedCols.length < 3) {
      for (const col of strongCols) {
        if (pickedCols.length === 3) break;
        if (!pickedCols.some((p) => p.id === col.id)) pickedCols.push(col);
      }
    }
    if (pickedCols.length < 3) continue;

    const board = tryBuildBoard(
      seed,
      pickedRows as [GridCriterion, GridCriterion, GridCriterion],
      pickedCols as [GridCriterion, GridCriterion, GridCriterion],
    );
    if (board) return board;
  }

  const fallbackRows = FALLBACK_BOARD_SPEC[0].map((id) => CRITERIA_BY_ID.get(id)!) as [
    GridCriterion,
    GridCriterion,
    GridCriterion,
  ];
  const fallbackCols = FALLBACK_BOARD_SPEC[1].map((id) => CRITERIA_BY_ID.get(id)!) as [
    GridCriterion,
    GridCriterion,
    GridCriterion,
  ];
  return tryBuildBoard(seed, fallbackRows, fallbackCols)!;
}

/** Deterministic daily 3x3 Geo Rarity Grid for an America/New_York game date. */
export function getDailyRarityGrid(gameDate: GameDate): RarityGridBoard {
  const dayIndex = daysBetween(LAUNCH_DATE, gameDate);
  return generateRarityGrid(`daily:${dayIndex}:${gameDate}`);
}

/** Check if a country is valid for a given cell, returning a helpful reason if not. */
export function checkGridCellAnswer(
  cell: GridCellSpec,
  countryCode: string,
): { valid: true } | { valid: false; reason: string } {
  const code = countryCode.trim().toUpperCase();
  const country = countryByCode(code);
  const geo = COUNTRY_GEO[code];
  if (!country || !geo) {
    return { valid: false, reason: "Choose a valid country from the list." };
  }
  const matchesRow = cell.rowCriterion.match(country, geo);
  const matchesCol = cell.colCriterion.match(country, geo);
  if (matchesRow && matchesCol) {
    return { valid: true };
  }
  if (!matchesRow && !matchesCol) {
    return {
      valid: false,
      reason: `${country.name} does not match "${cell.rowCriterion.label}" or "${cell.colCriterion.label}".`,
    };
  }
  if (!matchesRow) {
    return {
      valid: false,
      reason: `${country.name} matches "${cell.colCriterion.label}", but not "${cell.rowCriterion.label}".`,
    };
  }
  return {
    valid: false,
    reason: `${country.name} matches "${cell.rowCriterion.label}", but not "${cell.colCriterion.label}".`,
  };
}

/** Map a live pick percentage (0..100) to its rarity tier. */
export function rarityTierFromPercent(percent: number): {
  tier: RarityTier;
  label: string;
} {
  if (percent < 2) return { tier: "mythical", label: "Mythical" };
  if (percent < 8) return { tier: "epic", label: "Epic" };
  if (percent < 20) return { tier: "rare", label: "Rare" };
  if (percent < 40) return { tier: "uncommon", label: "Uncommon" };
  return { tier: "common", label: "Common" };
}

/** Compute live rarity info for a cell pick from `/api/game/grid-rarity`, with clean fallback when total < 5. */
export function computeCellRarity(
  cellIndex: number,
  countryCode: string,
  rarity: GridRarityResponse | null,
): CellRarityInfo {
  const key = String(cellIndex);
  const totalPicks = rarity?.cellTotals?.[key] ?? 0;
  if (!rarity || totalPicks < MIN_LIVE_PICKS_FOR_RARITY) {
    return {
      percent: null,
      tier: null,
      label: "Early pick",
      isLive: false,
      totalPicks,
    };
  }
  const picks = rarity.picks?.[key]?.[countryCode.toUpperCase()] ?? 0;
  const rawPercent = (picks / totalPicks) * 100;
  const percent = Math.max(0.1, Math.min(100, Math.round(rawPercent * 10) / 10));
  const { tier, label } = rarityTierFromPercent(percent);
  return {
    percent,
    tier,
    label,
    isLive: true,
    totalPicks,
  };
}

/** Score a finished 3x3 Geo Rarity Grid out of 10,000. */
export function scoreRarityGrid(params: {
  board: RarityGridBoard;
  answers: Readonly<Record<number, string>>;
  rarity: GridRarityResponse | null;
}): { score: number; avgRarityPercent: number | null; filledCount: number } {
  const { board, answers, rarity } = params;
  let totalPoints = 0;
  let livePercentSum = 0;
  let livePercentCount = 0;
  let filledCount = 0;

  for (const cell of board.cells) {
    const code = answers[cell.index];
    if (!code) continue;
    filledCount += 1;
    const info = computeCellRarity(cell.index, code, rarity);
    if (info.isLive && info.percent !== null) {
      livePercentSum += info.percent;
      livePercentCount += 1;
      // Rarer picks earn higher share of the 1,111.11 cell ceiling
      const rarityFactor = Math.max(0.35, 1 - info.percent / 130);
      totalPoints += (10_000 / 9) * rarityFactor;
    } else {
      // Deterministic structural uniqueness estimate when < 5 live picks exist
      const geo = COUNTRY_GEO[code];
      const poolBonus = Math.min(1, cell.validCodes.length / 25);
      const smallerBonus = geo ? Math.max(0, 1 - Math.log10(Math.max(100, geo.areaKm2)) / 7) : 0.3;
      const factor = Math.min(0.98, 0.72 + poolBonus * 0.14 + smallerBonus * 0.14);
      totalPoints += (10_000 / 9) * factor;
    }
  }

  const score = Math.min(10_000, Math.round(totalPoints / 10) * 10);
  const avgRarityPercent =
    livePercentCount > 0
      ? Math.round((livePercentSum / livePercentCount) * 10) / 10
      : null;

  return { score, avgRarityPercent, filledCount };
}

/** Build a spoiler-free 3x3 emoji share card for Geo Rarity Grid. */
export function buildRarityGridShareText(params: {
  board: RarityGridBoard;
  answers: Readonly<Record<number, string>>;
  rarity: GridRarityResponse | null;
  score: number;
  gameDate?: GameDate;
  topPercent?: number | null;
  totalPlays?: number;
}): string {
  const { board, answers, rarity, score, gameDate, topPercent, totalPlays } = params;
  const title = gameDate
    ? `🧩 Geo Rarity Grid #${getDailyPuzzleNumber(gameDate)}`
    : "🧩 Geo Rarity Grid Unlimited";

  const filledCount = board.cells.reduce(
    (count, cell) => count + (answers[cell.index] ? 1 : 0),
    0,
  );
  const gridLines: string[] = [];
  for (let r = 0; r < 3; r += 1) {
    let line = "";
    for (let c = 0; c < 3; c += 1) {
      const idx = r * 3 + c;
      const code = answers[idx];
      if (!code) {
        line += "⬜";
      } else {
        const info = computeCellRarity(idx, code, rarity);
        if (info.tier === "mythical") line += "💎";
        else if (info.tier === "epic") line += "🟣";
        else if (info.tier === "rare") line += "🟦";
        else line += "🟩";
      }
    }
    gridLines.push(line);
  }

  const lines = [
    title,
    `${filledCount}/9 cells · ${score.toLocaleString("en-US")} / 10,000 pts`,
    ...gridLines,
  ];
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
  lines.push(`${SITE.origin}/play/grid`);
  return lines.join("\n");
}
