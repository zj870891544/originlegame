"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { compassDirection, countryName, type CompassDirection } from "@/lib/countries";
import {
  COMPASS_ARROWS,
  COMPASS_DIRECTIONS,
  DEFAULT_DIRECTION_HALF_ANGLE_DEG,
  DEFAULT_TOLERANCE_KM,
  MAX_DISTANCE_KM,
  MAX_DISTANCE_MI,
  MAX_TOLERANCE_KM,
  MAX_TOLERANCE_MI,
  MAX_UNIVERSAL_SOLVER_GUESSES,
  SOLVER_CONTINENTS,
  SOLVER_COUNTRIES,
  kmToMiles,
  milesToKm,
  solveCountries,
  type DistanceUnit,
  type SolverResult,
} from "@/lib/solver";

export type DistanceSolverPreset = "globle" | "worldle" | "originle";

interface GuessRow {
  countryCode: string;
  distance: string;
  direction: CompassDirection | "";
}

interface QuickExample {
  label: string;
  unit?: DistanceUnit;
  tolerance?: number;
  continent?: string;
  rows: GuessRow[];
}

interface PresetConfig {
  legend: string;
  subtitle: string;
  defaultToleranceKm: number;
  showUnitToggle: boolean;
  showDirectionByDefault: boolean;
  accuracyHint: string;
  examples: QuickExample[];
}

const PRESET_CONFIG: Record<DistanceSolverPreset, PresetConfig> = {
  globle: {
    legend: "Your Globle guesses & border distances",
    subtitle: "Enter up to 5 countries you guessed in Globle with the closest-border distance shown. Two distant guesses usually pinpoint a small region.",
    defaultToleranceKm: 150,
    showUnitToggle: true,
    showDirectionByDefault: false,
    accuracyHint: "Uses Natural Earth 1:10m border-to-border spherical distances. Overseas footprints (e.g. France, USA, UK) can differ from Globle's borders — widen tolerance if your target is missing.",
    examples: [
      {
        label: "France (0 km) + Poland (0 km)",
        tolerance: 50,
        continent: "Europe",
        rows: [
          { countryCode: "FR", distance: "0", direction: "" },
          { countryCode: "PL", distance: "0", direction: "" },
        ],
      },
      {
        label: "Kenya (0 km) + Egypt (800 km)",
        tolerance: 150,
        continent: "Africa",
        rows: [
          { countryCode: "KE", distance: "0", direction: "" },
          { countryCode: "EG", distance: "800", direction: "" },
        ],
      },
      {
        label: "Brazil (0 km) + Argentina (0 km)",
        tolerance: 50,
        continent: "South America",
        rows: [
          { countryCode: "BR", distance: "0", direction: "" },
          { countryCode: "AR", distance: "0", direction: "" },
        ],
      },
    ],
  },
  worldle: {
    legend: "Your Worldle guesses, distances & compass arrows",
    subtitle: "Enter up to 5 Worldle guesses with the distance (km or miles) and compass arrow shown by the game.",
    defaultToleranceKm: 300,
    showUnitToggle: true,
    showDirectionByDefault: true,
    accuracyHint: "Worldle measures center-to-center distance while this model measures border-to-border distance. Keep tolerance around 250–600 km (or 150–400 mi) when guessing large countries, and let the compass arrow narrow the sector.",
    examples: [
      {
        label: "France (0 km, ↗ NE)",
        unit: "km",
        tolerance: 100,
        rows: [{ countryCode: "FR", distance: "0", direction: "NE" }],
      },
      {
        label: "France (20 mi, ↑ N)",
        unit: "mi",
        tolerance: 60,
        rows: [{ countryCode: "FR", distance: "20", direction: "N" }],
      },
      {
        label: "Japan (55 km, ← W) + China (0 km, → E)",
        unit: "km",
        tolerance: 150,
        rows: [
          { countryCode: "JP", distance: "55", direction: "W" },
          { countryCode: "CN", distance: "0", direction: "E" },
        ],
      },
    ],
  },
  originle: {
    legend: "Your wrong guesses & distances",
    subtitle: "Combine up to 5 wrong guesses, an optional compass direction, and a continent clue to narrow all 197 countries.",
    defaultToleranceKm: DEFAULT_TOLERANCE_KM,
    showUnitToggle: true,
    showDirectionByDefault: false,
    accuracyHint: "Independent Natural Earth boundary distances. Overseas territories and boundary definitions can differ from the game; widen tolerance if needed.",
    examples: [
      {
        label: "France (0 km) + Germany (0 km)",
        tolerance: 50,
        continent: "Europe",
        rows: [
          { countryCode: "FR", distance: "0", direction: "" },
          { countryCode: "DE", distance: "0", direction: "" },
        ],
      },
      {
        label: "France (520 km, ↗ NE)",
        tolerance: 120,
        continent: "Europe",
        rows: [{ countryCode: "FR", distance: "520", direction: "NE" }],
      },
    ],
  },
};

const fieldClass = "min-h-11 w-full min-w-0 rounded border-[1.5px] border-rule bg-card px-3 py-2 text-base";
const blankRow = (): GuessRow => ({ countryCode: "", distance: "", direction: "" });

function formatDistanceValue(km: number, unit: DistanceUnit): string {
  const value = unit === "mi" ? Math.round(kmToMiles(km)) : Math.round(km);
  return `${value.toLocaleString("en-US")} ${unit}`;
}

export function UniversalDistanceSolver({ preset }: { preset: DistanceSolverPreset }) {
  const id = useId();
  const config = PRESET_CONFIG[preset];

  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [rows, setRows] = useState<GuessRow[]>([blankRow()]);
  const [showDirections, setShowDirections] = useState<boolean>(config.showDirectionByDefault);
  const [continent, setContinent] = useState("");
  const [toleranceInput, setToleranceInput] = useState<number>(config.defaultToleranceKm);
  const [directionHalfAngleDeg, setDirectionHalfAngleDeg] = useState<number>(DEFAULT_DIRECTION_HALF_ANGLE_DEG);
  const [result, setResult] = useState<SolverResult | null>(null);
  const [showAll, setShowAll] = useState(false);

  const maxToleranceForUnit = unit === "mi" ? MAX_TOLERANCE_MI : MAX_TOLERANCE_KM;
  const maxDistanceForUnit = unit === "mi" ? MAX_DISTANCE_MI : MAX_DISTANCE_KM;

  const clearResult = () => {
    setResult(null);
    setShowAll(false);
  };

  const runSolver = (
    nextRows: GuessRow[],
    nextUnit: DistanceUnit,
    nextToleranceInput: number,
    nextContinent: string,
    nextHalfAngle: number,
  ) => {
    const toleranceKm = nextUnit === "mi" ? Math.min(MAX_TOLERANCE_KM, Math.round(milesToKm(nextToleranceInput))) : nextToleranceInput;
    const solved = solveCountries({
      guesses: nextRows.map((row) => ({
        countryCode: row.countryCode,
        distanceKm: row.distance.trim() ? Number(row.distance) : NaN,
        ...(row.direction ? { direction: row.direction } : {}),
      })),
      continent: nextContinent || undefined,
      toleranceKm,
      directionHalfAngleDeg: nextHalfAngle,
      unit: nextUnit,
      maxGuesses: MAX_UNIVERSAL_SOLVER_GUESSES,
    });
    setResult(solved);
    setShowAll(false);
    trackEvent("solver_run", Math.min(9, Math.max(1, nextRows.length)));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    runSolver(rows, unit, toleranceInput, continent, directionHalfAngleDeg);
  };

  const handleUnitChange = (nextUnit: DistanceUnit) => {
    if (nextUnit === unit) return;
    const convertedTolerance =
      nextUnit === "mi"
        ? Math.min(MAX_TOLERANCE_MI, Math.max(0, Math.round(kmToMiles(toleranceInput))))
        : Math.min(MAX_TOLERANCE_KM, Math.max(0, Math.round(milesToKm(toleranceInput))));
    setUnit(nextUnit);
    setToleranceInput(convertedTolerance);
    clearResult();
  };

  const changeRow = (index: number, patch: Partial<GuessRow>) => {
    setRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
    clearResult();
  };

  const applyExample = (example: QuickExample) => {
    const nextUnit = example.unit ?? "km";
    const nextTolerance = example.tolerance ?? (nextUnit === "mi" ? Math.round(kmToMiles(config.defaultToleranceKm)) : config.defaultToleranceKm);
    const nextContinent = example.continent ?? "";
    const usesDir = example.rows.some((r) => Boolean(r.direction));
    setUnit(nextUnit);
    setRows(example.rows.map((r) => ({ ...r })));
    setToleranceInput(nextTolerance);
    setContinent(nextContinent);
    if (usesDir) setShowDirections(true);
    runSolver(example.rows, nextUnit, nextTolerance, nextContinent, directionHalfAngleDeg);
  };

  const resetAll = () => {
    setUnit("km");
    setRows([blankRow()]);
    setContinent("");
    setToleranceInput(config.defaultToleranceKm);
    setDirectionHalfAngleDeg(DEFAULT_DIRECTION_HALF_ANGLE_DEG);
    setShowDirections(config.showDirectionByDefault);
    clearResult();
  };

  const hasAnyDirection = rows.some((row) => Boolean(row.direction));
  const visibleCandidates = result?.candidates.slice(0, showAll ? undefined : 18) ?? [];

  return (
    <div className="sheet p-5 sm:p-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.08em] muted">Try an instant example</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {config.examples.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => applyExample(example)}
                className="min-h-9 rounded-full border border-rule bg-paper px-3 py-1.5 text-left text-xs font-semibold text-ink transition-colors hover:border-teal hover:bg-teal-wash/50 sm:text-sm"
              >
                {example.label}
              </button>
            ))}
          </div>
        </div>
        {config.showUnitToggle && (
          <div className="shrink-0">
            <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] muted">Distance unit</span>
            <div className="segments" role="group" aria-label="Distance unit">
              <button
                type="button"
                className="segment text-sm"
                aria-pressed={unit === "km"}
                onClick={() => handleUnitChange("km")}
              >
                km
              </button>
              <button
                type="button"
                className="segment text-sm"
                aria-pressed={unit === "mi"}
                onClick={() => handleUnitChange("mi")}
              >
                miles
              </button>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <fieldset className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <legend className="subheading">{config.legend}</legend>
            {!config.showDirectionByDefault && (
              <button
                type="button"
                className="text-sm font-semibold text-teal underline underline-offset-2 hover:text-ink"
                onClick={() => setShowDirections((prev) => !prev)}
              >
                {showDirections ? "Hide compass arrows" : "+ Add compass arrow filter"}
              </button>
            )}
          </div>
          <p className="mt-2 text-sm muted sm:text-base">{config.subtitle}</p>

          <div className="mt-5 space-y-4">
            {rows.map((row, index) => (
              <div
                key={index}
                className="rounded border border-rule bg-paper/70 p-3.5 sm:p-4"
              >
                <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_9.5rem_auto]">
                  <div className="min-w-0">
                    <label htmlFor={`${id}-country-${index}`} className="mb-1.5 block text-sm font-semibold">
                      Guessed country #{index + 1}
                    </label>
                    <select
                      id={`${id}-country-${index}`}
                      required
                      value={row.countryCode}
                      onChange={(event) => changeRow(index, { countryCode: event.target.value })}
                      className={fieldClass}
                    >
                      <option value="">Choose a country</option>
                      {SOLVER_COUNTRIES.map((country) => (
                        <option key={country.code} value={country.code}>
                          {country.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label htmlFor={`${id}-distance-${index}`} className="mb-1.5 block text-sm font-semibold">
                      Distance ({unit})
                    </label>
                    <input
                      id={`${id}-distance-${index}`}
                      required
                      type="number"
                      min="0"
                      max={maxDistanceForUnit}
                      step="1"
                      inputMode="numeric"
                      placeholder={unit === "mi" ? "e.g. 400" : "e.g. 640"}
                      value={row.distance}
                      onChange={(event) => changeRow(index, { distance: event.target.value })}
                      className={fieldClass}
                    />
                  </div>

                  {rows.length > 1 ? (
                    <button
                      type="button"
                      className="btn btn-ghost min-h-11 px-3 text-sm"
                      aria-label={`Remove guess ${index + 1}`}
                      onClick={() => {
                        setRows(rows.filter((_, idx) => idx !== index));
                        clearResult();
                      }}
                    >
                      Remove
                    </button>
                  ) : (
                    <span className="hidden sm:block" />
                  )}
                </div>

                {showDirections && (
                  <div className="mt-3 border-t border-rule/70 pt-3">
                    <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.06em] muted">
                      Compass direction from guess #{index + 1} (optional)
                    </span>
                    <div className="segments" role="group" aria-label={`Compass direction for guess ${index + 1}`}>
                      <button
                        type="button"
                        className="segment px-2.5 text-xs sm:text-sm"
                        aria-pressed={row.direction === ""}
                        onClick={() => changeRow(index, { direction: "" })}
                      >
                        Any
                      </button>
                      {COMPASS_DIRECTIONS.map((dir) => (
                        <button
                          key={dir}
                          type="button"
                          className="segment px-2.5 text-xs sm:text-sm"
                          aria-pressed={row.direction === dir}
                          onClick={() => changeRow(index, { direction: dir })}
                        >
                          <span aria-hidden="true">{COMPASS_ARROWS[dir]}</span> {dir}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {rows.length < MAX_UNIVERSAL_SOLVER_GUESSES && (
            <button
              type="button"
              className="btn btn-ghost mt-4 text-sm"
              onClick={() => {
                setRows([...rows, blankRow()]);
                clearResult();
              }}
            >
              + Add another guess ({rows.length}/{MAX_UNIVERSAL_SOLVER_GUESSES})
            </button>
          )}
        </fieldset>

        <div className="mt-7 grid gap-5 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor={`${id}-continent`} className="mb-1.5 block text-sm font-semibold">
              Continent filter (optional)
            </label>
            <select
              id={`${id}-continent`}
              value={continent}
              className={fieldClass}
              onChange={(event) => {
                setContinent(event.target.value);
                clearResult();
              }}
            >
              <option value="">Any continent</option>
              {SOLVER_CONTINENTS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label htmlFor={`${id}-tolerance`} className="text-sm font-semibold">
                Distance tolerance (±{toleranceInput.toLocaleString("en-US")} {unit})
              </label>
              <span className="text-xs muted">0 – {maxToleranceForUnit.toLocaleString("en-US")} {unit}</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                id={`${id}-tolerance-range`}
                type="range"
                min={0}
                max={maxToleranceForUnit}
                step={unit === "mi" ? 10 : 25}
                value={Math.min(maxToleranceForUnit, Math.max(0, toleranceInput))}
                onChange={(event) => {
                  setToleranceInput(Number(event.target.value));
                  clearResult();
                }}
                aria-label={`Tolerance slider in ${unit}`}
                className="h-2 w-full min-w-0 accent-teal"
              />
              <input
                id={`${id}-tolerance`}
                required
                type="number"
                min={0}
                max={maxToleranceForUnit}
                step="1"
                inputMode="numeric"
                value={toleranceInput}
                onChange={(event) => {
                  const val = event.target.value === "" ? 0 : Number(event.target.value);
                  setToleranceInput(Number.isFinite(val) ? val : 0);
                  clearResult();
                }}
                className="min-h-11 w-24 shrink-0 rounded border-[1.5px] border-rule bg-card px-2.5 py-2 text-right text-base"
              />
            </div>
          </div>
        </div>

        {hasAnyDirection && (
          <div className="mt-5 rounded border border-rule bg-paper/60 p-3.5">
            <span className="mb-2 block text-sm font-semibold">Compass cone strictness</span>
            <div className="segments" role="group" aria-label="Compass cone strictness">
              {[
                { deg: 35, label: "Strict (±35°)" },
                { deg: 50, label: "Standard (±50°)" },
                { deg: 70, label: "Wide (±70°)" },
              ].map((opt) => (
                <button
                  key={opt.deg}
                  type="button"
                  className="segment text-sm"
                  aria-pressed={directionHalfAngleDeg === opt.deg}
                  onClick={() => {
                    setDirectionHalfAngleDeg(opt.deg);
                    clearResult();
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="mt-4 text-sm muted">{config.accuracyHint}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="submit" className="btn btn-primary">
            Find matching countries
          </button>
          <button type="button" className="btn btn-ghost" onClick={resetAll}>
            Clear all
          </button>
        </div>
      </form>

      <div className="mt-7" role="status" aria-live="polite" aria-atomic="true">
        {result?.status === "matches" && (
          <p className="font-display text-xl font-semibold">
            {result.candidates.length} matching {result.candidates.length === 1 ? "country" : "countries"} within ±
            {formatDistanceValue(result.toleranceKm, unit)}
            {hasAnyDirection ? ` and ±${directionHalfAngleDeg}° compass bearing` : ""}.
          </p>
        )}
        {result && result.status !== "matches" && (
          <p className="rounded border border-rule bg-paper p-4 text-sm sm:text-base">
            {result.message}
          </p>
        )}
      </div>

      {result?.status === "matches" && (
        <section aria-label="Matching countries" className="mt-4">
          <p className="text-sm muted">
            Ranked by closest distance fit across your guesses. Click any country to open its geography cheat-sheet.
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {visibleCandidates.map((candidate) => (
              <li key={candidate.country.code} className="min-w-0 rounded border border-rule bg-paper p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold">
                    <Link href={`/countries/${candidate.country.slug}`} className="inline-link">
                      {candidate.country.flag} {candidate.country.name}
                    </Link>
                  </h3>
                  <span className="rounded-full bg-teal-wash px-2.5 py-0.5 text-xs font-semibold text-teal">
                    Δ {formatDistanceValue(candidate.maxErrorKm, unit)}
                  </span>
                </div>
                <p className="mt-1 text-sm muted">
                  {candidate.country.region} · {candidate.country.continent}
                </p>
                <dl className="mt-3 space-y-1.5 text-sm">
                  {candidate.comparisons.map((comparison) => {
                    const dir = comparison.modelDirection ?? compassDirection(comparison.guessedCode, candidate.country.code);
                    return (
                      <div key={comparison.guessedCode} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 border-t border-rule/60 pt-1.5">
                        <dt className="font-semibold">
                          From {countryName(comparison.guessedCode)}
                          {dir ? (
                            <span className="ml-1.5 inline-block rounded bg-card px-1.5 py-0.5 text-xs font-semibold text-teal">
                              {COMPASS_ARROWS[dir]} {dir}
                            </span>
                          ) : null}
                        </dt>
                        <dd className="tabular-nums muted">
                          Model {formatDistanceValue(comparison.modelKm, unit)}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </li>
            ))}
          </ul>
          {!showAll && result.candidates.length > visibleCandidates.length && (
            <button type="button" className="btn btn-ghost mt-5" onClick={() => setShowAll(true)}>
              Show all {result.candidates.length} matches
            </button>
          )}
        </section>
      )}
    </div>
  );
}
