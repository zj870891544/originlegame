import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO, type CountryGeo } from "@/data/country-geo";
import {
  compassDirection,
  countryByCode,
  countryBySlug,
  countryInSentence,
  type CompassDirection,
  type Country,
} from "@/lib/countries";
import { getModelDistanceKm } from "@/lib/solver";
import {
  firstAsciiLetter,
  getListsForCountry,
  isDoublyLandlocked,
  type CountryListDefinition,
} from "./lists";

export interface ClosestCountry {
  country: Country;
  distanceKm: number;
  direction: CompassDirection | null;
}

export interface NeighborDetail {
  country: Country;
  direction: CompassDirection | null;
}

export interface GeogridTag {
  label: string;
  value: string;
  href?: string;
}

export interface CountryQuizFact {
  label: string;
  prompt: string;
  answer: string;
}

export interface CountryFaqEntry {
  question: string;
  answer: string;
}

export interface CountryProfile {
  country: Country;
  geo: CountryGeo;
  areaKm2: number;
  areaRank: number;
  coastlineType: "Doubly landlocked" | "Landlocked" | "Island nation" | "Coastal";
  neighbors: Country[];
  neighborDetails: NeighborDetail[];
  closestNonNeighbors: ClosestCountry[];
  sameLanguagePeers: Country[];
  sameRegionPeers: Country[];
  geogridTags: GeogridTag[];
  relatedLists: CountryListDefinition[];
  miniQuizFacts: CountryQuizFact[];
  faq: CountryFaqEntry[];
}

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

const COMPASS_WORDS: Record<CompassDirection, string> = {
  N: "north",
  NE: "northeast",
  E: "east",
  SE: "southeast",
  S: "south",
  SW: "southwest",
  W: "west",
  NW: "northwest",
};

const SORTED_COUNTRIES: readonly Country[] = [...COUNTRY_ROWS].sort((a, b) => a.name.localeCompare(b.name, "en"));

/** All 197 canonical country slugs, sorted alphabetically by country name. */
export const ALL_COUNTRY_SLUGS: readonly string[] = SORTED_COUNTRIES.map((country) => country.slug);

const AREA_RANK_BY_CODE = new Map<string, number>(
  [...COUNTRY_ROWS]
    .sort((a, b) => COUNTRY_GEO[b.code].areaKm2 - COUNTRY_GEO[a.code].areaKm2 || a.code.localeCompare(b.code))
    .map((country, index) => [country.code, index + 1]),
);

const LANGUAGE_LIST_SLUG: Record<string, string> = {
  English: "english-speaking-countries",
  French: "french-speaking-countries",
  Spanish: "spanish-speaking-countries",
  Arabic: "arabic-speaking-countries",
  Portuguese: "portuguese-speaking-countries",
  German: "german-speaking-countries",
  Russian: "russian-speaking-countries",
  Italian: "italian-speaking-countries",
  Dutch: "dutch-speaking-countries",
  Chinese: "chinese-speaking-countries",
};

const LANDLOCKED_CONTINENT_SLUG: Record<string, string> = {
  Europe: "landlocked-countries-in-europe",
  Africa: "landlocked-countries-in-africa",
  Asia: "landlocked-countries-in-asia",
  "South America": "landlocked-countries-in-south-america",
};

const ISLAND_CONTINENT_SLUG: Record<string, string> = {
  Europe: "island-nations-in-europe",
  Africa: "island-nations-in-africa",
  Asia: "island-nations-in-asia",
  Oceania: "island-nations-in-oceania",
  "North America": "island-nations-in-north-america",
};

const fmt = (n: number) => n.toLocaleString("en-US");

function joinNames(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

function letterListHref(letter: string): string {
  if (letter === "O" || letter === "Q" || letter === "Y") {
    return "/lists/countries-starting-with-o-q-y";
  }
  return `/lists/countries-starting-with-${letter.toLowerCase()}`;
}

function borderListHref(neighborCount: number): string | undefined {
  if (neighborCount === 0) return "/lists/countries-with-no-land-borders";
  if (neighborCount === 1) return "/lists/countries-with-one-border";
  if (neighborCount === 2) return "/lists/countries-with-two-borders";
  if (neighborCount >= 5) return "/lists/countries-with-five-or-more-borders";
  return undefined;
}

const PROFILE_CACHE = new Map<string, CountryProfile>();

/** Build (and memoize) a complete zero-DB player profile for any of the 197 countries. */
export function getCountryProfile(slug: string): CountryProfile | null {
  const normalized = slug.trim().toLowerCase();
  const cached = PROFILE_CACHE.get(normalized);
  if (cached) return cached;

  const country = countryBySlug(normalized);
  if (!country) return null;

  const geo = COUNTRY_GEO[country.code];
  if (!geo) return null;

  const areaKm2 = geo.areaKm2;
  const areaRank = AREA_RANK_BY_CODE.get(country.code) ?? COUNTRY_ROWS.length;
  const doublyLandlocked = isDoublyLandlocked(country, geo);
  const coastlineType: CountryProfile["coastlineType"] = doublyLandlocked
    ? "Doubly landlocked"
    : country.landlocked
      ? "Landlocked"
      : country.island
        ? "Island nation"
        : "Coastal";

  const neighborSet = new Set(geo.neighbors);
  const neighbors = geo.neighbors
    .map((code) => countryByCode(code))
    .filter((entry): entry is Country => entry !== undefined)
    .sort((a, b) => a.name.localeCompare(b.name, "en"));

  const neighborDetails: NeighborDetail[] = neighbors.map((neighbor) => ({
    country: neighbor,
    direction: compassDirection(country.code, neighbor.code),
  }));

  const closestNonNeighbors: ClosestCountry[] = COUNTRY_ROWS.filter(
    (other) => other.code !== country.code && !neighborSet.has(other.code),
  )
    .map((other) => {
      const distanceKm = getModelDistanceKm(country.code, other.code);
      return distanceKm === null
        ? null
        : {
            country: other,
            distanceKm,
            direction: compassDirection(country.code, other.code),
          };
    })
    .filter((entry): entry is ClosestCountry => entry !== null)
    .sort((a, b) => a.distanceKm - b.distanceKm || a.country.name.localeCompare(b.country.name, "en"))
    .slice(0, 10);

  const primaryLanguage = country.languages[0];
  const languageSet = new Set(country.languages);
  const sameLanguagePeers = COUNTRY_ROWS.filter(
    (other) => other.code !== country.code && other.languages.some((lang) => languageSet.has(lang)),
  )
    .sort((a, b) => {
      const aPrimary = primaryLanguage && a.languages.includes(primaryLanguage) ? 0 : 1;
      const bPrimary = primaryLanguage && b.languages.includes(primaryLanguage) ? 0 : 1;
      if (aPrimary !== bPrimary) return aPrimary - bPrimary;
      const aCont = a.continent === country.continent ? 0 : 1;
      const bCont = b.continent === country.continent ? 0 : 1;
      if (aCont !== bCont) return aCont - bCont;
      return a.name.localeCompare(b.name, "en");
    })
    .slice(0, 8);

  const sameRegionPeers = COUNTRY_ROWS.filter((other) => other.code !== country.code && other.region === country.region).sort(
    (a, b) => a.name.localeCompare(b.name, "en"),
  );

  const firstLetter = firstAsciiLetter(country.name);
  const neighborLabel =
    neighbors.length === 0 ? "0 land borders" : neighbors.length === 1 ? "1 land border" : `${neighbors.length} land borders`;

  const coastlineHref = doublyLandlocked
    ? "/lists/doubly-landlocked-countries"
    : country.landlocked
      ? LANDLOCKED_CONTINENT_SLUG[country.continent]
        ? `/lists/${LANDLOCKED_CONTINENT_SLUG[country.continent]}`
        : "/lists/landlocked-countries"
      : country.island
        ? ISLAND_CONTINENT_SLUG[country.continent]
          ? `/lists/${ISLAND_CONTINENT_SLUG[country.continent]}`
          : "/lists/island-nations"
        : undefined;

  const geogridTags: GeogridTag[] = [
    { label: "Continent", value: country.continent },
    { label: "UN Region", value: country.region },
    { label: "Geography", value: coastlineType, ...(coastlineHref ? { href: coastlineHref } : {}) },
    { label: "Starts with", value: `Letter ${firstLetter}`, href: letterListHref(firstLetter) },
    { label: "Borders", value: neighborLabel, ...(borderListHref(neighbors.length) ? { href: borderListHref(neighbors.length) } : {}) },
  ];

  if (primaryLanguage && LANGUAGE_LIST_SLUG[primaryLanguage]) {
    geogridTags.push({
      label: "Language",
      value: primaryLanguage,
      href: `/lists/${LANGUAGE_LIST_SLUG[primaryLanguage]}`,
    });
  } else if (areaRank <= 25) {
    geogridTags.push({
      label: "Size",
      value: `Top 25 largest (#${areaRank})`,
      href: "/lists/largest-countries-by-area",
    });
  } else if (areaRank >= COUNTRY_ROWS.length - 24) {
    geogridTags.push({
      label: "Size",
      value: `Smallest 25 (#${areaRank})`,
      href: "/lists/smallest-countries-by-area",
    });
  }

  const relatedLists = getListsForCountry(country, geo);
  const inSentence = countryInSentence(country);
  const nearest = closestNonNeighbors[0];
  const nearestDir = nearest?.direction ? ` to the ${COMPASS_WORDS[nearest.direction]}` : "";

  const miniQuizFacts: CountryQuizFact[] = [
    country.capital
      ? {
          label: "Capital & region",
          prompt: `What is the capital of ${inSentence}, and which UN region is it in?`,
          answer: `${country.capital} — located in ${country.region} (${country.continent}).`,
        }
      : {
          label: "Region & languages",
          prompt: `Which UN region is ${inSentence} in, and what official languages are listed?`,
          answer: `${country.region} (${country.continent}), with ${joinNames(country.languages)} listed as official ${country.languages.length === 1 ? "language" : "languages"}.`,
        },
    {
      label: "Land borders",
      prompt: `How many countries share a land border with ${inSentence}?`,
      answer:
        neighbors.length === 0
          ? `Zero — ${inSentence} has no land borders (${country.island ? "an island nation" : "a continental island landmass"}).`
          : `${neighbors.length} (${joinNames(neighbors.map((n) => n.name))}).`,
    },
    {
      label: "Nearest non-neighbor",
      prompt: `What is the closest non-bordering country to ${inSentence} by border-to-border distance?`,
      answer: nearest
        ? `${nearest.country.name}, approximately ${fmt(nearest.distanceKm)} km away${nearestDir} (Natural Earth boundary model).`
        : `Check the nearby countries table above.`,
    },
  ];

  const borderAnswer =
    neighbors.length === 0
      ? `${country.name} has no land borders (${country.island ? "it is an island nation" : "Australia occupies its own continental landmass"}). In Originle and Globle, no other country registers a 0 km distance against ${inSentence}.`
      : `${country.name} shares land borders (0 km in Natural Earth) with ${neighbors.length} ${neighbors.length === 1 ? "country" : "countries"}: ${joinNames(neighbors.map((n) => n.name))}.`;

  const topThreeClosest = closestNonNeighbors
    .slice(0, 3)
    .map((entry) => `${entry.country.name} (${fmt(entry.distanceKm)} km${entry.direction ? ` ${entry.direction}` : ""})`);

  const landlockedAnswer = doublyLandlocked
    ? `Yes — ${country.name} is not only landlocked, it is one of the world's only two doubly landlocked countries (alongside ${country.code === "LI" ? "Uzbekistan" : "Liechtenstein"}), meaning every country it borders is also landlocked.`
    : country.landlocked
      ? `Yes, ${inSentence} is landlocked and has no direct coastline on the open ocean.`
      : country.island
        ? `No, ${inSentence} is an island nation with no land borders.`
        : `No, ${inSentence} is a coastal country with ocean access${neighbors.length > 0 ? ` and ${neighbors.length} land ${neighbors.length === 1 ? "border" : "borders"}` : ""}.`;

  const geoGridSummary = [
    `Continent: ${country.continent} (${country.region})`,
    country.capital ? `Capital: ${country.capital}` : null,
    `Official ${country.languages.length === 1 ? "language" : "languages"}: ${joinNames(country.languages)}`,
    `Geography: ${coastlineType}`,
    `Land borders: ${neighbors.length}`,
    `Area: ${fmt(areaKm2)} km² (#${areaRank} of ${COUNTRY_ROWS.length})`,
  ]
    .filter(Boolean)
    .join(". ");

  const faq: CountryFaqEntry[] = [
    {
      question: `Which countries border ${inSentence}?`,
      answer: borderAnswer,
    },
    {
      question: `What are the closest non-bordering countries to ${inSentence}?`,
      answer:
        topThreeClosest.length > 0
          ? `By Natural Earth border-to-border distance, the closest non-bordering countries to ${inSentence} are ${joinNames(topThreeClosest)}.`
          : `See the closest non-bordering countries table above.`,
    },
    {
      question: `Is ${inSentence} landlocked or an island nation?`,
      answer: landlockedAnswer,
    },
    {
      question: `What are ${country.name}'s key GeoGrid and Countryle traits?`,
      answer: `${geoGridSummary}.`,
    },
  ];

  const profile: CountryProfile = {
    country,
    geo,
    areaKm2,
    areaRank,
    coastlineType,
    neighbors,
    neighborDetails,
    closestNonNeighbors,
    sameLanguagePeers,
    sameRegionPeers,
    geogridTags,
    relatedLists,
    miniQuizFacts,
    faq,
  };

  PROFILE_CACHE.set(normalized, profile);
  return profile;
}
