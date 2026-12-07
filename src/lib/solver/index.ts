import { COUNTRY_ROWS } from "@/data/countries";
import { SOLVER_CODES, SOLVER_DATA_META, SOLVER_DISTANCE_ROWS } from "@/data/solver-distances";
import { bearingDegrees, compassDirection, isDirectionCompatible, type CompassDirection, type Country } from "@/lib/countries";

export type DistanceUnit = "km" | "mi";

export const DEFAULT_TOLERANCE_KM = 100;
export const MAX_TOLERANCE_KM = 2_000;
export const MAX_DISTANCE_KM = 20_040;
export const KM_PER_MILE = 1.609344;
export const MAX_DISTANCE_MI = Math.ceil(MAX_DISTANCE_KM / KM_PER_MILE);
export const MAX_TOLERANCE_MI = Math.floor(MAX_TOLERANCE_KM / KM_PER_MILE);
export const MAX_SOLVER_GUESSES = 3;
export const MAX_UNIVERSAL_SOLVER_GUESSES = 5;
export const DEFAULT_DIRECTION_HALF_ANGLE_DEG = 50;
export const MAX_DIRECTION_HALF_ANGLE_DEG = 180;

export const COMPASS_DIRECTIONS: readonly CompassDirection[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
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

export function milesToKm(miles: number): number {
  return miles * KM_PER_MILE;
}

export function kmToMiles(km: number): number {
  return km / KM_PER_MILE;
}

export const SOLVER_COUNTRIES: readonly Country[] = [...COUNTRY_ROWS].sort((a, b) => a.name.localeCompare(b.name));
export const SOLVER_CONTINENTS: readonly string[] = [...new Set(COUNTRY_ROWS.map((country) => country.continent))].sort();

export const SOLVER_MODEL = {
  ...SOLVER_DATA_META,
  name: "Natural Earth border-distance model",
  precisionNote: "Approximate spherical distances between sampled country boundaries. Map generalization, boundary definitions and overseas footprints can differ substantially from Originle. A wider tolerance can help, but does not guarantee that the correct country is included.",
  footprintNote: "Uses each primary Natural Earth country feature, including all of its polygon parts. Separately listed dependencies, leases and disputed islands are not merged into other countries.",
} as const;

export interface GuessFeedback {
  countryCode: string;
  /** Distance shown by the game (km by default, or miles when `SolverInput.unit === "mi"`). */
  distanceKm: number;
  /** Optional 8-point compass direction from this guessed country toward the target country. */
  direction?: CompassDirection;
}

export interface SolverInput {
  guesses: readonly GuessFeedback[];
  continent?: string;
  toleranceKm?: number;
  /** Half-angle compass tolerance in degrees around each guess's direction (default 50°). */
  directionHalfAngleDeg?: number;
  /** Input unit for `guess.distanceKm` ("km" by default; "mi" converts entered miles to km). */
  unit?: DistanceUnit;
  /** Optional guess-count limit (defaults to MAX_SOLVER_GUESSES = 3; up to MAX_UNIVERSAL_SOLVER_GUESSES = 5). */
  maxGuesses?: number;
}

export interface SolverComparison {
  guessedCode: string;
  shownKm: number;
  modelKm: number;
  errorKm: number;
  /** Centroid-to-centroid 8-point compass direction (populated when `guess.direction` is supplied). */
  modelDirection?: CompassDirection;
}

export interface SolverCandidate {
  country: Country;
  maxErrorKm: number;
  meanErrorKm: number;
  comparisons: SolverComparison[];
}

export interface SolverResult {
  status: "empty" | "matches" | "no-matches" | "invalid";
  candidates: SolverCandidate[];
  toleranceKm: number;
  message?: string;
}

const indexByCode = new Map<string, number>(SOLVER_CODES.map((code, index) => [code, index]));

/** A static, independent boundary estimate. Unknown codes have no estimate. */
export function getModelDistanceKm(fromCode: string, toCode: string): number | null {
  const from = indexByCode.get(fromCode.trim().toUpperCase());
  const to = indexByCode.get(toCode.trim().toUpperCase());
  if (from === undefined || to === undefined) return null;
  if (from === to) return 0;
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  return SOLVER_DISTANCE_ROWS[low][high - low - 1];
}

/**
 * Filter all 197 countries against every wrong-guess distance (and optional compass direction) independently.
 * This module never reads today's puzzle, guest, answer, database or clock.
 */
export function solveCountries(input: SolverInput): SolverResult {
  const tolerance = input.toleranceKm ?? DEFAULT_TOLERANCE_KM;
  const unit: DistanceUnit = input.unit ?? "km";
  const directionHalfAngleDeg = input.directionHalfAngleDeg ?? DEFAULT_DIRECTION_HALF_ANGLE_DEG;
  const maxGuesses = input.maxGuesses ?? MAX_SOLVER_GUESSES;

  const invalid = (message: string): SolverResult => ({
    status: "invalid",
    candidates: [],
    toleranceKm: Number.isFinite(tolerance) ? tolerance : DEFAULT_TOLERANCE_KM,
    message,
  });

  if (unit !== "km" && unit !== "mi") {
    return invalid('Choose "km" or "mi" as the distance unit.');
  }
  if (!Number.isInteger(maxGuesses) || maxGuesses < 1 || maxGuesses > MAX_UNIVERSAL_SOLVER_GUESSES) {
    return invalid(`Choose a guess limit from 1 to ${MAX_UNIVERSAL_SOLVER_GUESSES}.`);
  }
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > MAX_TOLERANCE_KM) {
    return invalid(`Choose a tolerance from 0 to ${MAX_TOLERANCE_KM.toLocaleString("en-US")} km.`);
  }
  if (!Number.isFinite(directionHalfAngleDeg) || directionHalfAngleDeg < 0 || directionHalfAngleDeg > MAX_DIRECTION_HALF_ANGLE_DEG) {
    return invalid(`Choose a direction tolerance from 0° to ${MAX_DIRECTION_HALF_ANGLE_DEG}°.`);
  }
  if (!Array.isArray(input.guesses) || input.guesses.length > maxGuesses) {
    return invalid(`Enter up to ${maxGuesses} wrong guesses.`);
  }
  if (input.continent && !SOLVER_CONTINENTS.includes(input.continent)) {
    return invalid("Choose a continent from the list, or leave it as Any continent.");
  }
  if (!input.guesses.length) {
    return { status: "empty", candidates: [], toleranceKm: tolerance, message: "Add a country you guessed and the distance shown by the game." };
  }

  const maxDistanceInput = unit === "mi" ? MAX_DISTANCE_MI : MAX_DISTANCE_KM;
  const normalizedGuesses: Array<{ countryCode: string; shownKm: number; direction?: CompassDirection }> = [];
  const excluded = new Set<string>();
  let hasDirectionConstraint = false;

  for (const guess of input.guesses) {
    const countryCode = typeof guess.countryCode === "string" ? guess.countryCode.trim().toUpperCase() : "";
    if (!indexByCode.has(countryCode)) return invalid("Choose a guessed country from the list.");
    if (!Number.isFinite(guess.distanceKm) || guess.distanceKm < 0 || guess.distanceKm > maxDistanceInput) {
      return invalid(`Enter a distance from 0 to ${maxDistanceInput.toLocaleString("en-US")} ${unit} for each guess.`);
    }
    if (guess.direction !== undefined) {
      if (!COMPASS_DIRECTIONS.includes(guess.direction)) {
        return invalid("Choose a valid compass direction (N, NE, E, SE, S, SW, W, NW).");
      }
      hasDirectionConstraint = true;
    }
    if (excluded.has(countryCode)) return invalid("Use each guessed country once.");
    excluded.add(countryCode);
    const shownKm = unit === "mi" ? milesToKm(guess.distanceKm) : guess.distanceKm;
    normalizedGuesses.push({ countryCode, shownKm, direction: guess.direction });
  }

  const candidates: SolverCandidate[] = [];
  for (const country of SOLVER_COUNTRIES) {
    if (excluded.has(country.code) || (input.continent && country.continent !== input.continent)) continue;

    let directionOk = true;
    const comparisons: SolverComparison[] = [];

    for (const guess of normalizedGuesses) {
      const modelKm = getModelDistanceKm(guess.countryCode, country.code)!;
      if (guess.direction !== undefined) {
        const deg = bearingDegrees(guess.countryCode, country.code);
        if (deg === null || !isDirectionCompatible(deg, guess.direction, directionHalfAngleDeg)) {
          directionOk = false;
          break;
        }
        const modelDirection = compassDirection(guess.countryCode, country.code) ?? undefined;
        comparisons.push({
          guessedCode: guess.countryCode,
          shownKm: guess.shownKm,
          modelKm,
          errorKm: Math.abs(modelKm - guess.shownKm),
          ...(modelDirection ? { modelDirection } : {}),
        });
      } else {
        comparisons.push({
          guessedCode: guess.countryCode,
          shownKm: guess.shownKm,
          modelKm,
          errorKm: Math.abs(modelKm - guess.shownKm),
        });
      }
    }

    if (!directionOk) continue;

    const maxErrorKm = Math.max(...comparisons.map((comparison) => comparison.errorKm));
    if (maxErrorKm > tolerance) continue;
    candidates.push({
      country,
      maxErrorKm,
      meanErrorKm: comparisons.reduce((total, comparison) => total + comparison.errorKm, 0) / comparisons.length,
      comparisons,
    });
  }

  candidates.sort((a, b) => a.maxErrorKm - b.maxErrorKm || a.meanErrorKm - b.meanErrorKm || a.country.name.localeCompare(b.country.name));
  return {
    status: candidates.length ? "matches" : "no-matches",
    candidates,
    toleranceKm: tolerance,
    ...(candidates.length
      ? {}
      : {
          message: hasDirectionConstraint
            ? "No countries match every distance and compass direction at this tolerance. Check the guesses, widen the tolerance, or clear a direction filter."
            : "No countries match every feedback row at this tolerance. Check the countries and distances, or widen the tolerance.",
        }),
  };
}
