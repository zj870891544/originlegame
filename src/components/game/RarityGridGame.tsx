"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { countryByCode } from "@/lib/countries";
import {
  getDailyStats,
  getGridRarity,
  postDailyStats,
  postGridRarity,
} from "@/lib/game/client-api";
import {
  GRID_MAX_GUESSES,
  buildRarityGridShareText,
  checkGridCellAnswer,
  computeCellRarity,
  generateRarityGrid,
  getDailyRarityGrid,
  scoreRarityGrid,
  type RarityGridBoard,
  type RarityTier,
} from "@/lib/game/rarity-grid";
import { getDailyPuzzleNumber } from "@/lib/game/rng";
import {
  getDailyCompletion,
  getDailyPlaylistStatus,
  saveDailyCompletion,
} from "@/lib/game/storage";
import type { DailyStatsResponse, GridRarityResponse } from "@/lib/game/types";
import { formatLongDate, type GameDate } from "@/lib/time/game-day";
import { CountryAutocomplete } from "./CountryAutocomplete";
import { DailyPlaylistBar } from "./DailyPlaylistBar";
import { ShareScoreCard } from "./ShareScoreCard";

interface RarityGridGameProps {
  initialGameDate: GameDate;
}

const TIER_STYLES: Record<RarityTier, string> = {
  mythical: "bg-air-red text-card",
  epic: "bg-air-blue text-card",
  rare: "bg-teal text-card",
  uncommon: "bg-ink text-card",
  common: "bg-paper-deep text-ink",
};

export function RarityGridGame({ initialGameDate }: RarityGridGameProps) {
  const [variant, setVariant] = useState<"daily" | "unlimited">("daily");
  const [roundCounter, setRoundCounter] = useState(0);
  const [board, setBoard] = useState<RarityGridBoard>(() =>
    getDailyRarityGrid(initialGameDate),
  );
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [triesUsed, setTriesUsed] = useState(0);
  const [activeCellIndex, setActiveCellIndex] = useState<number | null>(0);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [rarityData, setRarityData] = useState<GridRarityResponse | null>(null);
  const [globalStats, setGlobalStats] = useState<DailyStatsResponse | null>(null);

  const startedRef = useRef(false);
  const reportedRef = useRef(false);

  // Fetch today's live pick counts for daily mode
  useEffect(() => {
    if (variant !== "daily") return;
    let cancelled = false;
    getGridRarity(initialGameDate).then((data) => {
      if (!cancelled && data) setRarityData(data);
    });
    return () => {
      cancelled = true;
    };
  }, [variant, initialGameDate]);

  const filledCount = Object.keys(answers).length;
  const triesLeft = Math.max(0, GRID_MAX_GUESSES - triesUsed);
  const isFinished = gaveUp || filledCount >= 9 || triesLeft <= 0;

  const usedCodes = useMemo(
    () => new Set(Object.values(answers)),
    [answers],
  );

  const scoreSummary = useMemo(
    () =>
      scoreRarityGrid({
        board,
        answers,
        rarity: variant === "daily" ? rarityData : null,
      }),
    [board, answers, variant, rarityData],
  );

  const activeCell =
    !isFinished && activeCellIndex !== null ? board.cells[activeCellIndex] ?? null : null;

  const finalizeRound = (
    nextAnswers: Record<number, string>,
    nextTriesUsed: number,
  ) => {
    const nextFilled = Object.keys(nextAnswers).length;
    trackEvent("play_complete", Math.min(9, Math.max(1, nextFilled)));

    if (variant !== "daily") return;

    const alreadySaved = getDailyCompletion("grid", initialGameDate);
    const picks = Object.entries(nextAnswers).map(([idx, countryCode]) => ({
      cellIndex: Number(idx),
      countryCode,
    }));

    const finishWithRarity = (latestRarity: GridRarityResponse | null) => {
      if (latestRarity) setRarityData(latestRarity);
      const computed = scoreRarityGrid({
        board,
        answers: nextAnswers,
        rarity: latestRarity,
      });

      if (!alreadySaved && !reportedRef.current) {
        reportedRef.current = true;
        saveDailyCompletion("grid", {
          gameDate: initialGameDate,
          score: computed.score,
          solved: nextFilled === 9,
          cellsFilled: nextFilled,
        });
        const solvedClue =
          nextFilled === 9 ? Math.min(8, Math.max(1, nextTriesUsed - 8)) : 0;
        void postDailyStats({
          mode: "grid",
          gameDate: initialGameDate,
          score: computed.score,
          solvedClue,
        }).then((stats) => {
          if (stats) setGlobalStats(stats);
        });
      } else {
        void getDailyStats("grid", initialGameDate, computed.score).then((stats) => {
          if (stats) setGlobalStats(stats);
        });
      }
    };

    if (!alreadySaved && !reportedRef.current && picks.length > 0) {
      void postGridRarity({ gameDate: initialGameDate, picks }).then((res) =>
        finishWithRarity(res ?? rarityData),
      );
    } else {
      finishWithRarity(rarityData);
    }
  };

  const findNextEmptyCell = (
    currentAnswers: Record<number, string>,
    fromIndex: number,
  ): number | null => {
    for (let offset = 1; offset <= 9; offset += 1) {
      const candidate = (fromIndex + offset) % 9;
      if (!currentAnswers[candidate]) return candidate;
    }
    return null;
  };

  const handleCellPick = (code: string) => {
    if (isFinished || activeCellIndex === null) return;
    const cell = board.cells[activeCellIndex];
    if (!cell || answers[activeCellIndex]) return;

    if (!startedRef.current) {
      startedRef.current = true;
      trackEvent("play_start");
    }

    const nextTries = triesUsed + 1;
    trackEvent("play_guess", Math.min(9, nextTries));

    const check = checkGridCellAnswer(cell, code);
    if (!check.valid) {
      setTriesUsed(nextTries);
      setFeedbackError(check.reason);
      if (nextTries >= GRID_MAX_GUESSES) {
        setActiveCellIndex(null);
        finalizeRound(answers, nextTries);
      }
      return;
    }

    const nextAnswers = { ...answers, [activeCellIndex]: code };
    setAnswers(nextAnswers);
    setTriesUsed(nextTries);
    setFeedbackError(null);

    const nextFilled = Object.keys(nextAnswers).length;
    if (nextFilled >= 9 || nextTries >= GRID_MAX_GUESSES) {
      setActiveCellIndex(null);
      finalizeRound(nextAnswers, nextTries);
    } else {
      setActiveCellIndex(findNextEmptyCell(nextAnswers, activeCellIndex));
    }
  };

  const handleGiveUp = () => {
    if (isFinished) return;
    setGaveUp(true);
    setActiveCellIndex(null);
    setFeedbackError(null);
    finalizeRound(answers, triesUsed);
  };

  const switchMode = (nextVariant: "daily" | "unlimited") => {
    const nextCounter = roundCounter + 1;
    setVariant(nextVariant);
    setRoundCounter(nextCounter);
    setBoard(
      nextVariant === "daily"
        ? getDailyRarityGrid(initialGameDate)
        : generateRarityGrid(`unlimited:${initialGameDate}:${nextCounter}:${Math.random()}`),
    );
    setAnswers({});
    setTriesUsed(0);
    setActiveCellIndex(0);
    setFeedbackError(null);
    setGaveUp(false);
    setGlobalStats(null);
    startedRef.current = false;
  };

  const shareText = useMemo(
    () =>
      buildRarityGridShareText({
        board,
        answers,
        rarity: variant === "daily" ? rarityData : null,
        score: scoreSummary.score,
        gameDate: variant === "daily" ? initialGameDate : undefined,
        topPercent: globalStats?.topPercent,
        totalPlays: globalStats?.totalPlays,
      }),
    [board, answers, variant, rarityData, scoreSummary.score, initialGameDate, globalStats],
  );

  const nextPlaylistStep = useMemo(() => {
    if (variant !== "daily") return null;
    return getDailyPlaylistStatus(initialGameDate, "grid").nextStep;
  }, [variant, initialGameDate]);

  return (
    <div className="min-w-0 space-y-6">
      <DailyPlaylistBar gameDate={initialGameDate} activeStep="grid" />

      {/* Daily / Unlimited Toggle */}
      <div className="sheet flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="segments" role="group" aria-label="Geo Rarity Grid mode">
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
            ? `Live global rarity · ${formatLongDate(initialGameDate)}`
            : `Unlimited Grid #${roundCounter}`}
        </span>
      </div>

      {/* Main 3x3 Grid Card — zero horizontal overflow on 375px */}
      <div className="sheet p-3 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <span className="font-semibold text-ink">
            Cells filled: <strong>{filledCount}/9</strong> · Tries left:{" "}
            <strong>{triesLeft}/{GRID_MAX_GUESSES}</strong>
          </span>
          <span className="font-semibold text-teal">
            Pick rarer countries for higher scores!
          </span>
        </div>

        <div
          className="grid w-full grid-cols-[minmax(4.5rem,0.82fr)_repeat(3,minmax(0,1fr))] gap-1.5 sm:gap-2.5"
          role="grid"
          aria-label="3 by 3 geography rarity grid"
        >
          {/* Corner status tile */}
          <div className="flex flex-col items-center justify-center rounded-md border border-rule bg-paper/70 p-1.5 text-center sm:p-2.5">
            <span className="font-display text-base font-bold text-teal sm:text-xl">
              {filledCount}/9
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wide muted sm:text-xs">
              {triesLeft} tries
            </span>
          </div>

          {/* 3 Column headers */}
          {board.cols.map((col) => (
            <div
              key={col.id}
              title={col.description}
              className="flex min-w-0 items-center justify-center rounded-md border border-rule bg-paper px-1 py-2 text-center font-semibold text-ink sm:px-2.5 sm:py-3"
            >
              <span className="block break-words text-[11px] leading-tight sm:hidden">
                {col.shortLabel}
              </span>
              <span className="hidden text-xs leading-snug sm:block sm:text-sm">
                {col.label}
              </span>
            </div>
          ))}

          {/* 3 Rows x (1 Row header + 3 Cells) */}
          {board.rows.map((row, rIdx) => (
            <div key={row.id} className="contents">
              <div
                title={row.description}
                className="flex min-w-0 items-center justify-center rounded-md border border-rule bg-paper px-1 py-2 text-center font-semibold text-ink sm:px-2.5 sm:py-3"
              >
                <span className="block break-words text-[11px] leading-tight sm:hidden">
                  {row.shortLabel}
                </span>
                <span className="hidden text-xs leading-snug sm:block sm:text-sm">
                  {row.label}
                </span>
              </div>

              {[0, 1, 2].map((cIdx) => {
                const idx = rIdx * 3 + cIdx;
                const cell = board.cells[idx];
                const pickedCode = answers[idx];
                const pickedCountry = pickedCode ? countryByCode(pickedCode) : null;
                const isSelected = activeCellIndex === idx && !isFinished;
                const rarityInfo =
                  pickedCode
                    ? computeCellRarity(
                        idx,
                        pickedCode,
                        variant === "daily" ? rarityData : null,
                      )
                    : null;

                return (
                  <button
                    key={cell.index}
                    type="button"
                    disabled={isFinished || Boolean(pickedCode)}
                    onClick={() => {
                      setActiveCellIndex(idx);
                      setFeedbackError(null);
                    }}
                    aria-label={
                      pickedCountry
                        ? `${cell.rowCriterion.label} and ${cell.colCriterion.label}: ${pickedCountry.name}`
                        : `Select country for ${cell.rowCriterion.label} and ${cell.colCriterion.label}`
                    }
                    className={[
                      "flex min-h-[4.75rem] min-w-0 flex-col items-center justify-center gap-0.5 rounded-md border-[1.5px] p-1 text-center transition-colors sm:min-h-[6rem] sm:gap-1 sm:p-2",
                      pickedCountry
                        ? "border-teal/50 bg-teal-wash/55 text-ink"
                        : isSelected
                          ? "border-teal bg-teal-wash/35 ring-2 ring-teal/30"
                          : isFinished
                            ? "border-rule bg-paper/50 text-ink-soft"
                            : "border-rule bg-card hover:border-teal hover:bg-paper/60",
                    ].join(" ")}
                  >
                    {pickedCountry ? (
                      <>
                        <span aria-hidden="true" className="text-xl leading-none sm:text-3xl">
                          {pickedCountry.flag}
                        </span>
                        <span className="w-full truncate px-0.5 text-[10px] font-bold leading-tight text-ink sm:text-xs">
                          {pickedCountry.name}
                        </span>
                        {rarityInfo && rarityInfo.isLive && rarityInfo.tier ? (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold leading-none sm:text-[10px] ${TIER_STYLES[rarityInfo.tier]}`}
                          >
                            {rarityInfo.percent}% {rarityInfo.label}
                          </span>
                        ) : isFinished ? (
                          <span className="rounded-full bg-paper px-1.5 py-0.5 text-[9px] font-semibold muted sm:text-[10px]">
                            {variant === "daily" ? "Early pick" : "Matched"}
                          </span>
                        ) : null}
                      </>
                    ) : isFinished ? (
                      <span className="text-[10px] font-semibold muted sm:text-xs">
                        Missed
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-bold sm:text-sm ${
                          isSelected ? "text-teal" : "muted"
                        }`}
                      >
                        {isSelected ? "Pick ↓" : "+"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Active Cell Picker Drawer (inline — mobile keyboard friendly!) */}
        {activeCell && !isFinished ? (
          <div className="mt-5 rounded-md border border-teal/40 bg-paper/85 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">
                Filling:{" "}
                <span className="text-teal">{activeCell.rowCriterion.label}</span>{" "}
                ×{" "}
                <span className="text-teal">{activeCell.colCriterion.label}</span>
              </p>
              <span className="text-xs muted">
                {activeCell.validCodes.length} valid countries
              </span>
            </div>
            <p className="mt-0.5 text-xs muted">
              {activeCell.rowCriterion.description} · {activeCell.colCriterion.description}
            </p>

            <div className="mt-3">
              <CountryAutocomplete
                key={activeCell.index}
                label={`Country matching ${activeCell.rowCriterion.label} and ${activeCell.colCriterion.label}`}
                hideLabel
                placeholder="Type a country for this square…"
                excludedCodes={usedCodes}
                onSelect={handleCellPick}
                submitLabel="Place country"
                clearOnSelect
              />
            </div>

            {feedbackError ? (
              <p className="mt-2.5 text-sm font-semibold text-air-red" role="alert">
                {feedbackError}
              </p>
            ) : null}
          </div>
        ) : null}

        {!isFinished ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs muted">
            <span>Each country can only be used once across all 9 squares.</span>
            <button
              type="button"
              onClick={handleGiveUp}
              className="inline-link text-xs font-semibold"
            >
              Finish &amp; reveal answers
            </button>
          </div>
        ) : null}
      </div>

      {/* End-of-Round Summary & Missed Cell Examples */}
      {isFinished ? (
        <div className="space-y-5" role="region" aria-label="Geo Rarity Grid summary">
          {filledCount < 9 ? (
            <div className="sheet p-5">
              <h3 className="font-display text-lg font-semibold">
                Example answers for missed squares
              </h3>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {board.cells
                  .filter((cell) => !answers[cell.index])
                  .map((cell) => (
                    <li
                      key={cell.index}
                      className="rounded-md border border-rule bg-paper/75 p-3 text-sm"
                    >
                      <p className="font-semibold text-ink">
                        {cell.rowCriterion.label} × {cell.colCriterion.label}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {cell.validCodes.slice(0, 4).map((code) => {
                          const c = countryByCode(code);
                          return (
                            <Link
                              key={code}
                              href={`/countries/${c?.slug ?? code.toLowerCase()}`}
                              className="inline-link text-xs font-semibold"
                            >
                              {c?.flag} {c?.name ?? code}
                            </Link>
                          );
                        })}
                        {cell.validCodes.length > 4 ? (
                          <span className="text-xs muted">
                            +{cell.validCodes.length - 4} more
                          </span>
                        ) : null}
                      </div>
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}

          <ShareScoreCard
            heading={
              variant === "daily"
                ? `Daily Rarity Grid #${getDailyPuzzleNumber(initialGameDate)}`
                : "Unlimited Rarity Grid"
            }
            score={scoreSummary.score}
            summaryLine={`${filledCount}/9 squares filled${
              scoreSummary.avgRarityPercent !== null
                ? ` · Avg pick rarity ${scoreSummary.avgRarityPercent}%`
                : variant === "daily"
                  ? " · Early-player rarity estimate"
                  : " · Practice mode estimate"
            }`}
            shareText={shareText}
            globalStats={globalStats}
            nextPlaylistStep={nextPlaylistStep}
            onPlayAgain={() => switchMode("unlimited")}
            playAgainLabel="New 3×3 grid →"
          />
        </div>
      ) : null}
    </div>
  );
}
