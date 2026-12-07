import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO } from "@/data/country-geo";
import {
  bearingDegrees,
  compassDirection,
  countryByCode,
  countryBySlug,
  countryGeo,
  isDirectionCompatible,
} from "@/lib/countries";
import { getModelDistanceKm } from "@/lib/solver";
import {
  EXPECTED_CATEGORIES,
  EXTRA_FORBIDDEN_TERMS,
  type CountryDossier,
} from "../scripts/build-dossiers";

const REPO_ROOT = resolve(import.meta.dirname, "..");

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘ʼ`]/g, "'")
    .toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function forbiddenTermsFor(code: string, name: string, capital: string | null): string[] {
  const terms = new Set<string>();
  const add = (raw: string | null | undefined) => {
    if (!raw) return;
    const trimmed = raw.trim();
    if (trimmed.length >= 2) terms.add(trimmed);
  };
  add(name);
  const paren = name.match(/^(.+?)\s*\((.+?)\)$/);
  if (paren) {
    add(paren[1]);
    add(paren[2]);
  }
  if (capital) {
    add(capital);
    if (capital.endsWith(" City")) add(capital.slice(0, -5));
    if (capital.includes("D.C.")) add(capital.replace(/\s*D\.C\./, ""));
    if (capital.startsWith("City of ")) add(capital.slice(8));
  }
  for (const extra of EXTRA_FORBIDDEN_TERMS[code] ?? []) {
    add(extra);
  }
  return [...terms];
}

function findSpoiler(code: string, text: string, forbidden: readonly string[]): string | null {
  const normText = normalizeText(text);
  for (const term of forbidden) {
    const normTerm = normalizeText(term);
    if (!normTerm) continue;
    const pattern = new RegExp(`(?<![a-z0-9])${escapeRegExp(normTerm)}(?![a-z0-9])`, "i");
    if (pattern.test(normText)) {
      if (code === "MV" && normTerm === "male" && !text.toLowerCase().includes("malé") && !/\bMale\b/.test(text)) {
        continue;
      }
      return term;
    }
  }
  return null;
}

describe("upgraded countries catalog & geo helpers", () => {
  it("fixes Malawi landlocked flag and provides unique valid slugs and island flags for all 197 countries", () => {
    expect(COUNTRY_ROWS).toHaveLength(197);
    expect(countryByCode("MW")?.landlocked).toBe(true);

    const slugs = new Set<string>();
    for (const country of COUNTRY_ROWS) {
      expect(country.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(slugs.has(country.slug), `duplicate slug ${country.slug}`).toBe(false);
      slugs.add(country.slug);
      expect(countryBySlug(country.slug)?.code).toBe(country.code);
      if (country.island) {
        expect(country.landlocked, `${country.code} cannot be both island and landlocked`).toBe(false);
        expect(countryGeo(country.code)?.neighbors, `${country.code} island should have no land borders`).toEqual([]);
      }
    }

    expect(countryBySlug("united-states")?.code).toBe("US");
    expect(countryBySlug("cote-divoire")?.code).toBe("CI");
    expect(countryBySlug("sri-lanka")?.code).toBe("LK");
    expect(countryBySlug("south-korea")?.code).toBe("KR");
    expect(countryBySlug("czechia")?.code).toBe("CZ");
    expect(countryBySlug("  JAPAN ")?.code).toBe("JP");
    expect(countryBySlug("not-a-country")).toBeUndefined();

    expect(countryByCode("JP")?.island).toBe(true);
    expect(countryByCode("IS")?.island).toBe(true);
    expect(countryByCode("NZ")?.island).toBe(true);
    expect(countryByCode("MG")?.island).toBe(true);
    expect(countryByCode("AU")?.island).toBe(false);
    expect(countryByCode("FR")?.island).toBe(false);
    expect(countryByCode("CH")?.island).toBe(false);
  });

  it("provides full 197-country geometry with symmetric neighbor parity against solver distances", () => {
    const codes = COUNTRY_ROWS.map((c) => c.code);
    expect(Object.keys(COUNTRY_GEO).sort()).toEqual([...codes].sort());

    for (const code of codes) {
      const geo = countryGeo(code);
      expect(geo, code).toBeDefined();
      expect(geo!.code).toBe(code);
      expect(geo!.lat).toBeGreaterThanOrEqual(-90);
      expect(geo!.lat).toBeLessThanOrEqual(90);
      expect(geo!.lng).toBeGreaterThanOrEqual(-180);
      expect(geo!.lng).toBeLessThanOrEqual(180);
      expect(Number.isInteger(geo!.areaKm2) && geo!.areaKm2 >= 1, `${code} areaKm2`).toBe(true);

      const expectedNeighbors = codes
        .filter((other) => other !== code && getModelDistanceKm(code, other) === 0)
        .sort();
      expect(geo!.neighbors, `${code} neighbors`).toEqual(expectedNeighbors);
    }
  });

  it("computes accurate spherical bearings, compass directions, and direction compatibility", () => {
    expect(bearingDegrees("FR", "FR")).toBeNull();
    expect(bearingDegrees("XX", "FR")).toBeNull();
    expect(compassDirection("FR", "FR")).toBeNull();

    expect(compassDirection("US", "CA")).toBe("N");
    expect(compassDirection("US", "MX")).toBe("S");
    expect(compassDirection("FR", "DE")).toBe("NE");
    expect(compassDirection("FR", "ES")).toBe("SW");
    expect(compassDirection("GB", "IS")).toBe("NW");
    expect(compassDirection("JP", "AU")).toBe("S");

    const degFrDe = bearingDegrees("FR", "DE")!;
    expect(degFrDe).toBeGreaterThanOrEqual(0);
    expect(degFrDe).toBeLessThan(360);

    expect(isDirectionCompatible(0, "N")).toBe(true);
    expect(isDirectionCompatible(355, "N")).toBe(true);
    expect(isDirectionCompatible(-10, "N")).toBe(true);
    expect(isDirectionCompatible(45, "N")).toBe(true);
    expect(isDirectionCompatible(46, "N")).toBe(false);
    expect(isDirectionCompatible(315, "N")).toBe(true);
    expect(isDirectionCompatible(314, "N")).toBe(false);
    expect(isDirectionCompatible(180, "N")).toBe(false);
    expect(isDirectionCompatible(90, "E", 22.5)).toBe(true);
    expect(isDirectionCompatible(113, "E", 22.5)).toBe(false);
    expect(isDirectionCompatible(Number.NaN, "N")).toBe(false);
  });
});

describe("public/data/silhouettes.json", () => {
  it("contains valid normalized SVG paths for all 197 countries within size budget", () => {
    const raw = readFileSync(resolve(REPO_ROOT, "public/data/silhouettes.json"), "utf8");
    const silhouettes = JSON.parse(raw) as Record<string, { vb: string; d: string }>;
    const codes = COUNTRY_ROWS.map((c) => c.code);

    expect(Object.keys(silhouettes).sort()).toEqual([...codes].sort());
    expect(Buffer.byteLength(raw)).toBeLessThan(450_000);

    for (const code of codes) {
      const entry = silhouettes[code];
      expect(entry.vb, `${code} vb`).toBe("0 0 100 100");
      expect(entry.d.length, `${code} d non-empty`).toBeGreaterThan(10);
      expect(entry.d.startsWith("M"), `${code} d starts with M`).toBe(true);
      expect(entry.d.endsWith("Z"), `${code} d ends with Z`).toBe(true);
      expect(entry.d, `${code} d valid path chars`).toMatch(/^[MLZ0-9., -]+$/);
    }
  });
});

describe("public/data/dossiers.json", () => {
  it("covers all 197 countries with 8 ordered categories and zero country/capital spoilers", () => {
    const raw = readFileSync(resolve(REPO_ROOT, "public/data/dossiers.json"), "utf8");
    const dossiers = JSON.parse(raw) as Record<string, CountryDossier>;
    const codes = COUNTRY_ROWS.map((c) => c.code);

    expect(Object.keys(dossiers).sort()).toEqual([...codes].sort());

    const spoilers: string[] = [];
    for (const country of COUNTRY_ROWS) {
      const dossier = dossiers[country.code];
      expect(dossier, country.code).toBeDefined();
      expect(dossier.code).toBe(country.code);
      expect(dossier.persona.trim().length, `${country.code} persona`).toBeGreaterThanOrEqual(4);
      expect(dossier.foodClue.trim().length, `${country.code} foodClue`).toBeGreaterThanOrEqual(15);
      expect(dossier.languageClue.trim().length, `${country.code} languageClue`).toBeGreaterThanOrEqual(15);
      expect(dossier.clues, `${country.code} clues length`).toHaveLength(8);
      expect(dossier.clues.map((c) => c.category), `${country.code} categories`).toEqual([...EXPECTED_CATEGORIES]);
      expect(dossier.clues[7].category).toBe("outline");

      const forbidden = forbiddenTermsFor(country.code, country.name, country.capital);
      const fields: Array<[string, string]> = [
        ["persona", dossier.persona],
        ["foodClue", dossier.foodClue],
        ["languageClue", dossier.languageClue],
      ];
      dossier.clues.forEach((clue, idx) => {
        expect(clue.label.trim().length, `${country.code} clue[${idx}].label`).toBeGreaterThan(0);
        expect(clue.text.trim().length, `${country.code} clue[${idx}].text`).toBeGreaterThanOrEqual(15);
        fields.push([`clues[${idx}].label`, clue.label]);
        fields.push([`clues[${idx}].text`, clue.text]);
      });

      for (const [field, value] of fields) {
        const hit = findSpoiler(country.code, value, forbidden);
        if (hit) spoilers.push(`${country.code} (${country.name}) ${field}: matched "${hit}" in "${value}"`);
      }
    }

    expect(spoilers, spoilers.join("\n")).toEqual([]);
  });
});

describe("public/_headers", () => {
  it("configures immutable cache headers for /data/*", () => {
    const headers = readFileSync(resolve(REPO_ROOT, "public/_headers"), "utf8");
    expect(headers).toMatch(/\/data\/\*\s*\n\s*Cache-Control:\s*public,\s*max-age=31536000,\s*immutable/);
  });
});
