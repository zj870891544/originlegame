import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO } from "@/data/country-geo";
import { countryByCode } from "@/lib/countries";
import {
  ALL_LIST_SLUGS,
  COUNTRY_LISTS,
  getCountryList,
  getListCount,
  LIST_CATEGORIES,
} from "@/lib/countries/lists";
import { ALL_COUNTRY_SLUGS, getCountryProfile } from "@/lib/countries/profiles";
import { getModelDistanceKm } from "@/lib/solver";

const REPO_ROOT = resolve(import.meta.dirname, "..");

describe("country profiles (197 countries)", () => {
  it("resolves all 197 unique slugs with complete, valid profiles and reciprocal borders", () => {
    expect(ALL_COUNTRY_SLUGS).toHaveLength(197);
    expect(new Set(ALL_COUNTRY_SLUGS).size).toBe(197);

    const ranks = new Set<number>();

    for (const slug of ALL_COUNTRY_SLUGS) {
      const profile = getCountryProfile(slug);
      expect(profile, `missing profile for ${slug}`).not.toBeNull();
      if (!profile) continue;

      const { country, geo, areaKm2, areaRank, neighbors, closestNonNeighbors, sameLanguagePeers, sameRegionPeers } =
        profile;

      expect(country.slug).toBe(slug);
      expect(areaKm2).toBeGreaterThan(0);
      expect(areaRank).toBeGreaterThanOrEqual(1);
      expect(areaRank).toBeLessThanOrEqual(197);
      expect(ranks.has(areaRank), `duplicate areaRank ${areaRank}`).toBe(false);
      ranks.add(areaRank);

      // Every neighbor reference resolves cleanly, is reciprocal, and has 0 km model distance.
      expect(neighbors).toHaveLength(geo.neighbors.length);
      const neighborCodes = new Set(neighbors.map((n) => n.code));
      for (const neighbor of neighbors) {
        expect(countryByCode(neighbor.code)).toBeDefined();
        expect(neighbor.code).not.toBe(country.code);
        expect(COUNTRY_GEO[neighbor.code]?.neighbors).toContain(country.code);
        expect(getModelDistanceKm(country.code, neighbor.code)).toBe(0);
      }

      // Closest 10 non-neighbors are strictly non-bordering, sorted ascending, with valid directions.
      expect(closestNonNeighbors).toHaveLength(10);
      for (let i = 0; i < closestNonNeighbors.length; i += 1) {
        const entry = closestNonNeighbors[i];
        expect(entry.country.code).not.toBe(country.code);
        expect(neighborCodes.has(entry.country.code)).toBe(false);
        expect(entry.distanceKm).toBeGreaterThan(0);
        expect(entry.direction).not.toBeNull();
        if (i > 0) {
          expect(entry.distanceKm).toBeGreaterThanOrEqual(closestNonNeighbors[i - 1].distanceKm);
        }
      }

      // Language & region peers never include self and respect trait match.
      expect(sameLanguagePeers.length).toBeLessThanOrEqual(8);
      for (const peer of sameLanguagePeers) {
        expect(peer.code).not.toBe(country.code);
        expect(peer.languages.some((lang) => country.languages.includes(lang))).toBe(true);
      }
      for (const peer of sameRegionPeers) {
        expect(peer.code).not.toBe(country.code);
        expect(peer.region).toBe(country.region);
      }

      // Rich player-first sections always populated.
      expect(profile.geogridTags.length).toBeGreaterThanOrEqual(5);
      expect(profile.relatedLists.length).toBeGreaterThanOrEqual(1);
      expect(profile.miniQuizFacts).toHaveLength(3);
      expect(profile.faq).toHaveLength(4);
      for (const fact of profile.miniQuizFacts) {
        expect(fact.prompt).not.toContain("null");
        expect(fact.answer).not.toContain("null");
      }
      for (const item of profile.faq) {
        expect(item.question).not.toContain("null");
        expect(item.answer).not.toContain("null");
      }
    }

    expect(ranks.size).toBe(197);
  });

  it("handles edge-case countries and unknown slugs accurately", () => {
    expect(getCountryProfile("russia")?.areaRank).toBe(1);
    expect(getCountryProfile("vatican-city")?.areaRank).toBe(197);

    expect(getCountryProfile("liechtenstein")?.coastlineType).toBe("Doubly landlocked");
    expect(getCountryProfile("uzbekistan")?.coastlineType).toBe("Doubly landlocked");
    expect(getCountryProfile("malawi")?.coastlineType).toBe("Landlocked");

    const japan = getCountryProfile("japan");
    expect(japan?.coastlineType).toBe("Island nation");
    expect(japan?.neighbors).toEqual([]);

    const australia = getCountryProfile("australia");
    expect(australia?.coastlineType).toBe("Coastal");
    expect(australia?.neighbors).toEqual([]);

    // Countries with capital === null degrade gracefully without null text.
    const israel = getCountryProfile("israel");
    const palestine = getCountryProfile("palestine");
    expect(israel?.country.capital).toBeNull();
    expect(palestine?.country.capital).toBeNull();
    expect(israel?.miniQuizFacts[0].label).toBe("Region & languages");
    expect(palestine?.miniQuizFacts[0].label).toBe("Region & languages");

    // Case-insensitive lookup works; unknown slugs return null.
    expect(getCountryProfile("  KENYA ")?.country.code).toBe("KE");
    expect(getCountryProfile("atlantis")).toBeNull();
    expect(getCountryProfile("")).toBeNull();
  });
});

describe("curated geography & GeoGrid quiz lists", () => {
  it("exposes 55 unique lists across all 5 categories, every list matching >= 2 countries", () => {
    expect(COUNTRY_LISTS).toHaveLength(55);
    expect(ALL_LIST_SLUGS).toHaveLength(55);
    expect(new Set(ALL_LIST_SLUGS).size).toBe(55);

    const validCategories = new Set(LIST_CATEGORIES.map((c) => c.key));

    for (const def of COUNTRY_LISTS) {
      expect(def.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(validCategories.has(def.category)).toBe(true);
      expect(def.title.length).toBeGreaterThan(10);
      expect(def.h1.length).toBeGreaterThan(5);
      expect(def.description.length).toBeGreaterThan(30);
      expect(def.intro.length).toBeGreaterThan(40);
      expect(def.faq.length).toBeGreaterThanOrEqual(1);

      const resolved = getCountryList(def.slug);
      expect(resolved, `missing resolved list for ${def.slug}`).not.toBeNull();
      if (!resolved) continue;

      expect(resolved.countries.length, `list ${def.slug} must match >= 2 countries`).toBeGreaterThanOrEqual(2);
      expect(resolved.stats.count).toBe(resolved.countries.length);
      expect(getListCount(def.slug)).toBe(resolved.countries.length);
      expect(resolved.relatedLists.length).toBeGreaterThanOrEqual(4);

      // Verify reciprocal cross-linking: every member country links back to this list.
      for (const country of resolved.countries) {
        const profile = getCountryProfile(country.slug);
        expect(profile?.relatedLists.some((related) => related.slug === def.slug)).toBe(true);
      }
    }

    expect(getCountryList("does-not-exist")).toBeNull();
  });

  it("matches exact expected sets for key trivia, border, size, and letter lists", () => {
    const doubly = getCountryList("doubly-landlocked-countries");
    expect(doubly?.countries.map((c) => c.code)).toEqual(["LI", "UZ"]);

    expect(getCountryList("landlocked-countries")?.countries).toHaveLength(45);
    expect(getCountryList("landlocked-countries")?.countries.some((c) => c.code === "MW")).toBe(true);
    expect(getCountryList("landlocked-countries-in-south-america")?.countries.map((c) => c.code)).toEqual(["BO", "PY"]);

    expect(getCountryList("island-nations")?.countries).toHaveLength(39);
    expect(getCountryList("countries-with-no-land-borders")?.countries).toHaveLength(40);
    expect(getCountryList("countries-with-no-land-borders")?.countries.some((c) => c.code === "AU")).toBe(true);

    const microstates = getCountryList("european-microstates");
    expect(microstates?.countries.map((c) => c.code)).toEqual(["VA", "MC", "SM", "LI", "MT", "AD"]);

    const mostBorders = getCountryList("countries-with-most-borders");
    expect(mostBorders?.countries).toHaveLength(20);
    expect(mostBorders?.countries.slice(0, 2).map((c) => c.code)).toEqual(["CN", "RU"]);

    const largest = getCountryList("largest-countries-by-area");
    expect(largest?.countries).toHaveLength(25);
    expect(largest?.countries[0].code).toBe("RU");

    const smallest = getCountryList("smallest-countries-by-area");
    expect(smallest?.countries).toHaveLength(25);
    expect(smallest?.countries[0].code).toBe("VA");

    const oqy = getCountryList("countries-starting-with-o-q-y");
    expect(oqy?.countries.map((c) => c.code)).toEqual(["OM", "QA", "YE"]);

    // Verify zero countries start with W or X so skipping them is exact.
    const wxCountries = COUNTRY_ROWS.filter((c) => /^[WX]/i.test(c.name));
    expect(wxCountries).toEqual([]);
  });
});

describe("zero-DB and lightweight bundle guards", () => {
  const files = [
    "src/lib/countries/profiles.ts",
    "src/lib/countries/lists.ts",
    "src/components/countries/CountrySilhouettePreview.tsx",
    "src/components/countries/QuizListToggle.tsx",
    "src/components/countries/CountryDirectory.tsx",
    "src/app/countries/page.tsx",
    "src/app/countries/[slug]/page.tsx",
    "src/app/lists/page.tsx",
    "src/app/lists/[slug]/page.tsx",
  ];

  it("never queries the database or statically bundles silhouettes.json / dossiers.json", () => {
    for (const rel of files) {
      const content = readFileSync(resolve(REPO_ROOT, rel), "utf8");
      expect(content, `${rel} should not import DB modules`).not.toMatch(/from\s+["']@\/lib\/db/);
      expect(content, `${rel} should not statically import silhouettes.json`).not.toMatch(/import\s+.*silhouettes\.json/);
      expect(content, `${rel} should not statically import dossiers.json`).not.toMatch(/import\s+.*dossiers\.json/);
    }
  });
});
