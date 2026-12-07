/**
 * Compiles and validates the 197 original cultural dossiers from regional shards
 * under scripts/dossiers/*.json into public/data/dossiers.json.
 *
 *   npx tsx scripts/build-dossiers.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { COUNTRY_ROWS } from "../src/data/countries";

export type DossierCategory =
  | "greeting"
  | "kitchen"
  | "custom"
  | "landscape"
  | "economy"
  | "festival"
  | "geography"
  | "outline";

export interface DossierClue {
  category: DossierCategory;
  label: string;
  text: string;
}

export interface CountryDossier {
  code: string;
  persona: string;
  clues: DossierClue[];
  foodClue: string;
  languageClue: string;
}

export const EXPECTED_CATEGORIES: readonly DossierCategory[] = [
  "greeting",
  "kitchen",
  "custom",
  "landscape",
  "economy",
  "festival",
  "geography",
  "outline",
];

/** Extra spoiler aliases (short names, alternate spellings, de facto capitals) per country. */
export const EXTRA_FORBIDDEN_TERMS: Record<string, readonly string[]> = {
  AE: ["UAE", "Emirates", "Emirati"],
  AG: ["Antigua", "Barbuda"],
  AR: ["Argentine", "Argentinian"],
  AT: ["Austrian"],
  AU: ["Australian"],
  BA: ["Bosnia", "Herzegovina"],
  BE: ["Belgian"],
  BJ: ["Cotonou"],
  BO: ["La Paz", "Bolivian"],
  BR: ["Brazilian"],
  CA: ["Canadian"],
  CD: ["Congo", "Congolese", "Zaire"],
  CG: ["Congo", "Congolese"],
  CH: ["Swiss"],
  CI: ["Ivory Coast", "Cote d'Ivoire", "Ivorian", "Abidjan"],
  CL: ["Chilean"],
  CN: ["Chinese"],
  CO: ["Colombian"],
  CV: ["Cabo Verde"],
  CZ: ["Czech Republic", "Czech"],
  DE: ["German"],
  DK: ["Danish"],
  DM: ["Dominican"],
  DO: ["Dominican"],
  EG: ["Egyptian"],
  ES: ["Spanish"],
  ET: ["Ethiopian"],
  FI: ["Finnish"],
  FM: ["Micronesian"],
  FR: ["French"],
  GB: ["Britain", "British", "UK", "England", "Scotland", "Wales"],
  GH: ["Ghanaian"],
  GN: ["Guinea", "Guinean"],
  GQ: ["Guinea"],
  GR: ["Greek"],
  GW: ["Guinea"],
  HU: ["Hungarian"],
  ID: ["Indonesian"],
  IE: ["Irish"],
  IL: ["Israeli", "Jerusalem", "Tel Aviv"],
  IN: ["Indian", "Delhi"],
  IR: ["Iranian", "Persia", "Persian"],
  IS: ["Icelandic"],
  IT: ["Italian"],
  JP: ["Japanese"],
  KE: ["Kenyan"],
  KI: ["Tarawa"],
  KN: ["Kitts", "Nevis"],
  KP: ["Korea", "Korean"],
  KR: ["Korea", "Korean"],
  KW: ["Kuwait"],
  LC: ["St. Lucia", "Saint Lucia"],
  LK: ["Ceylon", "Kotte"],
  MA: ["Moroccan"],
  MH: ["Marshall"],
  MK: ["Macedonia", "Macedonian"],
  MM: ["Myanmar", "Burma", "Burmese", "Yangon", "Rangoon"],
  MN: ["Mongolian", "Ulaanbaatar"],
  MX: ["Mexican"],
  MY: ["Malaysian", "Putrajaya"],
  NG: ["Nigerian"],
  NL: ["Holland", "Dutch", "The Hague"],
  NO: ["Norwegian"],
  NZ: ["Aotearoa"],
  PA: ["Panama", "Panamanian"],
  PE: ["Peruvian"],
  PG: ["Papua", "New Guinea"],
  PH: ["Filipino", "Philippine"],
  PK: ["Pakistani"],
  PL: ["Polish"],
  PS: ["Palestinian", "Jerusalem", "Ramallah", "Gaza"],
  PT: ["Portuguese"],
  RO: ["Romanian"],
  RU: ["Russian"],
  SA: ["Saudi"],
  SB: ["Solomon"],
  SD: ["Sudan", "Sudanese"],
  SE: ["Swedish"],
  SM: ["San Marino"],
  SS: ["Sudan", "Sudanese"],
  ST: ["Sao Tome", "Principe"],
  SZ: ["Swaziland", "Swazi", "Mbabane"],
  TH: ["Thai", "Siam"],
  TL: ["East Timor", "Timor", "Timorese"],
  TR: ["Turkey", "Turkish", "Turkiye"],
  TT: ["Trinidad", "Tobago"],
  TW: ["Taiwanese", "Formosa"],
  TZ: ["Dar es Salaam"],
  UA: ["Ukrainian", "Kiev"],
  US: ["America", "American", "Americans", "USA", "Washington"],
  VA: ["Vatican", "Holy See"],
  VC: ["St. Vincent", "Saint Vincent", "Grenadines"],
  VN: ["Vietnamese"],
  WS: ["Samoan"],
  ZA: ["Cape Town", "Bloemfontein"],
};

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘ʼ`]/g, "'")
    .toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildForbiddenTerms(code: string, name: string, capital: string | null): string[] {
  const terms = new Set<string>();
  const add = (raw: string | null | undefined) => {
    if (!raw) return;
    const trimmed = raw.trim();
    if (trimmed.length >= 2) terms.add(trimmed);
  };

  add(name);
  // Strip parenthetical variants, e.g. "Myanmar (Burma)" -> "Myanmar" and "Burma"
  const parenMatch = name.match(/^(.+?)\s*\((.+?)\)$/);
  if (parenMatch) {
    add(parenMatch[1]);
    add(parenMatch[2]);
  }
  if (capital) {
    add(capital);
    // Also forbid base city when capital ends with " City" or has "D.C."
    if (capital.endsWith(" City")) add(capital.slice(0, -5));
    if (capital.includes("D.C.")) add(capital.replace(/\s*D\.C\./, ""));
    if (capital.startsWith("City of ")) add(capital.slice(8));
  }
  for (const extra of EXTRA_FORBIDDEN_TERMS[code] ?? []) {
    add(extra);
  }
  return [...terms];
}

function findSpoilerTerm(text: string, forbidden: readonly string[], code: string): string | null {
  const normText = normalizeForMatch(text);
  for (const term of forbidden) {
    // Special case: "Malé" (MV) normalized becomes "male", which could collide with English word "male".
    // Still check exact accented "malé" case-insensitively AND also reject normalized "male" as word boundary.
    const normTerm = normalizeForMatch(term);
    if (!normTerm) continue;
    const pattern = new RegExp(`(?<![a-z0-9])${escapeRegExp(normTerm)}(?![a-z0-9])`, "i");
    if (pattern.test(normText)) {
      if (code === "MV" && normTerm === "male" && !text.toLowerCase().includes("malé")) {
        // Double-check if the raw text literally wrote capitalized "Male" (capital city without accent)
        if (!/\bMale\b/.test(text)) continue;
      }
      return term;
    }
  }
  return null;
}

const SHARD_FILES = [
  "scripts/dossiers/africa.json",
  "scripts/dossiers/asia.json",
  "scripts/dossiers/europe.json",
  "scripts/dossiers/americas-oceania.json",
];

function main() {
  const repo = resolve(import.meta.dirname, "..");
  const byCode = new Map<string, CountryDossier>();
  const errors: string[] = [];

  for (const relPath of SHARD_FILES) {
    const absPath = resolve(repo, relPath);
    const items = JSON.parse(readFileSync(absPath, "utf8")) as CountryDossier[];
    if (!Array.isArray(items)) {
      throw new Error(`${relPath} must contain a JSON array`);
    }
    for (const item of items) {
      if (!item || typeof item.code !== "string") {
        errors.push(`${relPath}: entry missing code`);
        continue;
      }
      if (byCode.has(item.code)) {
        errors.push(`Duplicate dossier code ${item.code}`);
        continue;
      }
      byCode.set(item.code, item);
    }
  }

  const ordered: Record<string, CountryDossier> = {};
  for (const country of COUNTRY_ROWS) {
    const dossier = byCode.get(country.code);
    if (!dossier) {
      errors.push(`Missing dossier for ${country.code} (${country.name})`);
      continue;
    }
    if (typeof dossier.persona !== "string" || dossier.persona.trim().length < 4) {
      errors.push(`${country.code}: invalid persona`);
    }
    if (typeof dossier.foodClue !== "string" || dossier.foodClue.trim().length < 15) {
      errors.push(`${country.code}: invalid foodClue`);
    }
    if (typeof dossier.languageClue !== "string" || dossier.languageClue.trim().length < 15) {
      errors.push(`${country.code}: invalid languageClue`);
    }
    if (!Array.isArray(dossier.clues) || dossier.clues.length !== 8) {
      errors.push(`${country.code}: expected 8 clues, got ${Array.isArray(dossier.clues) ? dossier.clues.length : "non-array"}`);
      continue;
    }

    const forbidden = buildForbiddenTerms(country.code, country.name, country.capital);
    const checkField = (field: string, text: string) => {
      const hit = findSpoilerTerm(text, forbidden, country.code);
      if (hit) errors.push(`${country.code} (${country.name}) SPOILER in ${field}: matched "${hit}" -> "${text}"`);
    };

    checkField("persona", dossier.persona);
    checkField("foodClue", dossier.foodClue);
    checkField("languageClue", dossier.languageClue);

    const cleanedClues: DossierClue[] = [];
    for (let i = 0; i < 8; i++) {
      const clue = dossier.clues[i];
      const expectedCat = EXPECTED_CATEGORIES[i];
      if (!clue || clue.category !== expectedCat) {
        errors.push(`${country.code}: clue[${i}] expected category "${expectedCat}", got "${clue?.category}"`);
        continue;
      }
      if (typeof clue.label !== "string" || !clue.label.trim()) {
        errors.push(`${country.code}: clue[${i}] empty label`);
      }
      if (typeof clue.text !== "string" || clue.text.trim().length < 15) {
        errors.push(`${country.code}: clue[${i}] text too short`);
      }
      checkField(`clues[${i}].label`, clue.label);
      checkField(`clues[${i}].text`, clue.text);
      cleanedClues.push({
        category: expectedCat,
        label: clue.label.trim(),
        text: clue.text.trim(),
      });
    }

    ordered[country.code] = {
      code: country.code,
      persona: dossier.persona.trim(),
      clues: cleanedClues,
      foodClue: dossier.foodClue.trim(),
      languageClue: dossier.languageClue.trim(),
    };
  }

  for (const code of byCode.keys()) {
    if (!ordered[code]) {
      errors.push(`Unknown extra country code in shards: ${code}`);
    }
  }

  if (errors.length > 0) {
    console.error(`Dossier validation failed with ${errors.length} issue(s):`);
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  const outDir = resolve(repo, "public/data");
  mkdirSync(outDir, { recursive: true });
  const outPath = resolve(outDir, "dossiers.json");
  const payload = JSON.stringify(ordered);
  writeFileSync(outPath, payload);
  console.log(`Wrote ${outPath}: ${Object.keys(ordered).length} countries, ${Buffer.byteLength(payload)} bytes`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
