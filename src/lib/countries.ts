import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO, type CountryGeo } from "@/data/country-geo";

export type { CountryGeo };

/** A country Originle accepts as a guess, named as the game names it. */
export interface Country {
  /** ISO 3166-1 alpha-2, as the game uses it. */
  code: string;
  /** Deterministic lowercase ASCII kebab-case URL slug. */
  slug: string;
  name: string;
  flag: string;
  continent: string;
  /** UN M49 sub-region, written for reading ("East Africa"). */
  region: string;
  capital: string | null;
  /** Official languages, most widely known first. */
  languages: string[];
  landlocked: boolean;
  /** True for island nations / maritime states with no land borders and island geography. */
  island: boolean;
}

export type CompassDirection = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

const COMPASS_DIRECTIONS: readonly CompassDirection[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const COMPASS_CENTER_DEG: Record<CompassDirection, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

const BY_CODE = new Map(COUNTRY_ROWS.map((country) => [country.code, country]));
const BY_SLUG = new Map(COUNTRY_ROWS.map((country) => [country.slug, country]));

export const COUNTRY_COUNT = COUNTRY_ROWS.length;

export function countryByCode(code: string): Country | undefined {
  return BY_CODE.get(code);
}

export function countryBySlug(slug: string): Country | undefined {
  return BY_SLUG.get(slug.trim().toLowerCase());
}

export function countryGeo(code: string): CountryGeo | undefined {
  return COUNTRY_GEO[code.trim().toUpperCase()];
}

export function isCountryCode(code: string): boolean {
  return BY_CODE.has(code);
}

/** The country's name, or the bare code for anything the game doesn't list. */
export function countryName(code: string): string {
  return BY_CODE.get(code)?.name ?? code;
}

/** Names that read naturally after "in" ("the United States", "the Philippines"). */
const TAKES_THE = new Set(["US", "GB", "AE", "NL", "PH", "BS", "GM", "CD", "CG", "CF", "DO", "MV", "MH", "SB", "VA"]);

export function countryInSentence(country: Country): string {
  return TAKES_THE.has(country.code) ? `the ${country.name}` : country.name;
}

/** Spherical initial bearing in degrees [0, 360) from fromCode centroid to toCode centroid. */
export function bearingDegrees(fromCode: string, toCode: string): number | null {
  const from = countryGeo(fromCode);
  const to = countryGeo(toCode);
  if (!from || !to) return null;
  if (from.code === to.code || (from.lat === to.lat && from.lng === to.lng)) return null;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return deg === 360 ? 0 : deg;
}

/** 8-point compass direction from fromCode centroid to toCode centroid. */
export function compassDirection(fromCode: string, toCode: string): CompassDirection | null {
  const deg = bearingDegrees(fromCode, toCode);
  if (deg === null) return null;
  const index = Math.floor(((deg + 22.5) % 360) / 45);
  return COMPASS_DIRECTIONS[index];
}

/** True when actualDeg lies within ±halfAngleDeg (default 45°) of targetDir on the compass circle. */
export function isDirectionCompatible(
  actualDeg: number,
  targetDir: CompassDirection,
  halfAngleDeg = 45,
): boolean {
  if (!Number.isFinite(actualDeg) || !Number.isFinite(halfAngleDeg) || halfAngleDeg < 0) {
    return false;
  }
  const normalized = ((actualDeg % 360) + 360) % 360;
  const center = COMPASS_CENTER_DEG[targetDir];
  const rawDiff = Math.abs(normalized - center);
  const diff = Math.min(rawDiff, 360 - rawDiff);
  return diff <= halfAngleDeg + 1e-9;
}
