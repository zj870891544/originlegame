"use client";

import { useMemo, useRef, useState } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { countryByCode } from "@/lib/countries";
import {
  buildBorderHopShareText,
  evaluateBorderHop,
  pickDailyBorderHopPair,
  pickUnlimitedBorderHopPair,
  type BorderHopPair,
} from "@/lib/game/border-hop";
import { getDailyStats, postDailyStats } from "@/lib/game/client-api";
import { getDailyPuzzleNumber } from "@/lib/game/rng";
import {
  getDailyCompletion,
  getDailyPlaylistStatus,
  saveDailyCompletion,
} from "@/lib/game/storage";
import type { DailyStatsResponse } from "@/lib/game/types";
import { formatLongDate, type GameDate } from "@/lib/time/game-day";
import { CountryAutocomplete } from "./CountryAutocomplete";
import { DailyPlaylistBar } from "./DailyPlaylistBar";
import { ShareScoreCard } from "./ShareScoreCard";

interface BorderHopGameProps {
  initialGameDate: GameDate;
}

const QUALITY_BADGE = {
  optimal: {
    label: "On shortest route",
    cls: "border-teal/40 bg-teal-wash text-teal",
    dot: "🟩",
  },
  helpful: {
    label: "Connected hop",
    cls: "border-gold/60 bg-gold/15 text-ink",
    dot: "🟨",
  },
  detour: {
    label: "Detour",
    cls: "border-rule bg-paper text-ink-soft",
    dot: "⬜",
  },
} as const;

export function BorderHopGame({ initialGameDate }: BorderHopGameProps) {
  const [variant, setVariant] = useState<"daily" | "unlimited">("daily");
  const [roundCounter, setRoundCounter] = useState(0);
  const [pair, setPair] = useState<BorderHopPair>(() =>
    pickDailyBorderHopPair(initialGameDate),
  );
  const [guesses, setGuesses] = useState<string[]>([]);
  const [gaveUp, setGaveUp] = useState(false);
  const [globalStats, setGlobalStats] = useState<DailyStatsResponse | null>(null);

  const startedRef = useRef(false);
  const reportedRef = useRef(false);

  const evaluation = useMemo(
    () => evaluateBorderHop(pair, guesses, gaveUp),
    [pair, guesses, gaveUp],
  );

  const startCountry = countryByCode(pair.startCode);
  const endCountry = countryByCode(pair.endCode);
  const isFinished = evaluation.status !== "playing";
  const guessesLeft = Math.max(0, evaluation.maxGuesses - evaluation.guesses.length);

  const excludedCodes = useMemo(
    () => new Set([pair.startCode, pair.endCode, ...guesses]),
    [pair.startCode, pair.endCode, guesses],
  );

  const reportFinish = (nextGuesses: string[], nextGaveUp: boolean) => {
    const nextEval = evaluateBorderHop(pair, nextGuesses, nextGaveUp);
    if (nextEval.status === "playing") return;
    trackEvent(
      "play_complete",
      nextEval.solved ? Math.min(8, Math.max(1, nextEval.guesses.length)) : undefined,
    );

    if (variant !== "daily") return;
    const alreadySaved = getDailyCompletion("border-hop", initialGameDate);
    if (!alreadySaved && !reportedRef.current) {
      reportedRef.current = true;
      saveDailyCompletion("border-hop", {
        gameDate: initialGameDate,
        score: nextEval.score,
        solved: nextEval.solved,
        hops: nextEval.guesses.length,
        par: nextEval.par,
      });
      void postDailyStats({
        mode: "border-hop",
        gameDate: initialGameDate,
        score: nextEval.score,
        solvedClue: nextEval.solved ? Math.min(8, Math.max(1, nextEval.guesses.length)) : 0,
      }).then((stats) => {
        if (stats) setGlobalStats(stats);
      });
    } else {
      void getDailyStats("border-hop", initialGameDate, nextEval.score).then((stats) => {
        if (stats) setGlobalStats(stats);
      });
    }
  };

  const handleAddHop = (code: string) => {
    if (isFinished || excludedCodes.has(code)) return;
    if (!startedRef.current) {
      startedRef.current = true;
      trackEvent("play_start");
    }
    const nextGuesses = [...guesses, code];
    trackEvent("play_guess", Math.min(9, nextGuesses.length));
    setGuesses(nextGuesses);
    reportFinish(nextGuesses, false);
  };

  const handleGiveUp = () => {
    if (isFinished) return;
    setGaveUp(true);
    reportFinish(guesses, true);
  };

  const switchMode = (nextVariant: "daily" | "unlimited") => {
    const nextCounter = roundCounter + 1;
    setVariant(nextVariant);
    setRoundCounter(nextCounter);
    setPair(
      nextVariant === "daily"
        ? pickDailyBorderHopPair(initialGameDate)
        : pickUnlimitedBorderHopPair(`bh-unlimited-${initialGameDate}-${nextCounter}-${Math.random()}`),
    );
    setGuesses([]);
    setGaveUp(false);
    setGlobalStats(null);
    startedRef.current = false;
  };

  const shareText = useMemo(
    () =>
      buildBorderHopShareText({
        evaluation,
        gameDate: variant === "daily" ? initialGameDate : undefined,
        topPercent: globalStats?.topPercent,
        totalPlays: globalStats?.totalPlays,
      }),
    [evaluation, variant, initialGameDate, globalStats],
  );

  const nextPlaylistStep = useMemo(() => {
    if (variant !== "daily") return null;
    return getDailyPlaylistStatus(initialGameDate, "border-hop").nextStep;
  }, [variant, initialGameDate]);

  return (
    <div className="min-w-0 space-y-6">
      <DailyPlaylistBar gameDate={initialGameDate} activeStep="border-hop" />

      {/* Daily / Unlimited Toggle */}
      <div className="sheet flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="segments" role="group" aria-label="Border Hop mode">
          <button
            type="button"
            className="segment text-sm"
            aria-pressed={variant === "daily"}
            onClick={() => variant !== "daily" && switchMode("daily")}
          >
            Daily #{getDailyPuzzleNumber(initialGameDate)}
          </button>
          <button
            type="button"
            className="segment text-sm"
            aria-pressed={variant === "unlimited"}
            onClick={() => switchMode("unlimited")}
          >
            Unlimited
          </button>
        </div>
        <span className="text-xs font-semibold muted">
          {variant === "daily"
            ? `Resets midnight NY · ${formatLongDate(initialGameDate)}`
            : `Unlimited route #${roundCounter}`}
        </span>
      </div>

      {/* Route Board */}
      <div className="sheet p-4 sm:p-7">
        {/* Start -> Target Header */}
        <div className="grid items-center gap-3 rounded-md border border-rule bg-paper/80 p-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
              Depart from
            </p>
            <p className="mt-1 flex items-center gap-2 font-display text-xl font-bold text-ink sm:text-2xl">
              <span aria-hidden="true">{startCountry?.flag}</span>
              <span className="truncate">{startCountry?.name}</span>
            </p>
            <p className="text-xs muted">{startCountry?.region}</p>
          </div>

          <div className="flex flex-col items-start gap-1 sm:items-center">
            <span className="rounded-full bg-teal px-3 py-1 text-xs font-bold text-card">
              Par {evaluation.par} {evaluation.par === 1 ? "hop" : "hops"}
            </span>
            <span className="text-xs font-semibold muted">
              {isFinished
                ? evaluation.solved
                  ? "Connected!"
                  : `${evaluation.hopsRemaining} short`
                : `${evaluation.hopsRemaining} ${evaluation.hopsRemaining === 1 ? "hop" : "hops"} to go`}
            </span>
          </div>

          <div className="min-w-0 sm:text-right">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-air-red">
              Arrive in
            </p>
            <p className="mt-1 flex items-center gap-2 font-display text-xl font-bold text-ink sm:justify-end sm:text-2xl">
              <span aria-hidden="true">{endCountry?.flag}</span>
              <span className="truncate">{endCountry?.name}</span>
            </p>
            <p className="text-xs muted">{endCountry?.region}</p>
          </div>
        </div>

        {/* Counters */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <span className="font-semibold muted">
            Guesses used: {evaluation.guesses.length} / {evaluation.maxGuesses} ({guessesLeft} left)
          </span>
          <span className="font-semibold text-teal">
            Land borders only (0 km neighbors)
          </span>
        </div>

        {/* Guessed Border Chain */}
        <div className="mt-5">
          {evaluation.guesses.length === 0 ? (
            <p className="rounded-md border border-dashed border-rule bg-paper/50 px-4 py-5 text-center text-sm muted">
              Name any country along the land-border chain between{" "}
              <strong className="text-ink">{startCountry?.name}</strong> and{" "}
              <strong className="text-ink">{endCountry?.name}</strong>. You can build from either end!
            </p>
          ) : (
            <ul className="space-y-2" aria-label="Guessed border hops">
              {evaluation.guesses.map((guess, idx) => {
                const badge = QUALITY_BADGE[guess.quality];
                const linkStatus =
                  guess.connectedToStart && guess.connectedToEnd
                    ? "Bridged!"
                    : guess.connectedToStart
                      ? "Linked to start"
                      : guess.connectedToEnd
                        ? "Linked to finish"
                        : "Not linked yet";
                return (
                  <li
                    key={guess.code}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-rule bg-paper/75 px-3.5 py-2.5 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-semibold">
                      <span className="text-xs muted">#{idx + 1}</span>
                      <span aria-hidden="true" className="text-lg leading-none">
                        {guess.flag}
                      </span>
                      <span className="truncate">{guess.name}</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded-full border border-rule bg-card px-2.5 py-0.5 font-medium muted">
                        {linkStatus}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 font-bold ${badge.cls}`}>
                        {badge.dot} {badge.label}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Input */}
        {!isFinished ? (
          <div className="mt-6 border-t border-rule pt-5">
            <CountryAutocomplete
              label="Add a country to your border chain"
              placeholder="Type a neighboring country…"
              excludedCodes={excludedCodes}
              onSelect={handleAddHop}
              submitLabel="Add hop"
              clearOnSelect
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs muted">
              <span>Match par ({evaluation.par} hops) for 10,000 points.</span>
              <button
                type="button"
                onClick={handleGiveUp}
                className="inline-link text-xs font-semibold"
              >
                Show shortest route
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Result & Optimal Route Reveal */}
      {isFinished ? (
        <div className="space-y-5" role="region" aria-label="Border Hop summary">
          <div className="sheet p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
                  {evaluation.solved ? "Border Chain Complete" : "Shortest Path Revealed"}
                </p>
                <h3 className="mt-0.5 font-display text-xl font-semibold">
                  {evaluation.solved
                    ? `Connected in ${evaluation.guesses.length} hops (Par ${evaluation.par})`
                    : `Optimal route takes ${evaluation.par} intermediate hops`}
                </h3>
              </div>
              <div className="stamp">
                <span className="stamp-meta">BORDER HOP</span>
                <span className="stamp-country text-xl">
                  {evaluation.solved ? "CLEARED" : "REVEALED"}
                </span>
              </div>
            </div>

            {evaluation.winningPath ? (
              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-[0.08em] muted">
                  Your winning route
                </p>
                <ol className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
                  {evaluation.winningPath.map((code, idx) => {
                    const c = countryByCode(code);
                    return (
                      <li key={`win-${code}`} className="flex items-center gap-1.5">
                        {idx > 0 ? <span className="muted">→</span> : null}
                        <Link
                          href={`/countries/${c?.slug ?? code.toLowerCase()}`}
                          className="rounded-full border border-teal/40 bg-teal-wash px-3 py-1 font-semibold text-ink hover:border-teal"
                        >
                          {c?.flag} {c?.name ?? code}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : null}

            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-[0.08em] muted">
                Optimal shortest route ({evaluation.par} intermediate{" "}
                {evaluation.par === 1 ? "country" : "countries"})
              </p>
              <ol className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
                {evaluation.optimalPath.map((code, idx) => {
                  const c = countryByCode(code);
                  return (
                    <li key={`opt-${code}`} className="flex items-center gap-1.5">
                      {idx > 0 ? <span className="muted">→</span> : null}
                      <Link
                        href={`/countries/${c?.slug ?? code.toLowerCase()}`}
                        className="rounded-full border border-rule bg-paper px-3 py-1 font-semibold text-ink hover:border-teal"
                      >
                        {c?.flag} {c?.name ?? code}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>

          <ShareScoreCard
            heading={
              variant === "daily"
                ? `Daily Border Hop #${getDailyPuzzleNumber(initialGameDate)}`
                : "Unlimited Border Hop"
            }
            score={evaluation.score}
            summaryLine={
              evaluation.solved
                ? `${startCountry?.name} → ${endCountry?.name} in ${evaluation.guesses.length} hops (Par ${evaluation.par})`
                : `${evaluation.hopsRemaining} hops short of connecting ${startCountry?.name} to ${endCountry?.name}`
            }
            shareText={shareText}
            globalStats={globalStats}
            nextPlaylistStep={nextPlaylistStep}
            onPlayAgain={() => switchMode("unlimited")}
            playAgainLabel="New random route →"
          />
        </div>
      ) : null}
    </div>
  );
}
