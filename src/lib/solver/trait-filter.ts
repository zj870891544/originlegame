import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO } from "@/data/country-geo";
import type { Country } from "@/lib/countries";

export type AreaTier = "micro" | "small" | "medium" | "large" | "giant";

export interface AreaTierDef {
  id: AreaTier;
  label: string;
  rangeLabel: string;
  minKm2: number;
  /** Exclusive upper bound in km², or null for unbounded. */
  maxKm2: number | null;
}

export const AREA_TIERS: readonly AreaTierDef[] = [
  { id: "micro", label: "Micro / Tiny", rangeLabel: "Under 10,000 km²", minKm2: 0, maxKm2: 10_000 },
  { id: "small", label: "Small", rangeLabel: "10,000 – 99,999 km²", minKm2: 10_000, maxKm2: 100_000 },
  { id: "medium", label: "Medium", rangeLabel: "100,000 – 499,999 km²", minKm2: 100_000, maxKm2: 500_000 },
  { id: "large", label: "Large", rangeLabel: "500,000 – 1,999,999 km²", minKm2: 500_000, maxKm2: 2_000_000 },
  { id: "giant", label: "Giant", rangeLabel: "2,000,000+ km²", minKm2: 2_000_000, maxKm2: null },
] as const;

export function getAreaTier(areaKm2: number): AreaTier {
  for (const tier of AREA_TIERS) {
    if (areaKm2 >= tier.minKm2 && (tier.maxKm2 === null || areaKm2 < tier.maxKm2)) {
      return tier.id;
    }
  }
  return "giant";
}

export const ALL_CONTINENTS: readonly string[] = [...new Set(COUNTRY_ROWS.map((c) => c.continent))].sort((a, b) => a.localeCompare(b));
export const ALL_REGIONS: readonly string[] = [...new Set(COUNTRY_ROWS.map((c) => c.region))].sort((a, b) => a.localeCompare(b));
export const ALL_LANGUAGES: readonly string[] = [...new Set(COUNTRY_ROWS.flatMap((c) => c.languages))].sort((a, b) => a.localeCompare(b));

export type TraitSortBy = "name" | "area-desc" | "area-asc" | "neighbors-desc" | "neighbors-asc";

export interface TraitFilterInput {
  continent?: string;
  region?: string;
  landlocked?: boolean | null;
  island?: boolean | null;
  language?: string;
  startsWith?: string;
  endsWith?: string;
  minNeighbors?: number;
  maxNeighbors?: number;
  bordersCountry?: string;
  areaTier?: AreaTier | "";
  excludeCodes?: readonly string[];
  sortBy?: TraitSortBy;
}

export interface TraitCountryMatch {
  country: Country;
  areaKm2: number;
  areaTier: AreaTier;
  neighbors: readonly string[];
  neighborCount: number;
  lat: number;
  lng: number;
}

export interface TraitFilterResult {
  matches: TraitCountryMatch[];
  totalCountries: number;
  activeFilterCount: number;
}

/** Normalize a country name to uppercase ASCII letters (stripping parentheticals and diacritics) for A–Z matching. */
function normalizedLetters(raw: string): string {
  return raw
    .replace(/\s*\([^)]*\)$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase();
}

const INDEXED_COUNTRIES: readonly (TraitCountryMatch & { letters: string; languageSet: ReadonlySet<string> })[] = COUNTRY_ROWS.map((country) => {
  const geo = COUNTRY_GEO[country.code];
  const areaKm2 = geo?.areaKm2 ?? 0;
  const neighbors = geo?.neighbors ?? [];
  return {
    country,
    areaKm2,
    areaTier: getAreaTier(areaKm2),
    neighbors,
    neighborCount: neighbors.length,
    lat: geo?.lat ?? 0,
    lng: geo?.lng ?? 0,
    letters: normalizedLetters(country.name),
    languageSet: new Set(country.languages.map((lang) => lang.toLowerCase())),
  };
});

/** Filter all 197 countries by any combination of GeoGrid / Countryle geographic traits. */
export function filterCountriesByTraits(input: TraitFilterInput = {}): TraitFilterResult {
  const continent = input.continent?.trim() || "";
  const region = input.region?.trim() || "";
  const language = input.language?.trim().toLowerCase() || "";
  const startsWith = input.startsWith ? normalizedLetters(input.startsWith) : "";
  const endsWith = input.endsWith ? normalizedLetters(input.endsWith) : "";
  const bordersCountry = input.bordersCountry?.trim().toUpperCase() || "";
  const areaTier = input.areaTier || "";
  const minNeighbors = typeof input.minNeighbors === "number" && Number.isFinite(input.minNeighbors) ? input.minNeighbors : null;
  const maxNeighbors = typeof input.maxNeighbors === "number" && Number.isFinite(input.maxNeighbors) ? input.maxNeighbors : null;
  const excludeSet = new Set((input.excludeCodes ?? []).map((code) => code.trim().toUpperCase()).filter(Boolean));

  let activeFilterCount = 0;
  if (continent) activeFilterCount++;
  if (region) activeFilterCount++;
  if (input.landlocked !== undefined && input.landlocked !== null) activeFilterCount++;
  if (input.island !== undefined && input.island !== null) activeFilterCount++;
  if (language) activeFilterCount++;
  if (startsWith) activeFilterCount++;
  if (endsWith) activeFilterCount++;
  if (minNeighbors !== null) activeFilterCount++;
  if (maxNeighbors !== null) activeFilterCount++;
  if (bordersCountry) activeFilterCount++;
  if (areaTier) activeFilterCount++;
  if (excludeSet.size > 0) activeFilterCount++;

  const matches: TraitCountryMatch[] = [];

  for (const entry of INDEXED_COUNTRIES) {
    const { country } = entry;
    if (excludeSet.has(country.code)) continue;
    if (continent && country.continent !== continent) continue;
    if (region && country.region !== region) continue;
    if (input.landlocked !== undefined && input.landlocked !== null && country.landlocked !== input.landlocked) continue;
    if (input.island !== undefined && input.island !== null && country.island !== input.island) continue;
    if (language && !entry.languageSet.has(language)) continue;
    if (startsWith && !entry.letters.startsWith(startsWith)) continue;
    if (endsWith && !entry.letters.endsWith(endsWith)) continue;
    if (minNeighbors !== null && entry.neighborCount < minNeighbors) continue;
    if (maxNeighbors !== null && entry.neighborCount > maxNeighbors) continue;
    if (bordersCountry && !entry.neighbors.includes(bordersCountry)) continue;
    if (areaTier && entry.areaTier !== areaTier) continue;

    matches.push({
      country: entry.country,
      areaKm2: entry.areaKm2,
      areaTier: entry.areaTier,
      neighbors: entry.neighbors,
      neighborCount: entry.neighborCount,
      lat: entry.lat,
      lng: entry.lng,
    });
  }

  const sortBy = input.sortBy ?? "name";
  matches.sort((a, b) => {
    switch (sortBy) {
      case "area-desc":
        return b.areaKm2 - a.areaKm2 || a.country.name.localeCompare(b.country.name);
      case "area-asc":
        return a.areaKm2 - b.areaKm2 || a.country.name.localeCompare(b.country.name);
      case "neighbors-desc":
        return b.neighborCount - a.neighborCount || a.country.name.localeCompare(b.country.name);
      case "neighbors-asc":
        return a.neighborCount - b.neighborCount || a.country.name.localeCompare(b.country.name);
      case "name":
      default:
        return a.country.name.localeCompare(b.country.name);
    }
  });

  return {
    matches,
    totalCountries: COUNTRY_ROWS.length,
    activeFilterCount,
  };
}
