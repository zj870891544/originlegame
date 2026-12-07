import type { CompassDirection } from "@/lib/countries";

/** Clue categories in `public/data/dossiers.json`, ordered from cultural to map shape. */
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

export type DossiersMap = Record<string, CountryDossier>;

export interface SilhouetteEntry {
  vb: string;
  d: string;
}

export type SilhouettesMap = Record<string, SilhouetteEntry>;

/** Modes tracked by the Worker `/api/game/stats` endpoint. */
export type ApiGameMode = "daily" | "border-hop" | "grid" | "food" | "language" | "silhouette";

/** Playable modes handled by the Passport Dossier engine. */
export type DossierPlayMode = "daily" | "unlimited" | "food" | "language" | "silhouette";

/** A clue presented inside the playable Passport Dossier UI (standard or custom challenge). */
export interface PlayableClue {
  id: string;
  category: DossierCategory | "custom-clue" | "food-lead" | "language-lead" | "silhouette-lead";
  label: string;
  text: string;
  showSilhouette?: boolean;
}

export type HeatTier = "neighbor" | "scorching" | "hot" | "warm" | "cool" | "cold";

export interface HeatInfo {
  tier: HeatTier;
  label: string;
  emoji: string;
}

export interface DossierGuess {
  code: string;
  name: string;
  flag: string;
  correct: boolean;
  distanceKm: number;
  direction: CompassDirection | null;
  heat: HeatInfo;
}

export type DossierStatus = "playing" | "won" | "lost" | "gave-up";

export interface DossierGameState {
  mode: DossierPlayMode | "challenge";
  targetCode: string;
  totalClues: number;
  gameDate?: string;
  puzzleNumber?: number;
  revealedCount: number;
  guesses: DossierGuess[];
  status: DossierStatus;
  score: number;
  potentialScore: number;
  solvedOnClue: number | null;
  closestKm: number | null;
}

export type BonusRoundKind = "capital" | "region" | "flag" | "neighbor";

export interface BonusOption {
  id: string;
  label: string;
  sublabel?: string;
  flag?: string;
  countryCode?: string;
  isCorrect: boolean;
}

export interface BonusQuestion {
  id: string;
  kind: BonusRoundKind;
  title: string;
  prompt: string;
  options: BonusOption[];
  explanation: string;
}

export interface DailyStatsResponse {
  mode: ApiGameMode;
  gameDate: string;
  totalPlays: number;
  avgScore: number;
  buckets: Record<string, number>;
  solvedByClue: Record<string, number>;
  percentile: number | null;
  beatsPercent: number | null;
  topPercent: number | null;
}

export interface GridRarityResponse {
  gameDate: string;
  cellTotals: Record<string, number>;
  picks: Record<string, Record<string, number>>;
}

export interface ChallengeClueInput {
  label: string;
  text: string;
}

export interface ChallengeDetail {
  id: string;
  countryCode: string;
  creatorName: string;
  clues: ChallengeClueInput[];
  plays: number;
  solves: number;
  avgScore: number;
  createdAt: string;
  source: "api" | "hash";
}

export interface ChallengeResultSummary {
  plays: number;
  solves: number;
  avgScore: number;
}

export type PlaylistStepId = "daily" | "border-hop" | "grid";

export interface StoredDailyRecord {
  gameDate: string;
  score: number;
  solved: boolean;
  cluesUsed?: number;
  misses?: number;
  hops?: number;
  par?: number;
  cellsFilled?: number;
  bonusStamps?: number;
  completedAt: string;
}

export interface ModeProgress {
  currentStreak: number;
  bestStreak: number;
  lastPlayedDate: string | null;
  totalPlayed: number;
  totalSolved: number;
  totalScore: number;
  bestScore: number;
  history: Record<string, StoredDailyRecord>;
}

export interface PlaylistStepSummary {
  id: PlaylistStepId;
  stepNumber: 1 | 2 | 3;
  label: string;
  shortLabel: string;
  href: string;
  completed: boolean;
  score: number | null;
}

export interface DailyPlaylistStatus {
  gameDate: string;
  steps: PlaylistStepSummary[];
  completedCount: number;
  allCompleted: boolean;
  dailyStreak: number;
  nextStep: PlaylistStepSummary | null;
}
