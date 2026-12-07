"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import {
  PLAYLIST_STEPS,
  PROGRESS_UPDATED_EVENT,
  getDailyPlaylistStatus,
} from "@/lib/game/storage";
import type { DailyPlaylistStatus, PlaylistStepId } from "@/lib/game/types";
import { formatShortDate, type GameDate } from "@/lib/time/game-day";

interface DailyPlaylistBarProps {
  gameDate: GameDate;
  activeStep?: PlaylistStepId;
}

let clientVersion = 0;

function subscribeProgress(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    clientVersion += 1;
    callback();
  };
  window.addEventListener(PROGRESS_UPDATED_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(PROGRESS_UPDATED_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function getClientVersion(): number {
  return clientVersion;
}

function getServerVersion(): number {
  return -1;
}

function buildEmptyStatus(gameDate: GameDate, activeStep?: PlaylistStepId): DailyPlaylistStatus {
  const steps = PLAYLIST_STEPS.map((step) => ({
    ...step,
    completed: false,
    score: null,
  }));
  const nextStep = steps.find((s) => s.id !== activeStep) ?? steps[0] ?? null;
  return {
    gameDate,
    steps,
    completedCount: 0,
    allCompleted: false,
    dailyStreak: 0,
    nextStep,
  };
}

/**
 * Compact 3-step Daily Playlist bar (`1. Cultural Dossier` -> `2. Border Hop` -> `3. Geo Rarity Grid`).
 * Shows live completion stamps, active streak, and a 1-click jump to the next unplayed daily game.
 */
export function DailyPlaylistBar({ gameDate, activeStep }: DailyPlaylistBarProps) {
  const version = useSyncExternalStore(
    subscribeProgress,
    getClientVersion,
    getServerVersion,
  );

  const status = useMemo(
    () =>
      version === -1
        ? buildEmptyStatus(gameDate, activeStep)
        : getDailyPlaylistStatus(gameDate, activeStep),
    [version, gameDate, activeStep],
  );

  return (
    <nav
      aria-label="Daily 3-minute geography playlist"
      className="sheet mb-6 px-3.5 py-3 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
            Daily Playlist · {formatShortDate(gameDate)}
          </span>
          <span className="text-xs font-semibold muted">
            {status.completedCount}/3 stamped
            {status.dailyStreak > 0 ? ` · ${status.dailyStreak}-day streak` : ""}
          </span>
        </div>

        {status.nextStep && !status.allCompleted ? (
          <Link
            href={status.nextStep.href}
            onClick={() => trackEvent("playlist_next", status.nextStep?.stepNumber)}
            className="inline-flex items-center gap-1 rounded-full bg-teal-wash px-3 py-1 text-xs font-bold text-teal transition-colors hover:bg-teal hover:text-card"
          >
            Next: {status.nextStep.label} →
          </Link>
        ) : status.allCompleted ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-teal px-3 py-1 text-xs font-bold text-card">
            ✓ All 3 stamped today
          </span>
        ) : null}
      </div>

      <ol className="mt-2.5 grid grid-cols-3 gap-1.5 sm:gap-2.5">
        {status.steps.map((step) => {
          const isCurrent = step.id === activeStep;
          return (
            <li key={step.id} className="min-w-0">
              <Link
                href={step.href}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => {
                  if (!isCurrent) trackEvent("playlist_next", step.stepNumber);
                }}
                className={[
                  "flex min-h-10 items-center justify-between gap-1 rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors sm:px-3 sm:text-sm",
                  isCurrent
                    ? "border-teal bg-teal text-card"
                    : step.completed
                      ? "border-teal/40 bg-teal-wash/60 text-ink hover:border-teal"
                      : "border-rule bg-paper/60 text-ink hover:border-ink",
                ].join(" ")}
              >
                <span className="truncate">
                  <span className="sm:hidden">{step.shortLabel}</span>
                  <span className="hidden sm:inline">
                    {step.stepNumber}. {step.label}
                  </span>
                </span>
                <span
                  aria-label={step.completed ? "Completed" : "Not played yet"}
                  className="shrink-0 font-bold"
                >
                  {step.completed ? "✓" : "○"}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
