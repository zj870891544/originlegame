import { countryByCode, isCountryCode } from "@/lib/countries";
import type { ChallengeClueInput, ChallengeDetail } from "./types";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PROTOCOL_URL_RE = /\b(?:https?:\/\/|ftp:\/\/|mailto:|www\.)\S+/i;
const BARE_DOMAIN_RE =
  /(?:^|[\s([{"'])([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|net|org|io|app|co|gg|me|tv|xyz|info|biz|ai|dev|site|online|ly|to|sh|uk|ca|au|de|fr|es|it|nl|br|in|jp|cn|ru))(?=$|[\s.,;:!?)\]}"'/])/i;
const INTL_PHONE_RE = /\+\d[\d\s().-]{6,18}\d/;
const FORMATTED_PHONE_RE =
  /(?<!\d)(?:\(\d{2,4}\)\s*\d{3,4}[-.\s]?\d{3,4}|\d{2,4}[-.]\d{3,4}[-.]\d{3,4}|\d{3}\s+\d{3,4}\s+\d{4})(?!\d)/;
const LONG_DIGITS_RE = /(?<!\d)\d{10,15}(?!\d)/;
const PROFANITY_RE =
  /\b(?:fuck(?:er|ers|ed|ing|s)?|bullshit(?:ting|ted|s)?|shit(?:ty|ting|ted|s|head)?|bitch(?:es|ing|y)?|asshole(?:s)?|bastard(?:s)?|cunt(?:s)?|dick(?:head|s)?|cocksucker(?:s)?|motherfucker(?:s)?|pussy|slut(?:s)?|whore(?:s)?|wanker(?:s)?|twat(?:s)?|nigger(?:s)?|nigga(?:s)?|faggot(?:s)?|fag(?:s)?|retard(?:ed|s)?|kike(?:s)?|spic(?:s)?|chink(?:s)?|wetback(?:s)?|tranny|porn(?:o|ography)?)\b/i;

export type ClientModerationIssue = "email" | "url" | "phone" | "profanity";

export interface ChallengeDraft {
  countryCode: string;
  creatorName: string;
  clues: ChallengeClueInput[];
}

export interface ChallengeValidationResult {
  valid: boolean;
  errors: string[];
  clueErrors: Record<number, string>;
  sanitized: ChallengeDraft | null;
}

/** Collapse control chars and runs of whitespace into clean single-line text. */
export function sanitizeChallengeText(value: string): string {
  return value
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
    .replace(/\p{Cc}+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Client-side mirror of Worker moderation policy (no imports from `src/lib/game-api/`). */
export function detectModerationIssue(text: string): ClientModerationIssue | null {
  if (EMAIL_RE.test(text)) return "email";
  if (PROTOCOL_URL_RE.test(text) || BARE_DOMAIN_RE.test(text)) return "url";
  if (INTL_PHONE_RE.test(text) || FORMATTED_PHONE_RE.test(text) || LONG_DIGITS_RE.test(text)) {
    return "phone";
  }
  if (PROFANITY_RE.test(text)) return "profanity";
  return null;
}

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

/** Check whether a clue accidentally reveals the country name or its capital. */
export function findCountryLeak(countryCode: string, text: string): string | null {
  const country = countryByCode(countryCode.trim().toUpperCase());
  if (!country) return null;

  const terms = new Set<string>();
  const add = (raw: string | null | undefined) => {
    if (!raw) return;
    const trimmed = raw.trim();
    if (trimmed.length >= 3) terms.add(trimmed);
  };

  add(country.name);
  const paren = country.name.match(/^(.+?)\s*\((.+?)\)$/);
  if (paren) {
    add(paren[1]);
    add(paren[2]);
  }
  if (country.capital) {
    add(country.capital);
    if (country.capital.endsWith(" City")) add(country.capital.slice(0, -5));
    if (country.capital.includes("D.C.")) add(country.capital.replace(/\s*D\.C\./, ""));
    if (country.capital.startsWith("City of ")) add(country.capital.slice(8));
  }

  const normalized = normalizeForMatch(text);
  for (const term of terms) {
    const normTerm = normalizeForMatch(term);
    if (!normTerm) continue;
    const re = new RegExp(`(?<![a-z0-9])${escapeRegExp(normTerm)}(?![a-z0-9])`, "i");
    if (re.test(normalized)) {
      // Avoid false positive on English word "male" for Maldives capital "Malé" unless accented/capitalized.
      if (
        country.code === "MV" &&
        normTerm === "male" &&
        !text.toLowerCase().includes("malé") &&
        !/\bMale\b/.test(text)
      ) {
        continue;
      }
      return term;
    }
  }
  return null;
}

/** Validate a UGC friend challenge draft before posting to D1 or encoding in `#c=`. */
export function validateChallengeDraft(draft: ChallengeDraft): ChallengeValidationResult {
  const errors: string[] = [];
  const clueErrors: Record<number, string> = {};

  const code = draft.countryCode.trim().toUpperCase();
  if (!isCountryCode(code)) {
    errors.push("Pick a valid country from the 197-country list.");
  }

  const creatorName = sanitizeChallengeText(draft.creatorName);
  if (creatorName.length < 1 || creatorName.length > 40) {
    errors.push("Enter a creator nickname between 1 and 40 characters.");
  } else {
    const mod = detectModerationIssue(creatorName);
    if (mod) {
      errors.push(`Creator nickname cannot contain ${mod === "profanity" ? "profanity" : `a ${mod}`}.`);
    }
  }

  if (draft.clues.length < 5 || draft.clues.length > 8) {
    errors.push("Include between 5 and 8 clues.");
  }

  const sanitizedClues: ChallengeClueInput[] = [];
  draft.clues.forEach((rawClue, index) => {
    const label = sanitizeChallengeText(rawClue.label);
    const text = sanitizeChallengeText(rawClue.text);
    sanitizedClues.push({ label, text });

    if (label.length < 1 || label.length > 40) {
      clueErrors[index] = "Clue title must be 1–40 characters.";
      return;
    }
    if (text.length < 3 || text.length > 220) {
      clueErrors[index] = "Clue text must be 3–220 characters.";
      return;
    }
    const modLabel = detectModerationIssue(label);
    if (modLabel) {
      clueErrors[index] = `Clue title cannot contain ${modLabel === "profanity" ? "profanity" : `a ${modLabel}`}.`;
      return;
    }
    const modText = detectModerationIssue(text);
    if (modText) {
      clueErrors[index] = `Clue cannot contain ${modText === "profanity" ? "profanity" : `a ${modText}`}.`;
      return;
    }
    if (isCountryCode(code)) {
      const leak = findCountryLeak(code, `${label} ${text}`);
      if (leak) {
        clueErrors[index] = `Careful — clue mentions "${leak}", which gives away the answer!`;
      }
    }
  });

  const clueErrorCount = Object.keys(clueErrors).length;
  if (clueErrorCount > 0) {
    errors.push(
      `Fix ${clueErrorCount} ${clueErrorCount === 1 ? "clue" : "clues"} highlighted below.`,
    );
  }

  const valid = errors.length === 0 && clueErrorCount === 0;
  return {
    valid,
    errors,
    clueErrors,
    sanitized: valid
      ? {
          countryCode: code,
          creatorName,
          clues: sanitizedClues,
        }
      : null,
  };
}

interface EncodedChallengePayload {
  v: 1;
  cc: string;
  by: string;
  cl: [string, string][];
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(token: string): Uint8Array | null {
  const clean = token.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(clean)) return null;
  const padded = clean.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (clean.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/** Encode a validated friend challenge into a compact UTF-8 base64url token for `#c=...`. */
export function encodeChallengeHash(draft: ChallengeDraft): string {
  const payload: EncodedChallengePayload = {
    v: 1,
    cc: draft.countryCode.trim().toUpperCase(),
    by: sanitizeChallengeText(draft.creatorName),
    cl: draft.clues.map((clue) => [
      sanitizeChallengeText(clue.label),
      sanitizeChallengeText(clue.text),
    ]),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return bytesToBase64Url(bytes);
}

/** Decode a `#c=...` URL hash or raw base64url token into a validated ChallengeDetail. */
export function decodeChallengeHash(hashOrToken: string): ChallengeDetail | null {
  const raw = hashOrToken.trim();
  if (!raw) return null;

  let token = raw;
  if (token.startsWith("#")) token = token.slice(1);
  if (token.startsWith("c=")) token = token.slice(2);
  else if (token.includes("c=")) {
    const params = new URLSearchParams(token);
    token = params.get("c") ?? "";
  }
  if (!token || token.length > 6_000) return null;

  const bytes = base64UrlToBytes(token);
  if (!bytes) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) return null;
  const record = parsed as Partial<EncodedChallengePayload>;
  if (record.v !== 1 || typeof record.cc !== "string" || typeof record.by !== "string") {
    return null;
  }
  if (!Array.isArray(record.cl) || record.cl.length < 5 || record.cl.length > 8) {
    return null;
  }

  const clues: ChallengeClueInput[] = [];
  for (const item of record.cl) {
    if (!Array.isArray(item) || item.length !== 2) return null;
    if (typeof item[0] !== "string" || typeof item[1] !== "string") return null;
    clues.push({
      label: sanitizeChallengeText(item[0]),
      text: sanitizeChallengeText(item[1]),
    });
  }

  const code = record.cc.trim().toUpperCase();
  const creatorName = sanitizeChallengeText(record.by);
  if (!isCountryCode(code)) return null;
  if (creatorName.length < 1 || creatorName.length > 40) return null;
  if (detectModerationIssue(creatorName)) return null;

  for (const clue of clues) {
    if (clue.label.length < 1 || clue.label.length > 40) return null;
    if (clue.text.length < 3 || clue.text.length > 220) return null;
    if (detectModerationIssue(clue.label) || detectModerationIssue(clue.text)) return null;
  }

  return {
    id: "custom",
    countryCode: code,
    creatorName,
    clues,
    plays: 0,
    solves: 0,
    avgScore: 0,
    createdAt: "",
    source: "hash",
  };
}
