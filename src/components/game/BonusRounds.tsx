"use client";

import { useMemo, useState } from "react";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { buildBonusRounds } from "@/lib/game/dossier-engine";

interface BonusRoundsProps {
  targetCode: string;
  seed: string;
  onComplete?: (stampsEarned: number) => void;
}

/**
 * 1-tap post-dossier 3-round micro-quiz (Capital or Region -> Flag Match -> Land Neighbor / Island).
 * Awards up to 3 bonus passport stamps.
 */
export function BonusRounds({ targetCode, seed, onComplete }: BonusRoundsProps) {
  const rounds = useMemo(() => buildBonusRounds(targetCode, seed), [targetCode, seed]);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { optionId: string; correct: boolean }>>({});

  if (rounds.length === 0) return null;

  const answeredCount = Object.keys(answers).length;
  const allDone = answeredCount >= rounds.length;
  const stampsEarned = Object.values(answers).filter((a) => a.correct).length;
  const current = rounds[Math.min(step, rounds.length - 1)];
  const currentAnswer = current ? answers[current.id] : undefined;

  const handlePick = (optionId: string, isCorrect: boolean) => {
    if (!current || currentAnswer) return;
    const nextAnswers = { ...answers, [current.id]: { optionId, correct: isCorrect } };
    setAnswers(nextAnswers);
    const nextDoneCount = Object.keys(nextAnswers).length;
    if (nextDoneCount >= rounds.length) {
      const earned = Object.values(nextAnswers).filter((a) => a.correct).length;
      trackEvent("bonus_complete", Math.max(1, earned));
      onComplete?.(earned);
    }
  };

  return (
    <section
      aria-label="Passport Bonus Rounds"
      className="sheet border-teal/35 bg-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
            Passport Bonus Stamps
          </p>
          <h3 className="mt-0.5 font-display text-xl font-semibold">
            {allDone
              ? `Bonus complete · ${stampsEarned}/${rounds.length} stamps earned`
              : current.title}
          </h3>
        </div>
        <div className="flex items-center gap-1.5" aria-label={`${stampsEarned} of 3 bonus stamps`}>
          {rounds.map((r, idx) => {
            const ans = answers[r.id];
            return (
              <span
                key={r.id}
                className={[
                  "inline-flex h-8 w-8 items-center justify-center rounded-full border text-sm font-bold",
                  ans?.correct
                    ? "border-teal bg-teal text-card"
                    : ans
                      ? "border-air-red/50 bg-air-red/10 text-air-red"
                      : idx === step
                        ? "border-ink bg-paper text-ink"
                        : "border-rule bg-paper/50 text-ink-soft",
                ].join(" ")}
              >
                {ans?.correct ? "★" : ans ? "×" : idx + 1}
              </span>
            );
          })}
        </div>
      </div>

      {allDone ? (
        <div className="mt-4 space-y-2.5">
          {rounds.map((r) => {
            const ans = answers[r.id];
            return (
              <div
                key={r.id}
                className="flex items-start justify-between gap-3 rounded-md border border-rule bg-paper/75 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{r.title}</p>
                  <p className="mt-0.5 muted">{r.explanation}</p>
                </div>
                <span
                  className={`shrink-0 font-bold ${
                    ans?.correct ? "text-teal" : "text-air-red"
                  }`}
                >
                  {ans?.correct ? "★ Stamp" : "Missed"}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-4">
          <p className="text-base font-medium text-ink">{current.prompt}</p>
          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
            {current.options.map((opt, idx) => {
              const isPicked = currentAnswer?.optionId === opt.id;
              const revealed = Boolean(currentAnswer);
              const isFlagRound = current.kind === "flag";

              let style =
                "border-rule bg-paper/70 text-ink hover:border-teal hover:bg-teal-wash/40";
              if (revealed) {
                if (opt.isCorrect) {
                  style = "border-teal bg-teal-wash text-ink ring-1 ring-teal";
                } else if (isPicked) {
                  style = "border-air-red bg-air-red/10 text-air-red";
                } else {
                  style = "border-rule bg-paper/40 text-ink-soft opacity-70";
                }
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={revealed}
                  aria-label={
                    isFlagRound && !revealed
                      ? `Flag choice ${idx + 1}`
                      : opt.label
                  }
                  onClick={() => handlePick(opt.id, opt.isCorrect)}
                  className={[
                    "flex min-h-12 w-full items-center justify-center gap-2.5 rounded-md border-[1.5px] px-4 py-2.5 text-left font-semibold transition-colors",
                    style,
                  ].join(" ")}
                >
                  {isFlagRound ? (
                    <span className="flex flex-col items-center gap-1 py-1">
                      <span className="text-4xl leading-none" aria-hidden="true">
                        {opt.flag}
                      </span>
                      {revealed ? (
                        <span className="text-xs font-semibold">{opt.label}</span>
                      ) : null}
                    </span>
                  ) : (
                    <>
                      {opt.flag ? (
                        <span className="text-xl leading-none" aria-hidden="true">
                          {opt.flag}
                        </span>
                      ) : null}
                      <span className="min-w-0 flex-1">{opt.label}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {currentAnswer ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-rule bg-paper px-3.5 py-2.5">
              <p className="text-sm font-medium">
                <span
                  className={`mr-1.5 font-bold ${
                    currentAnswer.correct ? "text-teal" : "text-air-red"
                  }`}
                >
                  {currentAnswer.correct ? "★ Correct!" : "Not quite."}
                </span>
                {current.explanation}
              </p>
              {step < rounds.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="btn btn-primary min-h-9 px-4 py-1.5 text-sm"
                >
                  Next bonus →
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
