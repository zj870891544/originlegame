"use client";

import { useState } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import type { DailyStatsResponse, PlaylistStepSummary } from "@/lib/game/types";

interface ShareScoreCardProps {
  heading: string;
  score: number;
  summaryLine: string;
  shareText: string;
  globalStats?: DailyStatsResponse | null;
  nextPlaylistStep?: PlaylistStepSummary | null;
  onPlayAgain?: () => void;
  playAgainLabel?: string;
  showCreateChallengeCta?: boolean;
}

/**
 * Passport-stamp end-of-round summary card with live D1 global percentile,
 * 1-click spoiler-free share copy, and retention loop CTAs.
 */
export function ShareScoreCard({
  heading,
  score,
  summaryLine,
  shareText,
  globalStats,
  nextPlaylistStep,
  onPlayAgain,
  playAgainLabel = "Play another round",
  showCreateChallengeCta = true,
}: ShareScoreCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    trackEvent("share_score");
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = shareText;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2400);
      } catch {
        setCopied(false);
      }
    }
  };

  const hasLivePercentile =
    Boolean(globalStats) &&
    globalStats!.totalPlays >= 5 &&
    globalStats!.topPercent !== null;

  return (
    <div className="sheet p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
            {heading}
          </p>
          <p className="mt-1 font-display text-3xl font-bold tracking-tight text-ink">
            {score.toLocaleString("en-US")}
            <span className="ml-1.5 font-sans text-base font-semibold muted">
              / 10,000 pts
            </span>
          </p>
          <p className="mt-1 text-sm muted">{summaryLine}</p>
        </div>

        {hasLivePercentile && globalStats ? (
          <div className="rounded-md border border-teal/30 bg-teal-wash/60 px-3.5 py-2 text-left sm:text-right">
            <p className="text-sm font-bold text-teal">
              Top {globalStats.topPercent}% today
            </p>
            <p className="text-xs muted">
              {globalStats.totalPlays.toLocaleString("en-US")} players · Avg{" "}
              {globalStats.avgScore.toLocaleString("en-US")} pts
            </p>
          </div>
        ) : globalStats && globalStats.totalPlays > 0 ? (
          <div className="rounded-md border border-rule bg-paper px-3.5 py-2 text-left sm:text-right">
            <p className="text-xs font-bold text-ink">Early traveler</p>
            <p className="text-xs muted">
              {globalStats.totalPlays}{" "}
              {globalStats.totalPlays === 1 ? "player" : "players"} stamped so far
            </p>
          </div>
        ) : null}
      </div>

      <pre className="mt-4 overflow-x-auto whitespace-pre-wrap break-words rounded-md border border-rule bg-paper px-3.5 py-3 font-sans text-sm leading-relaxed text-ink">
        {shareText}
      </pre>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="btn btn-primary"
        >
          {copied ? "✓ Result copied!" : "Copy share card"}
        </button>

        {onPlayAgain ? (
          <button
            type="button"
            onClick={onPlayAgain}
            className="btn btn-ghost"
          >
            {playAgainLabel}
          </button>
        ) : null}

        {nextPlaylistStep ? (
          <Link
            href={nextPlaylistStep.href}
            onClick={() => trackEvent("playlist_next", nextPlaylistStep.stepNumber)}
            className="btn btn-ghost"
          >
            Next: {nextPlaylistStep.label} →
          </Link>
        ) : null}

        {showCreateChallengeCta ? (
          <Link href="/play/create" className="btn btn-ghost">
            Make your own challenge
          </Link>
        ) : null}
      </div>
    </div>
  );
}
