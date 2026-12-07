import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO } from "@/data/country-geo";
import {
  compassDirection,
  countryByCode,
  type CompassDirection,
  type Country,
} from "@/lib/countries";
import {
  CLUES,
  GUESSES,
  MAX_SCORE,
  closeMissPoints,
  cluePoints,
  solvedPoints,
} from "@/lib/official/scoring";
import { SITE } from "@/lib/seo/site";
import { getModelDistanceKm } from "@/lib/solver";
import { createSeededRng, seededShuffle } from "./rng";
import type {
  BonusOption,
  BonusQuestion,
  ChallengeClueInput,
  CountryDossier,
  DossierCategory,
  DossierGameState,
  DossierGuess,
  DossierPlayMode,
  HeatInfo,
  PlayableClue,
} from "./types";

export const MAX_DOSSIER_GUESSES = GUESSES;
export const DEFAULT_DOSSIER_CLUES = CLUES;
export const MAX_DOSSIER_SCORE = MAX_SCORE;

export const COMPASS_ARROWS: Record<CompassDirection, string> = {
  N: "↑",
  NE: "↗",
  E: "→",
  SE: "↘",
  S: "↓",
  SW: "↙",
  W: "←",
  NW: "↖",
};

const ALL_REGIONS: readonly string[] = [
  ...new Set(COUNTRY_ROWS.map((c) => c.region)),
].sort((a, b) => a.localeCompare(b));

/** Map border-to-border distance in km to an intuitive heat tier and badge. */
export function getHeatInfo(distanceKm: number): HeatInfo {
  if (distanceKm <= 0) {
    return { tier: "neighbor", label: "Border neighbor (0 km!)", emoji: "🔥" };
  }
  if (distanceKm <= 500) {
    return { tier: "scorching", label: "Scorching close", emoji: "🔥" };
  }
  if (distanceKm <= 1_500) {
    return { tier: "hot", label: "Hot", emoji: "🟠" };
  }
  if (distanceKm <= 3_000) {
    return { tier: "warm", label: "Warm", emoji: "🟡" };
  }
  if (distanceKm <= 6_000) {
    return { tier: "cool", label: "Cool", emoji: "🔵" };
  }
  return { tier: "cold", label: "Far away", emoji: "🧊" };
}

/** Potential score if the next guess is right given currently open clues & misses. */
export function currentPotentialScore(
  revealedCount: number,
  misses: number,
  totalClues = DEFAULT_DOSSIER_CLUES,
): number {
  const clampedClues = Math.max(1, Math.min(totalClues, revealedCount));
  return solvedPoints(clampedClues, misses, totalClues);
}

/** Point cost of opening clue `nextClueNumber` (1-based) given current `misses`. */
export function nextCluePointCost(
  revealedCount: number,
  misses: number,
  totalClues = DEFAULT_DOSSIER_CLUES,
): number {
  if (revealedCount >= totalClues) return 0;
  const now = currentPotentialScore(revealedCount, misses, totalClues);
  const after = currentPotentialScore(revealedCount + 1, misses, totalClues);
  return Math.max(0, now - after);
}

/** Build the ordered clue deck for any Passport Dossier game mode. */
export function buildPlayableClues(
  dossier: CountryDossier,
  mode: DossierPlayMode,
): PlayableClue[] {
  const byCategory = new Map<DossierCategory, PlayableClue>();
  for (const clue of dossier.clues) {
    byCategory.set(clue.category, {
      id: `${dossier.code}-${clue.category}`,
      category: clue.category,
      label: clue.label,
      text: clue.text,
      showSilhouette: clue.category === "outline",
    });
  }

  const pickOrder = (categories: readonly DossierCategory[]): PlayableClue[] =>
    categories
      .map((cat) => byCategory.get(cat))
      .filter((item): item is PlayableClue => item !== undefined);

  if (mode === "food") {
    const rest = pickOrder([
      "kitchen",
      "custom",
      "festival",
      "landscape",
      "economy",
      "geography",
      "outline",
    ]);
    return [
      {
        id: `${dossier.code}-food-lead`,
        category: "food-lead",
        label: "Signature plate",
        text: dossier.foodClue,
      },
      ...rest,
    ];
  }

  if (mode === "language") {
    const rest = pickOrder([
      "greeting",
      "custom",
      "festival",
      "kitchen",
      "landscape",
      "geography",
      "outline",
    ]);
    return [
      {
        id: `${dossier.code}-language-lead`,
        category: "language-lead",
        label: "Script & tongue",
        text: dossier.languageClue,
      },
      ...rest,
    ];
  }

  if (mode === "silhouette") {
    const rest = pickOrder([
      "outline",
      "geography",
      "landscape",
      "greeting",
      "kitchen",
      "economy",
      "festival",
    ]).map((clue) => ({ ...clue, showSilhouette: false }));

    return [
      {
        id: `${dossier.code}-silhouette-lead`,
        category: "silhouette-lead",
        label: "Map silhouette",
        text: "Identify this country from its primary landmass outline. Wrong guesses reveal border distance and compass direction.",
        showSilhouette: true,
      },
      ...rest,
    ];
  }

  // Standard "daily" and "unlimited": exact 8 dossier clues ending in outline + silhouette visual.
  return dossier.clues.map((clue) => ({
    id: `${dossier.code}-${clue.category}`,
    category: clue.category,
    label: clue.label,
    text: clue.text,
    showSilhouette: clue.category === "outline",
  }));
}

/** Build playable clues from a UGC friend challenge (5–8 clues). */
export function buildChallengeClues(
  challengeId: string,
  clues: readonly ChallengeClueInput[],
): PlayableClue[] {
  return clues.map((clue, index) => ({
    id: `${challengeId}-clue-${index + 1}`,
    category: "custom-clue",
    label: clue.label,
    text: clue.text,
  }));
}

/** Initialize a fresh Passport Dossier game state with Clue 1 open for free. */
export function createDossierState(params: {
  mode: DossierPlayMode | "challenge";
  targetCode: string;
  totalClues?: number;
  gameDate?: string;
  puzzleNumber?: number;
}): DossierGameState {
  const totalClues = Math.max(1, params.totalClues ?? DEFAULT_DOSSIER_CLUES);
  return {
    mode: params.mode,
    targetCode: params.targetCode.toUpperCase(),
    totalClues,
    gameDate: params.gameDate,
    puzzleNumber: params.puzzleNumber,
    revealedCount: 1,
    guesses: [],
    status: "playing",
    score: 0,
    potentialScore: cluePoints(1, totalClues),
    solvedOnClue: null,
    closestKm: null,
  };
}

/** Reveal the next progressive clue if the round is still active. */
export function revealNextClue(state: DossierGameState): DossierGameState {
  if (state.status !== "playing") return state;
  if (state.revealedCount >= state.totalClues) return state;
  const revealedCount = state.revealedCount + 1;
  const misses = state.guesses.filter((g) => !g.correct).length;
  return {
    ...state,
    revealedCount,
    potentialScore: currentPotentialScore(revealedCount, misses, state.totalClues),
  };
}

/** Submit a country guess, updating distance/compass feedback and scoring. */
export function submitDossierGuess(
  state: DossierGameState,
  rawGuessCode: string,
): DossierGameState {
  if (state.status !== "playing") return state;
  const guessCode = rawGuessCode.trim().toUpperCase();
  const guessed = countryByCode(guessCode);
  if (!guessed) return state;
  if (state.guesses.some((g) => g.code === guessCode)) return state;

  const priorMisses = state.guesses.filter((g) => !g.correct).length;
  const correct = guessCode === state.targetCode;
  const distanceKm = correct
    ? 0
    : (getModelDistanceKm(guessCode, state.targetCode) ?? 0);
  const direction = correct
    ? null
    : compassDirection(guessCode, state.targetCode);
  const heat = getHeatInfo(distanceKm);

  const entry: DossierGuess = {
    code: guessed.code,
    name: guessed.name,
    flag: guessed.flag,
    correct,
    distanceKm,
    direction,
    heat,
  };

  const guesses = [...state.guesses, entry];
  const wrongDistances = guesses.filter((g) => !g.correct).map((g) => g.distanceKm);
  const closestKm =
    wrongDistances.length > 0 ? Math.min(...wrongDistances) : null;

  if (correct) {
    const score = solvedPoints(state.revealedCount, priorMisses, state.totalClues);
    return {
      ...state,
      guesses,
      status: "won",
      score,
      potentialScore: score,
      solvedOnClue: state.revealedCount,
      closestKm: 0,
    };
  }

  const nextMisses = priorMisses + 1;
  if (nextMisses >= MAX_DOSSIER_GUESSES) {
    const finalScore = closestKm !== null ? closeMissPoints(closestKm) : 0;
    return {
      ...state,
      guesses,
      status: "lost",
      score: finalScore,
      potentialScore: 0,
      solvedOnClue: null,
      closestKm,
    };
  }

  return {
    ...state,
    guesses,
    status: "playing",
    potentialScore: currentPotentialScore(
      state.revealedCount,
      nextMisses,
      state.totalClues,
    ),
    closestKm,
  };
}

/** End a round early; closest prior miss still earns close-miss distance points. */
export function giveUpDossier(state: DossierGameState): DossierGameState {
  if (state.status !== "playing") return state;
  const score = state.closestKm !== null ? closeMissPoints(state.closestKm) : 0;
  return {
    ...state,
    status: "gave-up",
    score,
    potentialScore: 0,
  };
}

function pickDistractorCountries(
  target: Country,
  count: number,
  rng: () => number,
  predicate: (c: Country) => boolean = () => true,
): Country[] {
  const sameContinent = seededShuffle(
    COUNTRY_ROWS.filter(
      (c) => c.code !== target.code && c.continent === target.continent && predicate(c),
    ),
    rng,
  );
  const otherContinents = seededShuffle(
    COUNTRY_ROWS.filter(
      (c) => c.code !== target.code && c.continent !== target.continent && predicate(c),
    ),
    rng,
  );
  return [...sameContinent, ...otherContinents].slice(0, count);
}

/**
 * Build 3 post-game Bonus Micro-Rounds (inspired by Worldle):
 * 1. Capital Quiz (or UN Region Quiz if `capital === null`, e.g. IL / PS)
 * 2. Flag Match (4 country flags)
 * 3. Neighbor Check (1 land neighbor, or "Island / No land borders" if `neighbors.length === 0`)
 */
export function buildBonusRounds(
  targetCode: string,
  seed = targetCode,
): BonusQuestion[] {
  const target = countryByCode(targetCode.toUpperCase());
  if (!target) return [];

  const rng = createSeededRng(`bonus-rounds:v1:${target.code}:${seed}`);
  const rounds: BonusQuestion[] = [];

  // Round 1: Capital Quiz (fallback to Region Quiz when capital === null)
  if (target.capital) {
    const distractors = pickDistractorCountries(
      target,
      3,
      rng,
      (c) => Boolean(c.capital) && c.capital !== target.capital,
    );
    const options: BonusOption[] = seededShuffle(
      [
        {
          id: `cap-${target.code}`,
          label: target.capital,
          countryCode: target.code,
          isCorrect: true,
        },
        ...distractors.map((c) => ({
          id: `cap-${c.code}`,
          label: c.capital!,
          countryCode: c.code,
          isCorrect: false,
        })),
      ],
      rng,
    );
    rounds.push({
      id: "capital",
      kind: "capital",
      title: "Bonus 1 · Capital Stamp",
      prompt: `What is the capital of ${target.name}?`,
      options,
      explanation: `${target.capital} is the capital of ${target.name}.`,
    });
  } else {
    const otherRegions = seededShuffle(
      ALL_REGIONS.filter((region) => region !== target.region),
      rng,
    ).slice(0, 3);
    const options: BonusOption[] = seededShuffle(
      [
        { id: "reg-correct", label: target.region, isCorrect: true },
        ...otherRegions.map((region, idx) => ({
          id: `reg-dist-${idx}`,
          label: region,
          isCorrect: false,
        })),
      ],
      rng,
    );
    rounds.push({
      id: "region",
      kind: "region",
      title: "Bonus 1 · Region Stamp",
      prompt: `Which UN geographic sub-region includes ${target.name}?`,
      options,
      explanation: `${target.name} sits in ${target.region} (${target.continent}).`,
    });
  }

  // Round 2: Flag Match
  const flagDistractors = pickDistractorCountries(target, 3, rng);
  const flagOptions: BonusOption[] = seededShuffle(
    [
      {
        id: `flag-${target.code}`,
        label: target.name,
        flag: target.flag,
        countryCode: target.code,
        isCorrect: true,
      },
      ...flagDistractors.map((c) => ({
        id: `flag-${c.code}`,
        label: c.name,
        flag: c.flag,
        countryCode: c.code,
        isCorrect: false,
      })),
    ],
    rng,
  );
  rounds.push({
    id: "flag",
    kind: "flag",
    title: "Bonus 2 · Flag Match",
    prompt: `Which flag belongs to ${target.name}?`,
    options: flagOptions,
    explanation: `${target.flag} is the flag of ${target.name}.`,
  });

  // Round 3: Land Neighbor Check (or Island / No land borders)
  const neighbors = COUNTRY_GEO[target.code]?.neighbors ?? [];
  const neighborSet = new Set(neighbors);
  if (neighbors.length > 0) {
    const validNeighbors = neighbors
      .map((code) => countryByCode(code))
      .filter((c): c is Country => c !== undefined);
    const pickedNeighbor =
      validNeighbors[Math.floor(rng() * validNeighbors.length)] ?? validNeighbors[0];

    const nonNeighborDistractors = pickDistractorCountries(
      target,
      3,
      rng,
      (c) => !neighborSet.has(c.code),
    );
    const neighborOptions: BonusOption[] = seededShuffle(
      [
        {
          id: `nbr-${pickedNeighbor.code}`,
          label: pickedNeighbor.name,
          flag: pickedNeighbor.flag,
          countryCode: pickedNeighbor.code,
          isCorrect: true,
        },
        ...nonNeighborDistractors.map((c) => ({
          id: `nbr-${c.code}`,
          label: c.name,
          flag: c.flag,
          countryCode: c.code,
          isCorrect: false,
        })),
      ],
      rng,
    );
    rounds.push({
      id: "neighbor",
      kind: "neighbor",
      title: "Bonus 3 · Border Check",
      prompt: `Which country shares a 0 km land border with ${target.name}?`,
      options: neighborOptions,
      explanation: `${target.name} shares a land border with ${pickedNeighbor.name}${
        neighbors.length > 1 ? ` (among ${neighbors.length} land neighbors)` : ""
      }.`,
    });
  } else {
    // Pick 3 closest maritime neighbors as tempting distractors!
    const closestMaritime = COUNTRY_ROWS.filter((c) => c.code !== target.code)
      .map((c) => ({ country: c, km: getModelDistanceKm(target.code, c.code) ?? 99_999 }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 6);
    const chosenDistractors = seededShuffle(closestMaritime, rng)
      .slice(0, 3)
      .map((entry) => entry.country);

    const islandOptions: BonusOption[] = seededShuffle(
      [
        {
          id: "nbr-island",
          label: "Island / No land borders",
          flag: "🏝️",
          isCorrect: true,
        },
        ...chosenDistractors.map((c) => ({
          id: `nbr-${c.code}`,
          label: c.name,
          flag: c.flag,
          countryCode: c.code,
          isCorrect: false,
        })),
      ],
      rng,
    );
    rounds.push({
      id: "neighbor",
      kind: "neighbor",
      title: "Bonus 3 · Border Check",
      prompt: `Which country shares a land border with ${target.name}?`,
      options: islandOptions,
      explanation: `${target.name} has no land borders — it is surrounded by water.`,
    });
  }

  return rounds;
}

const MODE_SHARE_META: Record<
  DossierPlayMode | "challenge",
  { icon: string; title: string; path: string }
> = {
  daily: { icon: "🛂", title: "Passport Dossier", path: "/play" },
  unlimited: { icon: "🌍", title: "Passport Dossier Unlimited", path: "/play/unlimited" },
  food: { icon: "🍽️", title: "Food Dossier", path: "/play/food" },
  language: { icon: "🗣️", title: "Language Dossier", path: "/play/language" },
  silhouette: { icon: "🗺️", title: "Silhouette Dossier", path: "/play/silhouette" },
  challenge: { icon: "✉️", title: "Friend Passport Challenge", path: "/play/create" },
};

/**
 * Build a spoiler-free emoji share card.
 * Never includes the target country name, target capital, ISO code, or guessed country names.
 */
export function buildDossierShareText(params: {
  state: DossierGameState;
  bonusStamps?: number;
  topPercent?: number | null;
  totalPlays?: number;
  challengeUrl?: string;
  creatorName?: string;
}): string {
  const { state, bonusStamps, topPercent, totalPlays, challengeUrl, creatorName } = params;
  const meta = MODE_SHARE_META[state.mode];
  const headerTag =
    state.puzzleNumber !== undefined
      ? `${meta.icon} ${meta.title} #${state.puzzleNumber}`
      : state.mode === "challenge" && creatorName
        ? `${meta.icon} ${creatorName}'s Passport Challenge`
        : `${meta.icon} ${meta.title}`;

  const clueTrack = Array.from({ length: state.totalClues }, (_, idx) =>
    idx < state.revealedCount ? "✉️" : "⬜",
  ).join("");

  const guessTrack =
    state.guesses.length > 0
      ? state.guesses
          .map((g) => (g.correct ? "✅" : g.heat.emoji))
          .join("")
      : "🏳️";

  const outcomeLine =
    state.status === "won"
      ? `Solved on clue ${state.solvedOnClue}/${state.totalClues} · ${state.score.toLocaleString("en-US")} / 10,000 pts`
      : state.status === "gave-up"
        ? `Passport stamped early · ${state.score.toLocaleString("en-US")} / 10,000 pts`
        : `0/${MAX_DOSSIER_GUESSES} tries · Closest ${
            state.closestKm !== null ? `${state.closestKm.toLocaleString("en-US")} km` : "—"
          } · ${state.score.toLocaleString("en-US")} pts`;

  const lines = [headerTag, outcomeLine, `Clues: ${clueTrack}`, `Guesses: ${guessTrack}`];

  if (bonusStamps !== undefined && bonusStamps >= 0) {
    const stars = "⭐".repeat(bonusStamps) + "☆".repeat(Math.max(0, 3 - bonusStamps));
    lines.push(`Bonus Stamps: ${stars} (${bonusStamps}/3)`);
  }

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

  lines.push(challengeUrl ?? `${SITE.origin}${meta.path}`);
  return lines.join("\n");
}
