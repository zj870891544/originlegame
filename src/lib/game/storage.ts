import { addDays, isValidGameDate, type GameDate } from "@/lib/time/game-day";
import type {
  ApiGameMode,
  DailyPlaylistStatus,
  ModeProgress,
  PlaylistStepId,
  PlaylistStepSummary,
  StoredDailyRecord,
} from "./types";

const STORAGE_KEY = "originlegame:v1:progress";
export const PROGRESS_UPDATED_EVENT = "originle-progress-updated";

export const PLAYLIST_STEPS: readonly {
  id: PlaylistStepId;
  stepNumber: 1 | 2 | 3;
  label: string;
  shortLabel: string;
  href: string;
}[] = [
  {
    id: "daily",
    stepNumber: 1,
    label: "Cultural Dossier",
    shortLabel: "1. Dossier",
    href: "/play",
  },
  {
    id: "border-hop",
    stepNumber: 2,
    label: "Border Hop",
    shortLabel: "2. Border Hop",
    href: "/play/border-hop",
  },
  {
    id: "grid",
    stepNumber: 3,
    label: "Geo Rarity Grid",
    shortLabel: "3. Rarity Grid",
    href: "/play/grid",
  },
];

interface ProgressStore {
  version: 1;
  modes: Partial<Record<ApiGameMode, ModeProgress>>;
  /** Dates (YYYY-MM-DD) where the user completed at least one daily playlist step. */
  activeDays: string[];
}

function emptyModeProgress(): ModeProgress {
  return {
    currentStreak: 0,
    bestStreak: 0,
    lastPlayedDate: null,
    totalPlayed: 0,
    totalSolved: 0,
    totalScore: 0,
    bestScore: 0,
    history: {},
  };
}

function emptyStore(): ProgressStore {
  return { version: 1, modes: {}, activeDays: [] };
}

function readStore(): ProgressStore {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<ProgressStore>;
    if (parsed.version !== 1 || typeof parsed.modes !== "object" || parsed.modes === null) {
      return emptyStore();
    }
    return {
      version: 1,
      modes: parsed.modes,
      activeDays: Array.isArray(parsed.activeDays)
        ? parsed.activeDays.filter((d): d is string => typeof d === "string" && isValidGameDate(d))
        : [],
    };
  } catch {
    return emptyStore();
  }
}

function writeStore(store: ProgressStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new Event(PROGRESS_UPDATED_EVENT));
  } catch {
    // Ignore Safari private browsing / storage quota errors.
  }
}

function computeStreakFromDates(dates: readonly string[], anchorDate: GameDate): number {
  const unique = new Set(dates);
  let cursor = anchorDate;
  if (!unique.has(cursor)) {
    const yesterday = addDays(anchorDate, -1);
    if (!unique.has(yesterday)) return 0;
    cursor = yesterday;
  }
  let streak = 0;
  while (unique.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Read a saved daily completion record for a mode on a given NY game date. */
export function getDailyCompletion(
  mode: ApiGameMode,
  gameDate: GameDate,
): StoredDailyRecord | null {
  const store = readStore();
  return store.modes[mode]?.history?.[gameDate] ?? null;
}

/** Read aggregate progress stats for a single mode. */
export function getModeProgress(mode: ApiGameMode): ModeProgress {
  const store = readStore();
  return store.modes[mode] ?? emptyModeProgress();
}

/** Save a daily game completion (idempotent per mode + gameDate; updates streaks & playlist). */
export function saveDailyCompletion(
  mode: ApiGameMode,
  record: Omit<StoredDailyRecord, "completedAt">,
): ModeProgress {
  const store = readStore();
  const prev = store.modes[mode] ?? emptyModeProgress();
  const existing = prev.history[record.gameDate];

  const completed: StoredDailyRecord = {
    ...record,
    completedAt: existing?.completedAt ?? new Date().toISOString(),
  };

  const nextHistory: Record<string, StoredDailyRecord> = {
    ...prev.history,
    [record.gameDate]: completed,
  };

  // Prune history older than 120 entries to keep localStorage tiny.
  const sortedDates = Object.keys(nextHistory).sort();
  if (sortedDates.length > 120) {
    for (const oldDate of sortedDates.slice(0, sortedDates.length - 120)) {
      delete nextHistory[oldDate];
    }
  }

  const solvedDates = Object.values(nextHistory)
    .filter((entry) => entry.solved)
    .map((entry) => entry.gameDate);

  const currentStreak = computeStreakFromDates(solvedDates, record.gameDate);
  const nextProgress: ModeProgress = {
    currentStreak,
    bestStreak: Math.max(prev.bestStreak, currentStreak),
    lastPlayedDate: record.gameDate,
    totalPlayed: existing ? prev.totalPlayed : prev.totalPlayed + 1,
    totalSolved: existing
      ? prev.totalSolved + (record.solved && !existing.solved ? 1 : 0)
      : prev.totalSolved + (record.solved ? 1 : 0),
    totalScore: existing
      ? prev.totalScore - existing.score + record.score
      : prev.totalScore + record.score,
    bestScore: Math.max(prev.bestScore, record.score),
    history: nextHistory,
  };

  store.modes[mode] = nextProgress;
  if (!store.activeDays.includes(record.gameDate)) {
    store.activeDays = [...store.activeDays, record.gameDate].sort().slice(-180);
  }
  writeStore(store);
  return nextProgress;
}

/** Update bonus stamps on an already-saved daily dossier completion. */
export function saveDailyBonusStamps(
  mode: ApiGameMode,
  gameDate: GameDate,
  bonusStamps: number,
): void {
  const store = readStore();
  const prev = store.modes[mode];
  const existing = prev?.history?.[gameDate];
  if (!prev || !existing) return;
  prev.history[gameDate] = { ...existing, bonusStamps };
  writeStore(store);
}

/** Compute today's unified 3-Minute Daily Playlist progress (`daily` -> `border-hop` -> `grid`). */
export function getDailyPlaylistStatus(
  gameDate: GameDate,
  currentStepId?: PlaylistStepId,
): DailyPlaylistStatus {
  const store = readStore();
  const steps: PlaylistStepSummary[] = PLAYLIST_STEPS.map((step) => {
    const rec = store.modes[step.id]?.history?.[gameDate];
    return {
      ...step,
      completed: Boolean(rec),
      score: rec ? rec.score : null,
    };
  });

  const completedCount = steps.filter((s) => s.completed).length;
  const unplayed = steps.filter((s) => !s.completed);
  const nextStep =
    unplayed.find((s) => s.id !== currentStepId) ?? unplayed[0] ?? null;

  const dailyStreak = computeStreakFromDates(store.activeDays, gameDate);

  return {
    gameDate,
    steps,
    completedCount,
    allCompleted: completedCount === steps.length,
    dailyStreak,
    nextStep,
  };
}
