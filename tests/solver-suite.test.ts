import { describe, expect, it } from "vitest";
import { COUNTRY_GEO } from "@/data/country-geo";
import { COUNTRY_ROWS } from "@/data/countries";
import {
  DEFAULT_DIRECTION_HALF_ANGLE_DEG,
  MAX_DISTANCE_MI,
  MAX_UNIVERSAL_SOLVER_GUESSES,
  kmToMiles,
  milesToKm,
  solveCountries,
} from "@/lib/solver";
import { findShortestBorderRoutes } from "@/lib/solver/route-finder";
import {
  ALL_CONTINENTS,
  ALL_LANGUAGES,
  ALL_REGIONS,
  AREA_TIERS,
  filterCountriesByTraits,
  getAreaTier,
} from "@/lib/solver/trait-filter";

describe("universal distance & compass direction solver", () => {
  it("filters candidates by compass direction and populates modelDirection only when requested", () => {
    const neNeighbors = solveCountries({
      guesses: [{ countryCode: "FR", distanceKm: 0, direction: "NE" }],
      toleranceKm: 50,
    });
    expect(neNeighbors.status).toBe("matches");
    const codes = neNeighbors.candidates.map((c) => c.country.code);
    expect(codes).toContain("DE");
    expect(codes).toContain("BE");
    expect(codes).toContain("LU");
    expect(codes).not.toContain("ES");
    expect(codes).not.toContain("IT");
    expect(codes).not.toContain("FR");

    const germany = neNeighbors.candidates.find((c) => c.country.code === "DE");
    expect(germany?.comparisons[0].modelDirection).toBe("NE");

    const polandCheck = solveCountries({
      guesses: [{ countryCode: "FR", distanceKm: 520, direction: "NE" }],
      toleranceKm: 100,
    });
    expect(polandCheck.status).toBe("matches");
    expect(polandCheck.candidates.some((c) => c.country.code === "PL")).toBe(true);
    expect(polandCheck.candidates.some((c) => c.country.code === "PT")).toBe(false);

    // Omitting direction preserves exact SolverComparison shape without modelDirection
    const withoutDir = solveCountries({
      guesses: [{ countryCode: "FR", distanceKm: 0 }],
      toleranceKm: 0,
    });
    const deNoDir = withoutDir.candidates.find((c) => c.country.code === "DE");
    expect(deNoDir?.comparisons[0]).not.toHaveProperty("modelDirection");
  });

  it("supports narrower and wider compass tolerance cones monotonically", () => {
    const strict = solveCountries({
      guesses: [{ countryCode: "FR", distanceKm: 35, direction: "NW" }],
      toleranceKm: 80,
      directionHalfAngleDeg: 15,
    });
    const standard = solveCountries({
      guesses: [{ countryCode: "FR", distanceKm: 35, direction: "NW" }],
      toleranceKm: 80,
      directionHalfAngleDeg: DEFAULT_DIRECTION_HALF_ANGLE_DEG,
    });
    const wide = solveCountries({
      guesses: [{ countryCode: "FR", distanceKm: 35, direction: "NW" }],
      toleranceKm: 80,
      directionHalfAngleDeg: 85,
    });

    const strictSet = new Set(strict.candidates.map((c) => c.country.code));
    const stdSet = new Set(standard.candidates.map((c) => c.country.code));
    const wideSet = new Set(wide.candidates.map((c) => c.country.code));

    expect(stdSet.has("GB")).toBe(true);
    for (const code of strictSet) expect(stdSet.has(code)).toBe(true);
    for (const code of stdSet) expect(wideSet.has(code)).toBe(true);
    expect(wideSet.size).toBeGreaterThanOrEqual(stdSet.size);
  });

  it("converts miles to km accurately when unit is 'mi'", () => {
    expect(milesToKm(100)).toBeCloseTo(160.9344, 4);
    expect(kmToMiles(milesToKm(250))).toBeCloseTo(250, 6);

    // GB <-> FR border distance is ~33 km (~20.5 miles)
    const inMiles = solveCountries({
      guesses: [{ countryCode: "GB", distanceKm: 20, direction: "S" }],
      unit: "mi",
      toleranceKm: 20,
    });
    expect(inMiles.status).toBe("matches");
    const fr = inMiles.candidates.find((c) => c.country.code === "FR");
    expect(fr).toBeDefined();
    expect(fr!.comparisons[0].shownKm).toBeCloseTo(milesToKm(20), 4);

    // Out-of-range miles rejected
    expect(
      solveCountries({
        guesses: [{ countryCode: "GB", distanceKm: MAX_DISTANCE_MI + 1 }],
        unit: "mi",
      }).status,
    ).toBe("invalid");
  });

  it("allows up to 5 guesses when maxGuesses is set while preserving default 3-guess cap", () => {
    const fiveGuesses = ["FR", "PL", "DK", "NL", "AT"].map((countryCode) => ({
      countryCode,
      distanceKm: 0,
    }));

    expect(solveCountries({ guesses: fiveGuesses }).status).toBe("invalid");

    const allowed = solveCountries({
      guesses: fiveGuesses,
      toleranceKm: 0,
      maxGuesses: MAX_UNIVERSAL_SOLVER_GUESSES,
    });
    expect(allowed.status).toBe("matches");
    expect(allowed.candidates.map((c) => c.country.code)).toEqual(["DE"]);
  });

  it("rejects invalid direction, half-angle, or unit inputs cleanly", () => {
    expect(
      solveCountries({
        guesses: [{ countryCode: "FR", distanceKm: 0, direction: "NORTH" as never }],
      }).status,
    ).toBe("invalid");
    expect(
      solveCountries({
        guesses: [{ countryCode: "FR", distanceKm: 0 }],
        directionHalfAngleDeg: -5,
      }).status,
    ).toBe("invalid");
    expect(
      solveCountries({
        guesses: [{ countryCode: "FR", distanceKm: 0 }],
        unit: "nm" as never,
      }).status,
    ).toBe("invalid");
  });
});

describe("Travle shortest land-border route finder", () => {
  it("returns 0 intermediate hops for direct land neighbors", () => {
    const res = findShortestBorderRoutes({ startCode: "FR", endCode: "DE" });
    expect(res.status).toBe("found");
    expect(res.totalHops).toBe(0);
    expect(res.borderCrossings).toBe(1);
    expect(res.routes).toHaveLength(1);
    expect(res.routes[0].codes).toEqual(["FR", "DE"]);
    expect(res.routes[0].intermediateCount).toBe(0);
  });

  it("finds multi-hop shortest paths with exact intermediate hop counts", () => {
    const ptToDe = findShortestBorderRoutes({ startCode: "PT", endCode: "DE" });
    expect(ptToDe.status).toBe("found");
    expect(ptToDe.totalHops).toBe(2);
    expect(ptToDe.borderCrossings).toBe(3);
    expect(ptToDe.routes[0].codes).toEqual(["PT", "ES", "FR", "DE"]);

    const frToIn = findShortestBorderRoutes({ startCode: "FR", endCode: "IN" });
    expect(frToIn.status).toBe("found");
    expect(frToIn.totalHops).toBe(4);
    expect(frToIn.routes[0].codes).toEqual(["FR", "DE", "PL", "RU", "CN", "IN"]);
  });

  it("enumerates multiple distinct valid shortest routes up to maxRoutes", () => {
    const zaToEg = findShortestBorderRoutes({ startCode: "ZA", endCode: "EG", maxRoutes: 5 });
    expect(zaToEg.status).toBe("found");
    expect(zaToEg.totalHops).toBe(5);
    expect(zaToEg.routes.length).toBeGreaterThan(1);
    expect(zaToEg.routes.length).toBeLessThanOrEqual(5);

    const signatures = new Set<string>();
    for (const route of zaToEg.routes) {
      expect(route.codes[0]).toBe("ZA");
      expect(route.codes[route.codes.length - 1]).toBe("EG");
      expect(route.intermediateCount).toBe(zaToEg.totalHops);
      expect(new Set(route.codes).size).toBe(route.codes.length);
      for (let i = 0; i < route.codes.length - 1; i++) {
        expect(COUNTRY_GEO[route.codes[i]].neighbors).toContain(route.codes[i + 1]);
      }
      signatures.add(route.codes.join(">"));
    }
    expect(signatures.size).toBe(zaToEg.routes.length);
  });

  it("reroutes cleanly around excluded countries and explains blocked corridors", () => {
    const detour = findShortestBorderRoutes({
      startCode: "FR",
      endCode: "IN",
      excludeCodes: ["RU"],
    });
    expect(detour.status).toBe("found");
    expect(detour.totalHops).toBeGreaterThan(4);
    for (const route of detour.routes) {
      expect(route.codes).not.toContain("RU");
      for (let i = 0; i < route.codes.length - 1; i++) {
        expect(COUNTRY_GEO[route.codes[i]].neighbors).toContain(route.codes[i + 1]);
      }
    }

    const blocked = findShortestBorderRoutes({
      startCode: "PT",
      endCode: "DE",
      excludeCodes: ["ES"],
    });
    expect(blocked.status).toBe("no-path");
    expect(blocked.suggestions?.some((s) => /excluded/i.test(s))).toBe(true);
  });

  it("supports required waypoint routing and flags dead-end cul-de-sac waypoints", () => {
    const viaCh = findShortestBorderRoutes({
      startCode: "FR",
      endCode: "DE",
      mustIncludeCodes: ["CH"],
    });
    expect(viaCh.status).toBe("found");
    expect(viaCh.totalHops).toBe(1);
    expect(viaCh.routes[0].codes).toEqual(["FR", "CH", "DE"]);

    const ptViaIt = findShortestBorderRoutes({
      startCode: "PT",
      endCode: "DE",
      mustIncludeCodes: ["IT"],
    });
    expect(ptViaIt.status).toBe("found");
    expect(ptViaIt.totalHops).toBe(4);
    for (const route of ptViaIt.routes) {
      expect(route.codes).toContain("IT");
      expect(new Set(route.codes).size).toBe(route.codes.length);
    }

    // Portugal only borders Spain, so no simple FR -> DE path can pass through PT
    const deadEnd = findShortestBorderRoutes({
      startCode: "FR",
      endCode: "DE",
      mustIncludeCodes: ["PT"],
    });
    expect(deadEnd.status).toBe("no-path");
    expect(deadEnd.suggestions?.some((s) => /Portugal/i.test(s))).toBe(true);
  });

  it("handles same-country, disconnected islands, separate landmasses, and invalid inputs", () => {
    const same = findShortestBorderRoutes({ startCode: "fr", endCode: "FR" });
    expect(same.status).toBe("same");
    expect(same.totalHops).toBe(0);

    const island = findShortestBorderRoutes({ startCode: "JP", endCode: "FR" });
    expect(island.status).toBe("no-path");
    expect(island.suggestions?.some((s) => /Japan/i.test(s))).toBe(true);

    // Separate landmasses: GB/IE and HT/DO are disconnected from mainland continents
    const channelGap = findShortestBorderRoutes({ startCode: "GB", endCode: "FR" });
    expect(channelGap.status).toBe("no-path");
    expect(channelGap.suggestions && channelGap.suggestions.length > 0).toBe(true);

    const hispaniolaGap = findShortestBorderRoutes({ startCode: "HT", endCode: "US" });
    expect(hispaniolaGap.status).toBe("no-path");

    // French Guiana links the Americas to France in Natural Earth; excluding FR disconnects US -> DE
    const americasToEuropeNoFr = findShortestBorderRoutes({
      startCode: "US",
      endCode: "DE",
      excludeCodes: ["FR"],
    });
    expect(americasToEuropeNoFr.status).toBe("no-path");

    expect(findShortestBorderRoutes({ startCode: "XX", endCode: "FR" }).status).toBe("invalid");
    expect(findShortestBorderRoutes({ startCode: "FR", endCode: "DE", excludeCodes: ["FR"] }).status).toBe("invalid");
    expect(
      findShortestBorderRoutes({ startCode: "FR", endCode: "DE", excludeCodes: ["CH"], mustIncludeCodes: ["CH"] }).status,
    ).toBe("invalid");
  });
});

describe("GeoGrid & Countryle multi-trait filter", () => {
  it("indexes all 197 countries with non-empty facets and exhaustive area tiers", () => {
    const all = filterCountriesByTraits({});
    expect(all.totalCountries).toBe(197);
    expect(all.matches).toHaveLength(197);
    expect(all.activeFilterCount).toBe(0);
    expect(ALL_CONTINENTS).toHaveLength(6);
    expect(ALL_REGIONS.length).toBeGreaterThan(15);
    expect(ALL_LANGUAGES.length).toBeGreaterThan(80);
    expect(AREA_TIERS).toHaveLength(5);

    const tierTotal = AREA_TIERS.reduce(
      (sum, tier) => sum + filterCountriesByTraits({ areaTier: tier.id }).matches.length,
      0,
    );
    expect(tierTotal).toBe(COUNTRY_ROWS.length);
    expect(getAreaTier(1)).toBe("micro");
    expect(getAreaTier(16_886_303)).toBe("giant");
  });

  it("filters landlocked Europe, island nations, and bordersCountry + language intersections accurately", () => {
    const landlockedEu = filterCountriesByTraits({ continent: "Europe", landlocked: true });
    expect(landlockedEu.activeFilterCount).toBe(2);
    expect(landlockedEu.matches).toHaveLength(15);
    const euCodes = landlockedEu.matches.map((m) => m.country.code);
    expect(euCodes).toContain("CH");
    expect(euCodes).toContain("AT");
    expect(euCodes).toContain("LI");
    expect(euCodes).toContain("VA");
    expect(euCodes).toContain("XK");
    expect(euCodes).not.toContain("FR");
    expect(euCodes).not.toContain("IS");

    const islands = filterCountriesByTraits({ island: true });
    expect(islands.matches).toHaveLength(39);
    expect(islands.matches.every((m) => m.country.island && m.neighborCount === 0)).toBe(true);
    expect(islands.matches.some((m) => m.country.code === "AU")).toBe(false);

    // Classic GeoGrid intersection: Speaks French + Borders Brazil => France (via French Guiana)
    const frBr = filterCountriesByTraits({ language: "French", bordersCountry: "BR" });
    expect(frBr.matches.map((m) => m.country.code)).toEqual(["FR"]);
  });

  it("intersects language, starting/ending letters, diacritics, neighbor counts, and sorting", () => {
    const spanishLandlocked = filterCountriesByTraits({ language: "spanish", landlocked: true });
    expect(spanishLandlocked.matches.map((m) => m.country.code)).toEqual(["BO", "PY"]);

    const sLandlocked = filterCountriesByTraits({ startsWith: "s", landlocked: true });
    expect(sLandlocked.matches.map((m) => m.country.code)).toEqual(["SM", "RS", "SK", "SS", "CH"]);

    // Diacritics and parenthetical suffix normalization
    expect(filterCountriesByTraits({ startsWith: "C" }).matches.some((m) => m.country.code === "CI")).toBe(true);
    expect(filterCountriesByTraits({ startsWith: "T", endsWith: "E" }).matches.some((m) => m.country.code === "TR")).toBe(true);
    expect(filterCountriesByTraits({ endsWith: "r" }).matches.some((m) => m.country.code === "MM")).toBe(true);

    const stans = filterCountriesByTraits({ endsWith: "stan" });
    expect(stans.matches.map((m) => m.country.code).sort()).toEqual(["AF", "KG", "KZ", "PK", "TJ", "TM", "UZ"]);

    const oneBorder = filterCountriesByTraits({ minNeighbors: 1, maxNeighbors: 1 });
    expect(oneBorder.matches).toHaveLength(17);
    expect(oneBorder.matches.every((m) => m.neighborCount === 1)).toBe(true);
    expect(oneBorder.matches.some((m) => m.country.code === "PT")).toBe(true);
    expect(oneBorder.matches.some((m) => m.country.code === "LS")).toBe(true);

    const largest = filterCountriesByTraits({ areaTier: "giant", sortBy: "area-desc" });
    expect(largest.matches[0].country.code).toBe("RU");
    expect(largest.matches[1].country.code).toBe("CA");

    const excluded = filterCountriesByTraits({ language: "Spanish", landlocked: true, excludeCodes: ["BO"] });
    expect(excluded.matches.map((m) => m.country.code)).toEqual(["PY"]);
  });
});
