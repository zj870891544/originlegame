"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { countryByCode } from "@/lib/countries";
import { decodeChallengeHash } from "@/lib/game/challenge-codec";
import {
  fetchUgcChallenge,
  postUgcChallengeResult,
} from "@/lib/game/client-api";
import {
  COMPASS_ARROWS,
  MAX_DOSSIER_GUESSES,
  buildChallengeClues,
  buildDossierShareText,
  createDossierState,
  giveUpDossier,
  nextCluePointCost,
  revealNextClue,
  submitDossierGuess,
} from "@/lib/game/dossier-engine";
import type {
  ChallengeDetail,
  ChallengeResultSummary,
  DossierGameState,
} from "@/lib/game/types";
import { SITE } from "@/lib/seo/site";
import { BonusRounds } from "./BonusRounds";
import { CountryAutocomplete } from "./CountryAutocomplete";
import { ShareScoreCard } from "./ShareScoreCard";

interface ChallengePlayerProps {
  challengeId: string;
}

const HEAT_STYLES: Record<string, string> = {
  neighbor: "border-air-red bg-air-red/12 text-air-red",
  scorching: "border-air-red/60 bg-air-red/10 text-air-red",
  hot: "border-gold/70 bg-gold/15 text-ink",
  warm: "border-gold/45 bg-gold/10 text-ink",
  cool: "border-air-blue/45 bg-air-blue/10 text-air-blue",
  cold: "border-rule bg-paper text-ink-soft",
};

export function ChallengePlayer({ challengeId }: ChallengePlayerProps) {
  const [challenge, setChallenge] = useState<ChallengeDetail | null>(null);
  const [statusLoad, setStatusLoad] = useState<"loading" | "ready" | "not-found">("loading");
  const [state, setState] = useState<DossierGameState | null>(null);
  const [friendStats, setFriendStats] = useState<ChallengeResultSummary | null>(null);
  const [bonusStamps, setBonusStamps] = useState<number | undefined>(undefined);

  const startedRef = useRef(false);
  const submittedResultRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const hash = typeof window !== "undefined" ? window.location.hash : "";
      const hashDecoded = hash ? decodeChallengeHash(hash) : null;

      if (challengeId === "custom" && hashDecoded) {
        if (!cancelled) {
          setChallenge(hashDecoded);
          setState(
            createDossierState({
              mode: "challenge",
              targetCode: hashDecoded.countryCode,
              totalClues: hashDecoded.clues.length,
            }),
          );
          setStatusLoad("ready");
        }
        return;
      }

      const fetched = await fetchUgcChallenge(challengeId);
      if (cancelled) return;

      const resolved = fetched ?? hashDecoded;
      if (!resolved) {
        setStatusLoad("not-found");
        return;
      }

      setChallenge(resolved);
      setFriendStats(
        resolved.source === "api"
          ? { plays: resolved.plays, solves: resolved.solves, avgScore: resolved.avgScore }
          : null,
      );
      setState(
        createDossierState({
          mode: "challenge",
          targetCode: resolved.countryCode,
          totalClues: resolved.clues.length,
        }),
      );
      setStatusLoad("ready");
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [challengeId]);

  const clues = useMemo(
    () => (challenge ? buildChallengeClues(challenge.id, challenge.clues) : []),
    [challenge],
  );

  const excludedGuessCodes = useMemo(
    () => new Set(state?.guesses.map((g) => g.code) ?? []),
    [state],
  );

  const shareText = useMemo(() => {
    if (!state || !challenge) return "";
    const url =
      typeof window !== "undefined"
        ? window.location.href
        : `${SITE.origin}/play/c/${challenge.id}`;
    return buildDossierShareText({
      state,
      bonusStamps,
      challengeUrl: url,
      creatorName: challenge.creatorName,
    });
  }, [state, challenge, bonusStamps]);

  if (statusLoad === "loading") {
    return (
      <div className="sheet p-6" role="status" aria-live="polite">
        <p className="font-display text-xl font-semibold">Unsealing friend challenge…</p>
        <div className="mt-4 h-24 animate-pulse rounded-md bg-paper-deep/70" />
      </div>
    );
  }

  if (statusLoad === "not-found" || !challenge || !state) {
    return (
      <div className="sheet space-y-4 p-6" role="alert">
        <h2 className="font-display text-2xl font-bold">Challenge not found</h2>
        <p className="muted">
          This friend challenge link may have expired or been copied incompletely. Ask your friend to resend it — or jump right into today&apos;s global mystery!
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/play" className="btn btn-primary">
            Play today&apos;s global mystery
          </Link>
          <Link href="/play/create" className="btn btn-ghost">
            Make your own challenge
          </Link>
        </div>
      </div>
    );
  }

  const targetCountry = countryByCode(challenge.countryCode);
  const visibleClues = clues.slice(0, state.revealedCount);
  const misses = state.guesses.filter((g) => !g.correct).length;
  const guessesLeft = Math.max(0, MAX_DOSSIER_GUESSES - state.guesses.length);
  const nextCost = nextCluePointCost(state.revealedCount, misses, state.totalClues);
  const isFinished = state.status !== "playing";

  const markStarted = () => {
    if (!startedRef.current) {
      startedRef.current = true;
      trackEvent("play_start");
    }
  };

  const reportFinish = (nextState: DossierGameState) => {
    if (nextState.status === "playing") return;
    trackEvent("challenge_complete", nextState.solvedOnClue ?? undefined);
    if (challenge.source === "api" && !submittedResultRef.current) {
      submittedResultRef.current = true;
      void postUgcChallengeResult(challenge.id, {
        solved: nextState.status === "won",
        score: nextState.score,
      }).then((summary) => {
        if (summary) setFriendStats(summary);
      });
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
    reportFinish(next);
  };

  const handleGiveUp = () => {
    if (isFinished) return;
    markStarted();
    const next = giveUpDossier(state);
    setState(next);
    reportFinish(next);
  };

  const solveRate =
    friendStats && friendStats.plays > 0
      ? Math.round((friendStats.solves / friendStats.plays) * 100)
      : null;

  return (
    <div className="min-w-0 space-y-6">
      <div className="sheet p-4 sm:p-7">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
              Friend Passport Challenge
            </p>
            <p className="mt-1 font-display text-xl font-bold text-ink">
              Guess where {challenge.creatorName} is from
            </p>
            {friendStats && friendStats.plays > 0 ? (
              <p className="mt-0.5 text-xs font-semibold muted">
                {friendStats.plays.toLocaleString("en-US")}{" "}
                {friendStats.plays === 1 ? "friend" : "friends"} played ·{" "}
                {solveRate}% solved · Avg {friendStats.avgScore.toLocaleString("en-US")} pts
              </p>
            ) : null}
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

        {/* Clues */}
        <ol className="mt-5 space-y-3" aria-label="Friend challenge clues">
          {visibleClues.map((clue, index) => (
            <li key={clue.id} className="rounded-md border border-rule bg-paper/75 p-4">
              <span className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
                Clue {index + 1} · {clue.label}
              </span>
              <p className="mt-2 text-base leading-relaxed text-ink">{clue.text}</p>
            </li>
          ))}
        </ol>

        {!isFinished && state.revealedCount < state.totalClues ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed border-rule bg-card px-4 py-3">
            <p className="text-sm muted">
              Open <strong className="text-ink">Clue {state.revealedCount + 1}</strong>{" "}
              ({clues[state.revealedCount]?.label}) for{" "}
              <strong className="text-ink">−{nextCost.toLocaleString("en-US")} pts</strong>.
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

        {/* Guesses */}
        {state.guesses.length > 0 ? (
          <ul className="mt-5 space-y-2" aria-label="Submitted guesses">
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
                    <span>{guess.distanceKm.toLocaleString("en-US")} km</span>
                    {guess.direction ? (
                      <span className="rounded bg-card/80 px-2 py-0.5 text-xs font-bold text-ink">
                        {COMPASS_ARROWS[guess.direction]} {guess.direction}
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
        ) : null}

        {/* Guess Input */}
        {!isFinished ? (
          <div className="mt-6 border-t border-rule pt-5">
            <CountryAutocomplete
              label={`Guess ${challenge.creatorName}'s country`}
              placeholder="Type a country name…"
              excludedCodes={excludedGuessCodes}
              onSelect={handleGuess}
              submitLabel="Submit guess"
              clearOnSelect
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs muted">
              <span>3 guesses max · Border distance + compass direction on every miss.</span>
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
      </div>

      {/* Post-game */}
      {isFinished && targetCountry ? (
        <div className="space-y-5" role="region" aria-label="Challenge result">
          <details open className="envelope">
            <summary>
              <span className="font-display text-lg font-semibold">
                {challenge.creatorName}&apos;s Country Revealed
              </span>
              <span className="envelope-action">
                <span className="when-closed">Show</span>
                <span className="when-open">Hide</span>
              </span>
            </summary>
            <div className="envelope-body flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
              <div className="stamp">
                <span className="stamp-meta">FRIEND CHALLENGE</span>
                <span className="stamp-country">
                  {targetCountry.flag} {targetCountry.name}
                </span>
                <span className="stamp-meta">{targetCountry.region.toUpperCase()}</span>
              </div>
              <div className="min-w-0 flex-1 space-y-1.5 text-sm">
                {friendStats && friendStats.plays > 0 ? (
                  <p className="font-semibold text-teal">
                    {friendStats.plays.toLocaleString("en-US")}{" "}
                    {friendStats.plays === 1 ? "friend" : "friends"} played ·{" "}
                    {solveRate}% solved · Avg {friendStats.avgScore.toLocaleString("en-US")} pts
                  </p>
                ) : null}
                <p>
                  <strong>Capital:</strong> {targetCountry.capital ?? "No single universal capital"} ·{" "}
                  <strong>Languages:</strong> {targetCountry.languages.join(", ")}
                </p>
                <div className="pt-1">
                  <Link
                    href={`/countries/${targetCountry.slug}`}
                    className="inline-link font-semibold"
                  >
                    Read {targetCountry.name} country guide →
                  </Link>
                </div>
              </div>
            </div>
          </details>

          <BonusRounds
            targetCode={targetCountry.code}
            seed={`challenge-${challenge.id}`}
            onComplete={setBonusStamps}
          />

          <ShareScoreCard
            heading={`${challenge.creatorName}'s Challenge Result`}
            score={state.score}
            summaryLine={
              state.status === "won"
                ? `Guessed ${challenge.creatorName}'s country on clue ${state.solvedOnClue}/${state.totalClues}`
                : state.closestKm !== null
                  ? `Closest miss: ${state.closestKm.toLocaleString("en-US")} km away`
                  : "Revealed early"
            }
            shareText={shareText}
            showCreateChallengeCta
          />

          {/* Viral Loop Card */}
          <div className="sheet flex flex-wrap items-center justify-between gap-4 border-teal/40 bg-teal-wash/45 p-5 sm:p-6">
            <div className="min-w-0">
              <h3 className="font-display text-xl font-bold">
                Now stump {challenge.creatorName} back!
              </h3>
              <p className="mt-1 text-sm muted">
                Build your own 5–8 clue &ldquo;Guess Where I&apos;m From&rdquo; puzzle in 30 seconds, or play today&apos;s global Passport Dossier.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/play/create" className="btn btn-primary">
                Make your own challenge
              </Link>
              <Link href="/play" className="btn btn-ghost">
                Play today&apos;s global mystery
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
