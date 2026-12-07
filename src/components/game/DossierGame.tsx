"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRY_ROWS } from "@/data/countries";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { countryByCode } from "@/lib/countries";
import {
  fetchDossiers,
  fetchSilhouettes,
  getDailyStats,
  postDailyStats,
} from "@/lib/game/client-api";
import {
  COMPASS_ARROWS,
  MAX_DOSSIER_GUESSES,
  buildDossierShareText,
  buildPlayableClues,
  createDossierState,
  giveUpDossier,
  nextCluePointCost,
  revealNextClue,
  submitDossierGuess,
} from "@/lib/game/dossier-engine";
import {
  getDailyPuzzleNumber,
  pickDailyCountryCode,
  pickRandomCountryCode,
} from "@/lib/game/rng";
import {
  getDailyCompletion,
  getDailyPlaylistStatus,
  saveDailyBonusStamps,
  saveDailyCompletion,
} from "@/lib/game/storage";
import type {
  ApiGameMode,
  DailyStatsResponse,
  DossierGameState,
  DossierPlayMode,
  DossiersMap,
  SilhouettesMap,
} from "@/lib/game/types";
import { formatLongDate, type GameDate } from "@/lib/time/game-day";
import { BonusRounds } from "./BonusRounds";
import { CountryAutocomplete } from "./CountryAutocomplete";
import { DailyPlaylistBar } from "./DailyPlaylistBar";
import { ShareScoreCard } from "./ShareScoreCard";
import { SilhouetteSvg } from "./SilhouetteSvg";

interface DossierGameProps {
  mode: DossierPlayMode;
  initialGameDate: GameDate;
  /** Allow switching between Daily & Unlimited inside food/language/silhouette pages. */
  allowDailyUnlimitedToggle?: boolean;
  showPlaylistBar?: boolean;
}

const CONTINENTS: readonly string[] = [
  ...new Set(COUNTRY_ROWS.map((c) => c.continent)),
].sort((a, b) => a.localeCompare(b));

const HEAT_STYLES: Record<string, string> = {
  neighbor: "border-air-red bg-air-red/12 text-air-red",
  scorching: "border-air-red/60 bg-air-red/10 text-air-red",
  hot: "border-gold/70 bg-gold/15 text-ink",
  warm: "border-gold/45 bg-gold/10 text-ink",
  cool: "border-air-blue/45 bg-air-blue/10 text-air-blue",
  cold: "border-rule bg-paper text-ink-soft",
};

function apiModeFor(mode: DossierPlayMode): ApiGameMode | null {
  if (mode === "unlimited") return null;
  return mode;
}

export function DossierGame({
  mode,
  initialGameDate,
  allowDailyUnlimitedToggle = false,
  showPlaylistBar = true,
}: DossierGameProps) {
  const [variant, setVariant] = useState<"daily" | "unlimited">(
    mode === "unlimited" ? "unlimited" : "daily",
  );
  const [continent, setContinent] = useState("");
  const [roundCounter, setRoundCounter] = useState(0);
  const [unlimitedStreak, setUnlimitedStreak] = useState(0);
  const [recentUnlimitedCodes, setRecentUnlimitedCodes] = useState<string[]>([]);

  const [dossiers, setDossiers] = useState<DossiersMap | null>(null);
  const [silhouettes, setSilhouettes] = useState<SilhouettesMap | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const isDailyRound = variant === "daily" && mode !== "unlimited";
  const apiMode = isDailyRound ? apiModeFor(mode) : null;
  const puzzleNumber = isDailyRound ? getDailyPuzzleNumber(initialGameDate) : undefined;

  const initialTarget = useMemo(() => {
    if (isDailyRound && apiMode) {
      return pickDailyCountryCode(apiMode, initialGameDate);
    }
    return pickRandomCountryCode({
      continent,
      seed: `unlimited:${mode}:${initialGameDate}:${continent}:0`,
    });
  }, [isDailyRound, apiMode, initialGameDate, continent, mode]);

  const [state, setState] = useState<DossierGameState>(() =>
    createDossierState({
      mode,
      targetCode: initialTarget,
      gameDate: isDailyRound ? initialGameDate : undefined,
      puzzleNumber,
    }),
  );
  const [bonusStamps, setBonusStamps] = useState<number | undefined>(undefined);
  const [globalStats, setGlobalStats] = useState<DailyStatsResponse | null>(null);

  const startedRef = useRef(false);
  const reportedKeyRef = useRef<string | null>(null);

  // Load dossiers JSON once in the browser.
  useEffect(() => {
    let cancelled = false;
    fetchDossiers()
      .then((map) => {
        if (!cancelled) setDossiers(map);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Could not load country dossiers. Refresh to try again.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load silhouettes JSON lazily when silhouette mode is active, clue 8 opens, or round finishes.
  const needsSilhouettes =
    mode === "silhouette" || state.revealedCount >= state.totalClues || state.status !== "playing";

  useEffect(() => {
    if (!needsSilhouettes || silhouettes) return;
    let cancelled = false;
    fetchSilhouettes()
      .then((map) => {
        if (!cancelled) setSilhouettes(map);
      })
      .catch(() => {
        // Non-fatal: silhouette SVG shows a tidy fallback.
      });
    return () => {
      cancelled = true;
    };
  }, [needsSilhouettes, silhouettes]);

  const startFreshRound = (options: {
    nextVariant: "daily" | "unlimited";
    nextContinent: string;
    nextCounter: number;
    excludeCodes?: string[];
  }) => {
    const nextIsDaily = options.nextVariant === "daily" && mode !== "unlimited";
    const nextApiMode = nextIsDaily ? apiModeFor(mode) : null;
    const targetCode =
      nextIsDaily && nextApiMode
        ? pickDailyCountryCode(nextApiMode, initialGameDate)
        : pickRandomCountryCode({
            continent: options.nextContinent,
            excludeCodes: options.excludeCodes?.length
              ? new Set(options.excludeCodes)
              : undefined,
          });

    setVariant(options.nextVariant);
    setContinent(options.nextContinent);
    setRoundCounter(options.nextCounter);
    setBonusStamps(undefined);
    setGlobalStats(null);
    startedRef.current = false;
    setState(
      createDossierState({
        mode: nextIsDaily ? mode : mode === "daily" ? "unlimited" : mode,
        targetCode,
        gameDate: nextIsDaily ? initialGameDate : undefined,
        puzzleNumber: nextIsDaily ? getDailyPuzzleNumber(initialGameDate) : undefined,
      }),
    );
  };

  const dossier = dossiers?.[state.targetCode] ?? null;
  const targetCountry = countryByCode(state.targetCode);
  const clues = useMemo(
    () => (dossier ? buildPlayableClues(dossier, mode) : []),
    [dossier, mode],
  );
  const visibleClues = clues.slice(0, state.revealedCount);
  const excludedGuessCodes = useMemo(
    () => new Set(state.guesses.map((g) => g.code)),
    [state.guesses],
  );

  const misses = state.guesses.filter((g) => !g.correct).length;
  const guessesLeft = Math.max(0, MAX_DOSSIER_GUESSES - state.guesses.length);
  const nextCost = nextCluePointCost(state.revealedCount, misses, state.totalClues);
  const isFinished = state.status !== "playing";

  const finalizeRoundEffects = (nextState: DossierGameState) => {
    if (nextState.status === "playing") return;
    trackEvent("play_complete", nextState.solvedOnClue ?? undefined);

    if (!isDailyRound) {
      setUnlimitedStreak((prev) => (nextState.status === "won" ? prev + 1 : 0));
      setRecentUnlimitedCodes((prev) => [...prev.slice(-24), nextState.targetCode]);
      return;
    }

    if (!apiMode) return;
    const reportKey = `${apiMode}:${initialGameDate}`;
    const alreadySaved = getDailyCompletion(apiMode, initialGameDate);

    if (!alreadySaved && reportedKeyRef.current !== reportKey) {
      reportedKeyRef.current = reportKey;
      saveDailyCompletion(apiMode, {
        gameDate: initialGameDate,
        score: nextState.score,
        solved: nextState.status === "won",
        cluesUsed: nextState.revealedCount,
        misses: nextState.guesses.filter((g) => !g.correct).length,
      });
      void postDailyStats({
        mode: apiMode,
        gameDate: initialGameDate,
        score: nextState.score,
        solvedClue: nextState.solvedOnClue ?? 0,
      }).then((stats) => {
        if (stats) setGlobalStats(stats);
      });
    } else {
      void getDailyStats(apiMode, initialGameDate, nextState.score).then((stats) => {
        if (stats) setGlobalStats(stats);
      });
    }
  };

  const markStarted = () => {
    if (!startedRef.current) {
      startedRef.current = true;
      trackEvent("play_start");
    }
  };

  const handleRevealClue = () => {
    if (isFinished || state.revealedCount >= state.totalClues) return;
    markStarted();
    const next = revealNextClue(state);
    trackEvent("play_clue_open", next.revealedCount);
    setState(next);
  };

  const handleGuess = (code: string) => {
    if (isFinished) return;
    markStarted();
    const next = submitDossierGuess(state, code);
    if (next === state) return;
    trackEvent("play_guess", next.guesses.length);
    setState(next);
    finalizeRoundEffects(next);
  };

  const handleGiveUp = () => {
    if (isFinished) return;
    markStarted();
    const next = giveUpDossier(state);
    setState(next);
    finalizeRoundEffects(next);
  };

  const handleBonusComplete = (earned: number) => {
    setBonusStamps(earned);
    if (isDailyRound && apiMode) {
      saveDailyBonusStamps(apiMode, initialGameDate, earned);
    }
  };

  const shareText = useMemo(
    () =>
      buildDossierShareText({
        state,
        bonusStamps,
        topPercent: globalStats?.topPercent,
        totalPlays: globalStats?.totalPlays,
      }),
    [state, bonusStamps, globalStats],
  );

  const nextPlaylistStep = useMemo(() => {
    if (!isDailyRound) return null;
    const status = getDailyPlaylistStatus(
      initialGameDate,
      mode === "daily" ? "daily" : undefined,
    );
    return status.nextStep;
  }, [isDailyRound, initialGameDate, mode]);

  return (
    <div className="min-w-0 space-y-6">
      {showPlaylistBar ? (
        <DailyPlaylistBar
          gameDate={initialGameDate}
          activeStep={mode === "daily" ? "daily" : undefined}
        />
      ) : null}

      {/* Top mode switcher & continent filter */}
      {(allowDailyUnlimitedToggle || mode === "unlimited") && (
        <div className="sheet flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
          {allowDailyUnlimitedToggle ? (
            <div className="segments" role="group" aria-label="Puzzle schedule">
              <button
                type="button"
                className="segment text-sm"
                aria-pressed={variant === "daily"}
                onClick={() => {
                  if (variant !== "daily") {
                    startFreshRound({
                      nextVariant: "daily",
                      nextContinent: "",
                      nextCounter: roundCounter + 1,
                    });
                  }
                }}
              >
                Daily #{getDailyPuzzleNumber(initialGameDate)}
              </button>
              <button
                type="button"
                className="segment text-sm"
                aria-pressed={variant === "unlimited"}
                onClick={() => {
                  if (variant !== "unlimited") {
                    startFreshRound({
                      nextVariant: "unlimited",
                      nextContinent: continent,
                      nextCounter: roundCounter + 1,
                      excludeCodes: recentUnlimitedCodes,
                    });
                  }
                }}
              >
                Unlimited
              </button>
            </div>
          ) : (
            <div className="text-sm font-semibold text-teal">
              Unlimited Practice · Session streak: {unlimitedStreak}
            </div>
          )}

          {!isDailyRound ? (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="unlimited-continent" className="text-xs font-bold uppercase tracking-[0.06em] muted">
                Region
              </label>
              <select
                id="unlimited-continent"
                value={continent}
                onChange={(event) => {
                  const nextCont = event.target.value;
                  startFreshRound({
                    nextVariant: "unlimited",
                    nextContinent: nextCont,
                    nextCounter: roundCounter + 1,
                    excludeCodes: recentUnlimitedCodes,
                  });
                }}
                className="min-h-10 rounded-full border border-rule bg-paper px-3.5 py-1.5 text-sm font-semibold text-ink"
              >
                <option value="">All 197 countries</option>
                {CONTINENTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <span className="text-xs font-semibold muted">
              Resets midnight NY · {formatLongDate(initialGameDate)}
            </span>
          )}
        </div>
      )}

      {/* Main Dossier Desk */}
      <div className="sheet p-4 sm:p-7">
        {/* Status strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
              {isDailyRound
                ? `Passport Dossier #${puzzleNumber} · ${formatLongDate(initialGameDate)}`
                : `Unlimited Round #${roundCounter + 1}${continent ? ` · ${continent}` : ""}`}
            </p>
            <p className="mt-1 font-display text-lg font-semibold text-ink sm:text-xl">
              {mode === "silhouette"
                ? "Identify the country from its map outline"
                : dossier
                  ? `Mystery traveler: ${dossier.persona}`
                  : "Opening sealed cultural dossier…"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
            <span className="rounded-full border border-rule bg-paper px-3 py-1 font-semibold">
              Clues {state.revealedCount}/{state.totalClues}
            </span>
            <span className="rounded-full border border-rule bg-paper px-3 py-1 font-semibold">
              Tries left: {guessesLeft}/{MAX_DOSSIER_GUESSES}
            </span>
            <span className="rounded-full border border-teal/35 bg-teal-wash px-3 py-1 font-bold text-teal">
              {isFinished
                ? `${state.score.toLocaleString("en-US")} pts`
                : `Up to ${state.potentialScore.toLocaleString("en-US")} pts`}
            </span>
          </div>
        </div>

        {/* Loading / Error */}
        {loadError ? (
          <div className="mt-5 rounded-md border border-air-red/40 bg-air-red/10 p-4 text-sm text-air-red" role="alert">
            {loadError}
          </div>
        ) : !dossier ? (
          <div className="mt-5 space-y-3" role="status" aria-live="polite">
            <div className="h-24 animate-pulse rounded-md bg-paper-deep/70" />
            <p className="text-sm muted">Unsealing cultural notes…</p>
          </div>
        ) : (
          <>
            {/* Progressive Clues */}
            <ol className="mt-5 space-y-3" aria-label="Revealed clues">
              {visibleClues.map((clue, index) => (
                <li
                  key={clue.id}
                  className="rounded-md border border-rule bg-paper/75 p-4 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
                      Clue {index + 1} · {clue.label}
                    </span>
                    {index === 0 ? (
                      <span className="text-xs font-semibold muted">Free opening clue</span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-base leading-relaxed text-ink">{clue.text}</p>
                  {clue.showSilhouette ? (
                    <div className="mt-3">
                      <SilhouetteSvg
                        entry={silhouettes?.[state.targetCode]}
                        loading={!silhouettes}
                        size={mode === "silhouette" ? "lg" : "md"}
                        label={
                          isFinished && targetCountry
                            ? `Map silhouette of ${targetCountry.name}`
                            : "Mystery country map silhouette"
                        }
                      />
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>

            {/* Open Next Clue CTA */}
            {!isFinished && state.revealedCount < state.totalClues ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-rule bg-card px-4 py-3">
                <p className="text-sm muted">
                  Need another hint?{" "}
                  <strong className="text-ink">
                    Clue {state.revealedCount + 1} ({clues[state.revealedCount]?.label})
                  </strong>{" "}
                  costs{" "}
                  <strong className="text-ink">
                    −{nextCost.toLocaleString("en-US")} pts
                  </strong>
                  .
                </p>
                <button
                  type="button"
                  onClick={handleRevealClue}
                  className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm"
                >
                  Open Clue {state.revealedCount + 1} (−{nextCost.toLocaleString("en-US")})
                </button>
              </div>
            ) : null}

            {/* Wrong Guesses Trail */}
            {state.guesses.length > 0 ? (
              <div className="mt-5" aria-label="Your guesses">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.08em] muted">
                  Submitted guesses
                </p>
                <ul className="space-y-2">
                  {state.guesses.map((guess, idx) => (
                    <li
                      key={guess.code}
                      className={[
                        "flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-sm",
                        guess.correct
                          ? "border-teal bg-teal-wash text-ink"
                          : HEAT_STYLES[guess.heat.tier] ?? "border-rule bg-paper",
                      ].join(" ")}
                    >
                      <span className="flex min-w-0 items-center gap-2 font-semibold">
                        <span className="text-xs muted">#{idx + 1}</span>
                        <span aria-hidden="true" className="text-lg leading-none">
                          {guess.flag}
                        </span>
                        <span className="truncate">{guess.name}</span>
                      </span>

                      {guess.correct ? (
                        <span className="font-bold text-teal">✓ Exact match!</span>
                      ) : (
                        <span className="flex flex-wrap items-center gap-2 font-semibold tabular-nums">
                          <span>
                            {guess.distanceKm.toLocaleString("en-US")} km
                          </span>
                          {guess.direction ? (
                            <span
                              className="inline-flex items-center gap-1 rounded bg-card/80 px-2 py-0.5 text-xs font-bold text-ink"
                              title={`Head ${guess.direction} from ${guess.name}`}
                            >
                              <span aria-hidden="true">
                                {COMPASS_ARROWS[guess.direction]}
                              </span>
                              {guess.direction}
                            </span>
                          ) : null}
                          <span className="text-xs font-bold">
                            {guess.heat.emoji} {guess.heat.label}
                          </span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Guess Input Bar */}
            {!isFinished ? (
              <div className="mt-6 border-t border-rule pt-5">
                <CountryAutocomplete
                  label="Guess the country"
                  placeholder="Type any of 197 countries (e.g. Portugal, Japan, Peru)…"
                  excludedCodes={excludedGuessCodes}
                  onSelect={handleGuess}
                  submitLabel="Submit guess"
                  clearOnSelect
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs muted">
                  <span>
                    Wrong guesses keep 70% of remaining clue points and reveal border distance + compass arrow.
                  </span>
                  <button
                    type="button"
                    onClick={handleGiveUp}
                    className="inline-link text-xs font-semibold"
                  >
                    Reveal answer
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Post-Game Passport Stamp Reveal, Bonus Rounds & Share Card */}
      {isFinished && targetCountry ? (
        <div className="space-y-5" role="region" aria-label="Round result">
          <details open className="envelope">
            <summary>
              <span className="font-display text-lg font-semibold">
                {state.status === "won"
                  ? "Passport Stamped — You Found It!"
                  : "Passport Reveal"}
              </span>
              <span className="envelope-action">
                <span className="when-closed">Show</span>
                <span className="when-open">Hide</span>
              </span>
            </summary>
            <div className="envelope-body flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
              <div className="stamp">
                <span className="stamp-meta">PASSPORT ENTRY</span>
                <span className="stamp-country">
                  {targetCountry.flag} {targetCountry.name}
                </span>
                <span className="stamp-meta">
                  {targetCountry.region.toUpperCase()}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                <p>
                  <strong>Continent:</strong> {targetCountry.continent} ·{" "}
                  <strong>Capital:</strong> {targetCountry.capital ?? "No single universal capital"}
                </p>
                <p>
                  <strong>Languages:</strong> {targetCountry.languages.join(", ")}
                </p>
                {dossier ? (
                  <p className="muted">
                    <strong>Traveler:</strong> {dossier.persona}
                  </p>
                ) : null}
                <div className="pt-1.5">
                  <Link
                    href={`/countries/${targetCountry.slug}`}
                    className="inline-link font-semibold"
                  >
                    Open {targetCountry.name} geography cheat-sheet →
                  </Link>
                </div>
              </div>
            </div>
          </details>

          <BonusRounds
            key={`${targetCountry.code}-${roundCounter}`}
            targetCode={targetCountry.code}
            seed={`${initialGameDate}-${mode}-${roundCounter}`}
            onComplete={handleBonusComplete}
          />

          <ShareScoreCard
            heading={
              isDailyRound
                ? `Daily Result · #${puzzleNumber}`
                : "Unlimited Round Complete"
            }
            score={state.score}
            summaryLine={
              state.status === "won"
                ? `Solved on clue ${state.solvedOnClue}/${state.totalClues} with ${misses} ${
                    misses === 1 ? "miss" : "misses"
                  }${bonusStamps !== undefined ? ` · ${bonusStamps}/3 bonus stamps` : ""}`
                : state.closestKm !== null
                  ? `Closest miss: ${state.closestKm.toLocaleString("en-US")} km away`
                  : "Revealed before making a guess"
            }
            shareText={shareText}
            globalStats={globalStats}
            nextPlaylistStep={nextPlaylistStep}
            onPlayAgain={
              !isDailyRound
                ? () =>
                    startFreshRound({
                      nextVariant: "unlimited",
                      nextContinent: continent,
                      nextCounter: roundCounter + 1,
                      excludeCodes: [...recentUnlimitedCodes, state.targetCode],
                    })
                : undefined
            }
            playAgainLabel="Next random country →"
          />

          {isDailyRound && mode === "daily" ? (
            <div className="sheet flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <p className="text-sm font-medium">
                Want to keep guessing right now? Play infinite cultural dossiers by continent.
              </p>
              <Link href="/play/unlimited" className="btn btn-primary min-h-10 px-4 py-2 text-sm">
                Play Unlimited Mode →
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
