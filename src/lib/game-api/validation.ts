import { z } from "zod";

/**
 * Self-contained validation and content moderation for the Worker Game API.
 *
 * Intentionally imports nothing from `src/lib/*` or `src/data/*` so `worker/index.ts`
 * shares zero modules with the Next.js App Router bundle (vinext 1.1 constraint).
 */

export const GAME_MODES = ["daily", "border-hop", "grid", "food", "language", "silhouette"] as const;
export type GameMode = (typeof GAME_MODES)[number];

/** The 197 ISO 3166-1 alpha-2 codes supported by Originle (UN states + PS, TW, XK, VA). */
export const VALID_COUNTRY_CODES: ReadonlySet<string> = new Set(
  (
    "AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW PS TW XK"
  ).split(" "),
);

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const COUNTRY_CODE_RE = /^[A-Z]{2}$/;
const CHALLENGE_ID_RE = /^[a-z0-9]{6,16}$/;

/** True for a real calendar date written as YYYY-MM-DD (rejects e.g. 2026-02-30). */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/** Collapse control characters and runs of whitespace into clean single-line text. */
export function sanitizeText(value: string): string {
  return value
    // Strip zero-width & bidirectional control chars that can hide blocked text.
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
    // Replace control characters (including newlines and tabs) with spaces.
    .replace(/\p{Cc}+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PROTOCOL_URL_RE = /\b(?:https?:\/\/|ftp:\/\/|mailto:|www\.)\S+/i;
const BARE_DOMAIN_RE =
  /(?:^|[\s([{"'])([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|net|org|io|app|co|gg|me|tv|xyz|info|biz|ai|dev|site|online|ly|to|sh|uk|ca|au|de|fr|es|it|nl|br|in|jp|cn|ru))(?=$|[\s.,;:!?)\]}"'/])/i;
const INTL_PHONE_RE = /\+\d[\d\s().-]{6,18}\d/;
const FORMATTED_PHONE_RE = /(?<!\d)(?:\(\d{2,4}\)\s*\d{3,4}[-.\s]?\d{3,4}|\d{2,4}[-.]\d{3,4}[-.]\d{3,4}|\d{3}\s+\d{3,4}\s+\d{4})(?!\d)/;
const LONG_DIGITS_RE = /(?<!\d)\d{10,15}(?!\d)/;

// Whole-word boundaries avoid false positives on valid geography words (Niger, Nigeria, Montenegro, Bangkok, etc.).
const PROFANITY_RE =
  /\b(?:fuck(?:er|ers|ed|ing|s)?|bullshit(?:ting|ted|s)?|shit(?:ty|ting|ted|s|head)?|bitch(?:es|ing|y)?|asshole(?:s)?|bastard(?:s)?|cunt(?:s)?|dick(?:head|s)?|cocksucker(?:s)?|motherfucker(?:s)?|pussy|slut(?:s)?|whore(?:s)?|wanker(?:s)?|twat(?:s)?|nigger(?:s)?|nigga(?:s)?|faggot(?:s)?|fag(?:s)?|retard(?:ed|s)?|kike(?:s)?|spic(?:s)?|chink(?:s)?|wetback(?:s)?|tranny|porn(?:o|ography)?)\b/i;

export type ModerationRejection = "email" | "url" | "phone" | "profanity";

/** Returns the first moderation policy violated by text, or null if acceptable. */
export function checkModeration(text: string): ModerationRejection | null {
  if (EMAIL_RE.test(text)) return "email";
  if (PROTOCOL_URL_RE.test(text) || BARE_DOMAIN_RE.test(text)) return "url";
  if (INTL_PHONE_RE.test(text) || FORMATTED_PHONE_RE.test(text) || LONG_DIGITS_RE.test(text)) return "phone";
  if (PROFANITY_RE.test(text)) return "profanity";
  return null;
}

function moderatedString(min: number, max: number, fieldName: string) {
  return z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(min, `${fieldName} must be at least ${min} characters`)
        .max(max, `${fieldName} must be at most ${max} characters`),
    )
    .superRefine((val, ctx) => {
      const reason = checkModeration(val);
      if (reason) {
        ctx.addIssue({
          code: "custom",
          message: `${fieldName} cannot contain ${reason === "profanity" ? "profanity" : `a ${reason}`}`,
        });
      }
    });
}

export const gameModeSchema = z.enum(GAME_MODES);
export const gameDateSchema = z
  .string()
  .regex(ISO_DATE_RE, "Date must be YYYY-MM-DD")
  .refine(isValidIsoDate, "Date must be a valid calendar date");

export const countryCodeSchema = z
  .string()
  .regex(COUNTRY_CODE_RE, "Country code must be 2 uppercase letters")
  .refine((code) => VALID_COUNTRY_CODES.has(code), "Unknown country code");

export const scoreSchema = z.number().int().min(0).max(10_000);
export const solvedClueSchema = z.number().int().min(0).max(8);
export const challengeIdSchema = z.string().regex(CHALLENGE_ID_RE, "Invalid challenge ID");

export const postStatsSchema = z.object({
  mode: gameModeSchema,
  gameDate: gameDateSchema,
  score: scoreSchema,
  solvedClue: solvedClueSchema,
});
export type PostStatsInput = z.infer<typeof postStatsSchema>;

export const gridPickSchema = z.object({
  cellIndex: z.number().int().min(0).max(8),
  countryCode: countryCodeSchema,
});

export const postGridRaritySchema = z.object({
  gameDate: gameDateSchema,
  picks: z
    .array(gridPickSchema)
    .min(1, "At least one pick is required")
    .max(9, "At most 9 picks are allowed")
    .refine(
      (picks) => new Set(picks.map((pick) => pick.cellIndex)).size === picks.length,
      "Each cellIndex must be unique",
    ),
});
export type PostGridRarityInput = z.infer<typeof postGridRaritySchema>;

export const challengeClueSchema = z.object({
  label: moderatedString(1, 40, "Clue label"),
  text: moderatedString(3, 220, "Clue text"),
});
export type ChallengeClue = z.infer<typeof challengeClueSchema>;

export const postChallengeSchema = z.object({
  countryCode: countryCodeSchema,
  creatorName: moderatedString(1, 40, "Creator name"),
  clues: z
    .array(challengeClueSchema)
    .min(5, "At least 5 clues are required")
    .max(8, "At most 8 clues are allowed"),
});
export type PostChallengeInput = z.infer<typeof postChallengeSchema>;

export const postChallengeResultSchema = z.object({
  solved: z.boolean(),
  score: scoreSchema,
});
export type PostChallengeResultInput = z.infer<typeof postChallengeResultSchema>;

/** Parse an optional `?score=` integer query param in 0..10000. */
export function parseOptionalScoreParam(raw: string | null): { ok: true; value: number | undefined } | { ok: false; error: string } {
  if (raw === null || raw === "") return { ok: true, value: undefined };
  if (!/^\d{1,5}$/.test(raw)) return { ok: false, error: "score must be an integer between 0 and 10000" };
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 10_000) {
    return { ok: false, error: "score must be an integer between 0 and 10000" };
  }
  return { ok: true, value: parsed };
}

/** Round a 0..10000 score to the nearest 500-point bucket. */
export function scoreToBucket(score: number): number {
  return Math.min(10_000, Math.max(0, Math.round(score / 500) * 500));
}
