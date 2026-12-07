"use client";

import { useId, useMemo, useState } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { COUNTRY_GEO } from "@/data/country-geo";
import { SOLVER_COUNTRIES } from "@/lib/solver";
import {
  ALL_CONTINENTS,
  ALL_LANGUAGES,
  ALL_REGIONS,
  AREA_TIERS,
  filterCountriesByTraits,
  type AreaTier,
  type TraitFilterInput,
  type TraitSortBy,
} from "@/lib/solver/trait-filter";

interface TraitPreset {
  label: string;
  filters: TraitFilterInput;
}

const PRESETS: readonly TraitPreset[] = [
  { label: "Landlocked in Europe", filters: { continent: "Europe", landlocked: true } },
  { label: "Speaks French + Borders Brazil", filters: { language: "French", bordersCountry: "BR" } },
  { label: "1-Border Countries", filters: { minNeighbors: 1, maxNeighbors: 1 } },
  { label: "Island Nations in Oceania", filters: { continent: "Oceania", island: true } },
  { label: "Starts with S + Landlocked", filters: { startsWith: "S", landlocked: true } },
  { label: "Speaks Spanish + Landlocked", filters: { language: "Spanish", landlocked: true } },
];

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const BORDERED_COUNTRIES = SOLVER_COUNTRIES.filter((c) => (COUNTRY_GEO[c.code]?.neighbors.length ?? 0) > 0);
const fieldClass = "min-h-11 w-full min-w-0 rounded border-[1.5px] border-rule bg-card px-3 py-2 text-base";

export function GeoGridTraitSolver() {
  const id = useId();
  const [continent, setContinent] = useState("");
  const [region, setRegion] = useState("");
  const [landlocked, setLandlocked] = useState<boolean | null>(null);
  const [island, setIsland] = useState<boolean | null>(null);
  const [language, setLanguage] = useState("");
  const [startsWith, setStartsWith] = useState("");
  const [endsWith, setEndsWith] = useState("");
  const [bordersCountry, setBordersCountry] = useState("");
  const [minNeighbors, setMinNeighbors] = useState("");
  const [maxNeighbors, setMaxNeighbors] = useState("");
  const [areaTier, setAreaTier] = useState<AreaTier | "">("");
  const [sortBy, setSortBy] = useState<TraitSortBy>("name");
  const [showAll, setShowAll] = useState(false);

  const result = useMemo(
    () =>
      filterCountriesByTraits({
        continent: continent || undefined,
        region: region || undefined,
        landlocked,
        island,
        language: language || undefined,
        startsWith: startsWith || undefined,
        endsWith: endsWith || undefined,
        bordersCountry: bordersCountry || undefined,
        minNeighbors: minNeighbors.trim() !== "" ? Number(minNeighbors) : undefined,
        maxNeighbors: maxNeighbors.trim() !== "" ? Number(maxNeighbors) : undefined,
        areaTier,
        sortBy,
      }),
    [continent, region, landlocked, island, language, startsWith, endsWith, bordersCountry, minNeighbors, maxNeighbors, areaTier, sortBy],
  );

  const resetAll = () => {
    setContinent("");
    setRegion("");
    setLandlocked(null);
    setIsland(null);
    setLanguage("");
    setStartsWith("");
    setEndsWith("");
    setBordersCountry("");
    setMinNeighbors("");
    setMaxNeighbors("");
    setAreaTier("");
    setSortBy("name");
    setShowAll(false);
  };

  const applyPreset = (preset: TraitPreset) => {
    setContinent(preset.filters.continent ?? "");
    setRegion(preset.filters.region ?? "");
    setLandlocked(preset.filters.landlocked ?? null);
    setIsland(preset.filters.island ?? null);
    setLanguage(preset.filters.language ?? "");
    setStartsWith(preset.filters.startsWith ?? "");
    setEndsWith(preset.filters.endsWith ?? "");
    setBordersCountry(preset.filters.bordersCountry ?? "");
    setMinNeighbors(preset.filters.minNeighbors !== undefined ? String(preset.filters.minNeighbors) : "");
    setMaxNeighbors(preset.filters.maxNeighbors !== undefined ? String(preset.filters.maxNeighbors) : "");
    setAreaTier(preset.filters.areaTier ?? "");
    setShowAll(false);
    trackEvent("solver_run");
  };

  const onFacetChange = () => {
    setShowAll(false);
    trackEvent("solver_run");
  };

  const visibleMatches = result.matches.slice(0, showAll ? undefined : 24);

  return (
    <div className="sheet p-5 sm:p-7">
      <div className="mb-6 border-b border-rule pb-4">
        <p className="text-xs font-bold uppercase tracking-[0.08em] muted">One-click GeoGrid &amp; Countryle presets</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="min-h-9 rounded-full border border-rule bg-paper px-3 py-1.5 text-left text-xs font-semibold text-ink transition-colors hover:border-teal hover:bg-teal-wash/50 sm:text-sm"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="min-w-0">
          <label htmlFor={`${id}-continent`} className="mb-1.5 block text-sm font-semibold">
            Continent
          </label>
          <select
            id={`${id}-continent`}
            value={continent}
            onChange={(event) => {
              setContinent(event.target.value);
              onFacetChange();
            }}
            className={fieldClass}
          >
            <option value="">Any continent</option>
            {ALL_CONTINENTS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-region`} className="mb-1.5 block text-sm font-semibold">
            UN Region
          </label>
          <select
            id={`${id}-region`}
            value={region}
            onChange={(event) => {
              setRegion(event.target.value);
              onFacetChange();
            }}
            className={fieldClass}
          >
            <option value="">Any region</option>
            {ALL_REGIONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-language`} className="mb-1.5 block text-sm font-semibold">
            Official language
          </label>
          <select
            id={`${id}-language`}
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value);
              onFacetChange();
            }}
            className={fieldClass}
          >
            <option value="">Any language</option>
            {ALL_LANGUAGES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-borders`} className="mb-1.5 block text-sm font-semibold">
            Borders country
          </label>
          <select
            id={`${id}-borders`}
            value={bordersCountry}
            onChange={(event) => {
              setBordersCountry(event.target.value);
              onFacetChange();
            }}
            className={fieldClass}
          >
            <option value="">Any neighbor</option>
            {BORDERED_COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-area`} className="mb-1.5 block text-sm font-semibold">
            Area size tier
          </label>
          <select
            id={`${id}-area`}
            value={areaTier}
            onChange={(event) => {
              setAreaTier(event.target.value as AreaTier | "");
              onFacetChange();
            }}
            className={fieldClass}
          >
            <option value="">Any size</option>
            {AREA_TIERS.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.label} ({tier.rangeLabel})
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-starts`} className="mb-1.5 block text-sm font-semibold">
            Starts with letter
          </label>
          <select
            id={`${id}-starts`}
            value={startsWith}
            onChange={(event) => {
              setStartsWith(event.target.value);
              onFacetChange();
            }}
            className={fieldClass}
          >
            <option value="">Any letter (A–Z)</option>
            {LETTERS.map((letter) => (
              <option key={letter} value={letter}>
                {letter}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-ends`} className="mb-1.5 block text-sm font-semibold">
            Ends with letter / suffix
          </label>
          <input
            id={`${id}-ends`}
            type="text"
            maxLength={12}
            placeholder="e.g. A, stan, land"
            value={endsWith}
            onChange={(event) => {
              setEndsWith(event.target.value);
              onFacetChange();
            }}
            className={fieldClass}
          />
        </div>

        <div className="min-w-0">
          <span className="mb-1.5 block text-sm font-semibold">Land border count</span>
          <div className="grid grid-cols-2 gap-2">
            <input
              id={`${id}-min-neighbors`}
              type="number"
              min="0"
              max="14"
              inputMode="numeric"
              placeholder="Min (0)"
              aria-label="Minimum land borders"
              value={minNeighbors}
              onChange={(event) => {
                setMinNeighbors(event.target.value);
                onFacetChange();
              }}
              className={fieldClass}
            />
            <input
              id={`${id}-max-neighbors`}
              type="number"
              min="0"
              max="14"
              inputMode="numeric"
              placeholder="Max (14)"
              aria-label="Maximum land borders"
              value={maxNeighbors}
              onChange={(event) => {
                setMaxNeighbors(event.target.value);
                onFacetChange();
              }}
              className={fieldClass}
            />
          </div>
        </div>

        <div className="min-w-0">
          <label htmlFor={`${id}-sort`} className="mb-1.5 block text-sm font-semibold">
            Sort results by
          </label>
          <select
            id={`${id}-sort`}
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value as TraitSortBy)}
            className={fieldClass}
          >
            <option value="name">Name (A–Z)</option>
            <option value="area-desc">Largest area first</option>
            <option value="area-asc">Smallest area first</option>
            <option value="neighbors-desc">Most land borders</option>
            <option value="neighbors-asc">Fewest land borders</option>
          </select>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <span className="mb-1.5 block text-sm font-semibold">Landlocked status</span>
          <div className="segments" role="group" aria-label="Landlocked status">
            {[
              { value: null, label: "Any" },
              { value: true, label: "Landlocked" },
              { value: false, label: "Has coastline" },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                className="segment text-sm"
                aria-pressed={landlocked === option.value}
                onClick={() => {
                  setLandlocked(option.value);
                  onFacetChange();
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <span className="mb-1.5 block text-sm font-semibold">Island nation status</span>
          <div className="segments" role="group" aria-label="Island nation status">
            {[
              { value: null, label: "Any" },
              { value: true, label: "Island nation" },
              { value: false, label: "Non-island" },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                className="segment text-sm"
                aria-pressed={island === option.value}
                onClick={() => {
                  setIsland(option.value);
                  onFacetChange();
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-y border-rule py-3.5" role="status" aria-live="polite">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center rounded-full bg-teal px-3 py-1 text-sm font-bold text-card tabular-nums">
            {result.matches.length} / {result.totalCountries}
          </span>
          <p className="font-display text-lg font-semibold">
            matching {result.matches.length === 1 ? "country" : "countries"}
          </p>
          {result.activeFilterCount > 0 && (
            <span className="text-xs font-semibold muted">
              ({result.activeFilterCount} active {result.activeFilterCount === 1 ? "filter" : "filters"})
            </span>
          )}
        </div>
        {result.activeFilterCount > 0 && (
          <button type="button" className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm" onClick={resetAll}>
            Reset filters
          </button>
        )}
      </div>

      {result.matches.length === 0 ? (
        <div className="mt-5 rounded border border-rule bg-paper p-5 text-sm sm:text-base">
          <p className="font-semibold">No countries match every selected trait.</p>
          <p className="mt-1 muted">Try removing one constraint (for example switching Region or Island status back to Any).</p>
        </div>
      ) : (
        <section aria-label="Matching countries by trait" className="mt-5">
          <ul className="grid gap-3 sm:grid-cols-2">
            {visibleMatches.map((match) => (
              <li key={match.country.code} className="min-w-0 rounded border border-rule bg-paper p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold">
                    <Link href={`/countries/${match.country.slug}`} className="inline-link">
                      {match.country.flag} {match.country.name}
                    </Link>
                  </h3>
                  <span className="text-xs font-semibold tabular-nums muted">
                    {match.areaKm2.toLocaleString("en-US")} km²
                  </span>
                </div>
                <p className="mt-1 text-sm muted">
                  {match.country.region} · {match.country.continent}
                  {match.country.capital ? ` · Capital: ${match.country.capital}` : ""}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
                  {match.country.landlocked && (
                    <span className="rounded-full bg-teal-wash px-2.5 py-0.5 font-semibold text-teal">Landlocked</span>
                  )}
                  {match.country.island && (
                    <span className="rounded-full bg-teal-wash px-2.5 py-0.5 font-semibold text-teal">Island nation</span>
                  )}
                  {!match.country.landlocked && !match.country.island && (
                    <span className="rounded-full border border-rule bg-card px-2.5 py-0.5 font-semibold muted">Coastal</span>
                  )}
                  <span className="rounded-full border border-rule bg-card px-2.5 py-0.5 font-semibold text-ink">
                    {match.neighborCount} {match.neighborCount === 1 ? "border" : "borders"}
                  </span>
                  <span className="rounded-full border border-rule bg-card px-2.5 py-0.5 muted">
                    {match.country.languages.slice(0, 3).join(", ")}
                    {match.country.languages.length > 3 ? ` +${match.country.languages.length - 3}` : ""}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {!showAll && result.matches.length > visibleMatches.length && (
            <button type="button" className="btn btn-ghost mt-5" onClick={() => setShowAll(true)}>
              Show all {result.matches.length} countries
            </button>
          )}
        </section>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-sm">
        <p className="muted">Want to put rare country intersections to the test?</p>
        <Link href="/play/grid" className="inline-link font-semibold">
          Play Geo Rarity Grid →
        </Link>
      </div>
    </div>
  );
}
