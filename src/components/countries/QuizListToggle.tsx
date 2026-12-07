"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";

export interface QuizListCountry {
  code: string;
  slug: string;
  name: string;
  flag: string;
  continent: string;
  region: string;
  capital: string | null;
  areaKm2: number;
  neighborCount: number;
  landlocked: boolean;
  island: boolean;
}

interface Props {
  listSlug: string;
  listTitle: string;
  countries: QuizListCountry[];
  ranked?: boolean;
}

const COUNTRY_ALIASES: Record<string, string[]> = {
  AE: ["uae", "emirates"],
  AG: ["antigua", "antigua barbuda"],
  BA: ["bosnia", "bosnia herzegovina"],
  BN: ["brunei darussalam"],
  BS: ["the bahamas"],
  CD: ["drc", "dr congo", "democratic republic of the congo", "democratic republic of congo", "congo kinshasa"],
  CF: ["car", "central african rep"],
  CG: ["congo", "congo brazzaville", "republic of congo"],
  CI: ["ivory coast", "cote divoire", "cote d ivoire"],
  CV: ["cabo verde"],
  CZ: ["czech republic"],
  DO: ["dominican rep"],
  FM: ["federated states of micronesia", "fsm"],
  GB: ["uk", "britain", "great britain", "u k"],
  GM: ["the gambia"],
  KN: ["saint kitts and nevis", "saint kitts", "st kitts", "st kitts nevis"],
  KP: ["dprk", "democratic peoples republic of korea"],
  KR: ["republic of korea"],
  LA: ["lao", "lao pdr"],
  LC: ["saint lucia", "st lucia"],
  MK: ["macedonia"],
  MM: ["myanmar", "burma"],
  NL: ["holland", "the netherlands"],
  PG: ["png"],
  PH: ["the philippines"],
  PS: ["state of palestine"],
  RU: ["russian federation"],
  ST: ["sao tome", "sao tome principe", "sao tome and principe"],
  SY: ["syrian arab republic"],
  SZ: ["swaziland"],
  TL: ["east timor", "timor leste"],
  TR: ["turkey", "turkiye"],
  TT: ["trinidad", "trinidad tobago"],
  TZ: ["united republic of tanzania"],
  US: ["usa", "us", "u s", "u s a", "united states of america", "america"],
  VA: ["vatican", "holy see"],
  VC: ["saint vincent and the grenadines", "saint vincent", "st vincent", "st vincent grenadines"],
  VN: ["viet nam"],
};

function normalizeAnswer(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’‘ʼ`.,()/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function QuizListToggle({ listSlug, listTitle, countries, ranked = false }: Props) {
  const [quizActive, setQuizActive] = useState(false);
  const [foundCodes, setFoundCodes] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [showFlags, setShowFlags] = useState(false);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const trackedRef = useRef(false);

  const total = countries.length;
  const foundSet = useMemo(() => new Set(foundCodes), [foundCodes]);
  const allFound = foundCodes.length === total && total > 0;
  const finished = allFound || revealed;

  // Map normalized accepted names/aliases -> country code (scoped strictly to this list).
  const lookup = useMemo(() => {
    const map = new Map<string, QuizListCountry>();
    for (const country of countries) {
      const variants = new Set<string>([
        country.name,
        country.slug.replace(/-/g, " "),
        country.name.replace(/\s*\([^)]*\)/g, ""),
        ...(COUNTRY_ALIASES[country.code] ?? []),
      ]);
      if (country.name.startsWith("St. ")) {
        variants.add(`Saint ${country.name.slice(4)}`);
      }
      for (const variant of variants) {
        const key = normalizeAnswer(variant);
        if (key && !map.has(key)) {
          map.set(key, country);
        }
      }
    }
    return map;
  }, [countries]);

  useEffect(() => {
    if (!quizActive || finished) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [quizActive, finished]);

  useEffect(() => {
    if (quizActive && !finished) {
      inputRef.current?.focus();
    }
  }, [quizActive, finished]);

  useEffect(() => {
    if (quizActive && finished && !trackedRef.current) {
      trackedRef.current = true;
      trackEvent("list_quiz_complete");
    }
  }, [quizActive, finished]);

  function startQuiz() {
    setQuizActive(true);
    setFoundCodes([]);
    setRevealed(false);
    setInput("");
    setFeedback(null);
    setElapsedSec(0);
    trackedRef.current = false;
  }

  function exitQuiz() {
    setQuizActive(false);
    setRevealed(false);
    setInput("");
    setFeedback(null);
  }

  function handleInputChange(value: string) {
    setInput(value);
    const key = normalizeAnswer(value);
    if (!key) {
      setFeedback(null);
      return;
    }
    const match = lookup.get(key);
    if (!match) return;
    if (foundSet.has(match.code)) {
      setFeedback(`Already found ${match.name}.`);
      return;
    }
    setFoundCodes((prev) => [...prev, match.code]);
    setInput("");
    setFeedback(`Matched ${match.flag} ${match.name}!`);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const key = normalizeAnswer(input);
    if (!key) return;
    const match = lookup.get(key);
    if (!match) {
      setFeedback(`"${input.trim()}" is not on this list.`);
      return;
    }
    if (foundSet.has(match.code)) {
      setFeedback(`Already found ${match.name}.`);
      setInput("");
      return;
    }
    setFoundCodes((prev) => [...prev, match.code]);
    setInput("");
    setFeedback(`Matched ${match.flag} ${match.name}!`);
  }

  const percent = total > 0 ? Math.round((foundCodes.length / total) * 100) : 0;

  return (
    <section aria-labelledby="list-quiz-heading" className="space-y-6">
      <div className="sheet flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="min-w-0">
          <h2 id="list-quiz-heading" className="subheading">
            {quizActive ? `Recall quiz: ${listTitle}` : `All ${total} countries — or test your memory`}
          </h2>
          <p className="mt-1 text-sm muted">
            {quizActive
              ? "Type any matching country name below — valid answers lock in automatically, accent-insensitive."
              : "Hide the names to turn this reference table into a timed GeoGrid recall drill."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {!quizActive ? (
            <button type="button" onClick={startQuiz} className="btn btn-primary">
              Quiz Yourself (Hide Names)
            </button>
          ) : (
            <>
              <button type="button" onClick={startQuiz} className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm">
                Restart timer
              </button>
              <button type="button" onClick={exitQuiz} className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm">
                Show reference table
              </button>
            </>
          )}
        </div>
      </div>

      {quizActive ? (
        <div className="sheet space-y-5 p-5 sm:p-6" data-quiz-list={listSlug}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-4">
              <p className="font-display text-2xl font-bold text-ink" aria-live="polite">
                {foundCodes.length} / {total} found
              </p>
              <p className="text-sm font-semibold tabular-nums muted">Time: {formatTimer(elapsedSec)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowFlags((prev) => !prev)}
                aria-pressed={showFlags}
                className="segment text-xs"
              >
                {showFlags ? "Flags: shown" : "Show flags as hints"}
              </button>
              {!finished ? (
                <button
                  type="button"
                  onClick={() => {
                    setRevealed(true);
                    setFeedback(null);
                  }}
                  className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm"
                >
                  Give up &amp; reveal
                </button>
              ) : null}
            </div>
          </div>

          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-paper-deep"
            role="progressbar"
            aria-valuenow={foundCodes.length}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-label="Quiz progress"
          >
            <div
              className="h-full rounded-full bg-teal transition-all duration-200"
              style={{ width: `${percent}%` }}
            />
          </div>

          {!finished ? (
            <form onSubmit={handleSubmit} className="space-y-2">
              <label htmlFor={`quiz-input-${listSlug}`} className="block text-sm font-semibold">
                Type a country name
              </label>
              <div className="flex flex-wrap gap-2.5">
                <input
                  ref={inputRef}
                  id={`quiz-input-${listSlug}`}
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={input}
                  onChange={(event) => handleInputChange(event.target.value)}
                  placeholder="Start typing a country (e.g. Switzerland, Côte d’Ivoire)…"
                  className="min-w-0 flex-1 rounded-md border border-rule bg-paper px-4 py-2.5 text-base text-ink placeholder:text-ink-soft/75 focus:border-teal focus:outline-none"
                />
                <button type="submit" className="btn btn-primary min-h-11 px-5 text-sm">
                  Check
                </button>
              </div>
              {feedback ? (
                <p role="status" className="text-sm font-medium text-teal">
                  {feedback}
                </p>
              ) : null}
            </form>
          ) : (
            <div className="rounded-md border border-teal/30 bg-teal-wash/60 p-4 sm:p-5">
              <p className="font-display text-xl font-bold text-ink">
                {allFound
                  ? `Clean sweep! You named all ${total} countries in ${formatTimer(elapsedSec)}.`
                  : `Finished with ${foundCodes.length} of ${total} (${percent}%) in ${formatTimer(elapsedSec)}.`}
              </p>
              <p className="mt-1 text-sm muted">
                {allFound
                  ? "Ready to put that recall to work in a live daily puzzle?"
                  : "Missed countries are highlighted below — click any country to inspect its borders and GeoGrid traits."}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/play/grid" className="btn btn-primary min-h-10 px-4 py-1.5 text-sm">
                  Play Geo Rarity Grid
                </Link>
                <Link href="/play/unlimited" className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm">
                  Play Unlimited Dossier
                </Link>
                <button type="button" onClick={startQuiz} className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm">
                  Try again
                </button>
              </div>
            </div>
          )}

          <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {countries.map((country, index) => {
              const isFound = foundSet.has(country.code);
              const isMissed = !isFound && revealed;
              return (
                <li
                  key={country.code}
                  className={
                    isFound
                      ? "flex items-center justify-between gap-2 rounded-md border border-teal/40 bg-teal-wash/55 px-3.5 py-2.5"
                      : isMissed
                        ? "flex items-center justify-between gap-2 rounded-md border border-air-red/40 bg-paper px-3.5 py-2.5"
                        : "flex items-center justify-between gap-2 rounded-md border border-dashed border-rule bg-paper/70 px-3.5 py-2.5"
                  }
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-6 shrink-0 text-xs font-bold tabular-nums muted">#{index + 1}</span>
                    {isFound || isMissed ? (
                      <Link
                        href={`/countries/${country.slug}`}
                        className="truncate font-semibold text-ink underline decoration-rule underline-offset-2 hover:text-teal"
                      >
                        <span aria-hidden="true" className="mr-1.5">
                          {country.flag}
                        </span>
                        {country.name}
                      </Link>
                    ) : (
                      <span className="text-sm muted">
                        {showFlags ? (
                          <>
                            <span aria-hidden="true" className="mr-1.5 text-base">
                              {country.flag}
                            </span>
                            {country.continent}
                          </>
                        ) : (
                          "••••••••"
                        )}
                      </span>
                    )}
                  </span>
                  {isFound ? (
                    <span className="shrink-0 text-xs font-bold text-teal">Found</span>
                  ) : isMissed ? (
                    <span className="shrink-0 text-xs font-bold text-air-red">Missed</span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="sheet overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ledger">
              <thead>
                <tr>
                  <th scope="col" className="w-12">
                    {ranked ? "Rank" : "#"}
                  </th>
                  <th scope="col">Country</th>
                  <th scope="col">Region</th>
                  <th scope="col">Capital</th>
                  <th scope="col" className="num">
                    Borders
                  </th>
                  <th scope="col" className="num">
                    Area (km²)
                  </th>
                </tr>
              </thead>
              <tbody>
                {countries.map((country, index) => (
                  <tr key={country.code}>
                    <td className="text-sm font-semibold tabular-nums muted">{index + 1}</td>
                    <td>
                      <Link href={`/countries/${country.slug}`} className="inline-link font-semibold">
                        <span aria-hidden="true" className="mr-2">
                          {country.flag}
                        </span>
                        {country.name}
                      </Link>
                      {country.landlocked ? (
                        <span className="ml-2 inline-block rounded bg-paper-deep px-1.5 py-0.5 text-xs font-medium text-ink-soft">
                          Landlocked
                        </span>
                      ) : country.island ? (
                        <span className="ml-2 inline-block rounded bg-teal-wash px-1.5 py-0.5 text-xs font-medium text-teal">
                          Island
                        </span>
                      ) : null}
                    </td>
                    <td className="text-sm muted">
                      {country.continent}
                      <span className="hidden sm:inline"> · {country.region}</span>
                    </td>
                    <td className="text-sm muted">{country.capital ?? "—"}</td>
                    <td className="num text-sm tabular-nums">{country.neighborCount}</td>
                    <td className="num text-sm tabular-nums">{country.areaKm2.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
