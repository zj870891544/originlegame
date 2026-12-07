"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { countryByCode } from "@/lib/countries";
import { SOLVER_COUNTRIES } from "@/lib/solver";
import {
  DEFAULT_MAX_ROUTES,
  MAX_WAYPOINTS,
  findShortestBorderRoutes,
  type RouteResult,
} from "@/lib/solver/route-finder";

interface RouteExample {
  label: string;
  startCode: string;
  endCode: string;
}

const POPULAR_EXAMPLES: readonly RouteExample[] = [
  { label: "🇫🇷 France → 🇮🇳 India", startCode: "FR", endCode: "IN" },
  { label: "🇿🇦 South Africa → 🇪🇬 Egypt", startCode: "ZA", endCode: "EG" },
  { label: "🇦🇷 Argentina → 🇨🇴 Colombia", startCode: "AR", endCode: "CO" },
  { label: "🇵🇹 Portugal → 🇩🇪 Germany", startCode: "PT", endCode: "DE" },
  { label: "🇪🇸 Spain → 🇨🇳 China", startCode: "ES", endCode: "CN" },
];

const fieldClass = "min-h-11 w-full min-w-0 rounded border-[1.5px] border-rule bg-card px-3 py-2 text-base";

export function TravleRouteSolver() {
  const id = useId();
  const [startCode, setStartCode] = useState("FR");
  const [endCode, setEndCode] = useState("IN");
  const [excludeCodes, setExcludeCodes] = useState<string[]>([]);
  const [mustIncludeCodes, setMustIncludeCodes] = useState<string[]>([]);
  const [excludePicker, setExcludePicker] = useState("");
  const [waypointPicker, setWaypointPicker] = useState("");
  const [result, setResult] = useState<RouteResult | null>(() =>
    findShortestBorderRoutes({ startCode: "FR", endCode: "IN", maxRoutes: DEFAULT_MAX_ROUTES }),
  );

  const compute = (start: string, end: string, excluded: string[], waypoints: string[], fireEvent = true) => {
    const next = findShortestBorderRoutes({
      startCode: start,
      endCode: end,
      excludeCodes: excluded,
      mustIncludeCodes: waypoints,
      maxRoutes: DEFAULT_MAX_ROUTES,
    });
    setResult(next);
    if (fireEvent) trackEvent("solver_run");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    compute(startCode, endCode, excludeCodes, mustIncludeCodes, true);
  };

  const handleSwap = () => {
    setStartCode(endCode);
    setEndCode(startCode);
    compute(endCode, startCode, excludeCodes, mustIncludeCodes, true);
  };

  const addExcluded = (code: string) => {
    if (!code || code === startCode || code === endCode || excludeCodes.includes(code) || excludeCodes.length >= 10) return;
    const nextExcluded = [...excludeCodes, code];
    const nextWaypoints = mustIncludeCodes.filter((wp) => wp !== code);
    setExcludeCodes(nextExcluded);
    setMustIncludeCodes(nextWaypoints);
    setExcludePicker("");
    compute(startCode, endCode, nextExcluded, nextWaypoints, true);
  };

  const removeExcluded = (code: string) => {
    const nextExcluded = excludeCodes.filter((item) => item !== code);
    setExcludeCodes(nextExcluded);
    compute(startCode, endCode, nextExcluded, mustIncludeCodes, true);
  };

  const addWaypoint = (code: string) => {
    if (!code || code === startCode || code === endCode || mustIncludeCodes.includes(code) || mustIncludeCodes.length >= MAX_WAYPOINTS) return;
    const nextWaypoints = [...mustIncludeCodes, code];
    const nextExcluded = excludeCodes.filter((ex) => ex !== code);
    setMustIncludeCodes(nextWaypoints);
    setExcludeCodes(nextExcluded);
    setWaypointPicker("");
    compute(startCode, endCode, nextExcluded, nextWaypoints, true);
  };

  const removeWaypoint = (code: string) => {
    const nextWaypoints = mustIncludeCodes.filter((item) => item !== code);
    setMustIncludeCodes(nextWaypoints);
    compute(startCode, endCode, excludeCodes, nextWaypoints, true);
  };

  const applyExample = (example: RouteExample) => {
    setStartCode(example.startCode);
    setEndCode(example.endCode);
    setExcludeCodes([]);
    setMustIncludeCodes([]);
    compute(example.startCode, example.endCode, [], [], true);
  };

  const primaryRoute = result?.routes[0];
  const alternativeRoutes = result?.routes.slice(1) ?? [];

  return (
    <div className="sheet p-5 sm:p-7">
      <div className="mb-6 border-b border-rule pb-4">
        <p className="text-xs font-bold uppercase tracking-[0.08em] muted">Popular Travle routes</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {POPULAR_EXAMPLES.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => applyExample(example)}
              className="min-h-9 rounded-full border border-rule bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-teal hover:bg-teal-wash/50 sm:text-sm"
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="min-w-0">
            <label htmlFor={`${id}-start`} className="mb-1.5 block text-sm font-semibold">
              Start country
            </label>
            <select
              id={`${id}-start`}
              required
              value={startCode}
              onChange={(event) => {
                const next = event.target.value;
                setStartCode(next);
                setExcludeCodes((prev) => prev.filter((c) => c !== next));
                setMustIncludeCodes((prev) => prev.filter((c) => c !== next));
              }}
              className={fieldClass}
            >
              <option value="">Choose start country</option>
              {SOLVER_COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            className="btn btn-ghost min-h-11 px-3.5 text-sm"
            aria-label="Swap start and destination countries"
          >
            ⇄ Swap
          </button>

          <div className="min-w-0">
            <label htmlFor={`${id}-end`} className="mb-1.5 block text-sm font-semibold">
              Destination country
            </label>
            <select
              id={`${id}-end`}
              required
              value={endCode}
              onChange={(event) => {
                const next = event.target.value;
                setEndCode(next);
                setExcludeCodes((prev) => prev.filter((c) => c !== next));
                setMustIncludeCodes((prev) => prev.filter((c) => c !== next));
              }}
              className={fieldClass}
            >
              <option value="">Choose destination</option>
              {SOLVER_COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="min-w-0 rounded border border-rule bg-paper/70 p-3.5">
            <label htmlFor={`${id}-exclude`} className="mb-1.5 block text-sm font-semibold">
              Exclude / block countries (optional)
            </label>
            <select
              id={`${id}-exclude`}
              value={excludePicker}
              onChange={(event) => addExcluded(event.target.value)}
              className={fieldClass}
            >
              <option value="">+ Block a country from routes…</option>
              {SOLVER_COUNTRIES.filter(
                (country) => country.code !== startCode && country.code !== endCode && !excludeCodes.includes(country.code),
              ).map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
            {excludeCodes.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {excludeCodes.map((code) => {
                  const country = countryByCode(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => removeExcluded(code)}
                      className="inline-flex items-center gap-1 rounded-full border border-air-red/40 bg-card px-2.5 py-1 text-xs font-semibold text-air-red hover:bg-air-red hover:text-card"
                      aria-label={`Remove excluded country ${country?.name ?? code}`}
                    >
                      {country?.flag} {country?.name ?? code} ×
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="min-w-0 rounded border border-rule bg-paper/70 p-3.5">
            <label htmlFor={`${id}-waypoint`} className="mb-1.5 block text-sm font-semibold">
              Must pass through (optional, max {MAX_WAYPOINTS})
            </label>
            <select
              id={`${id}-waypoint`}
              value={waypointPicker}
              disabled={mustIncludeCodes.length >= MAX_WAYPOINTS}
              onChange={(event) => addWaypoint(event.target.value)}
              className={fieldClass}
            >
              <option value="">+ Add required waypoint…</option>
              {SOLVER_COUNTRIES.filter(
                (country) => country.code !== startCode && country.code !== endCode && !mustIncludeCodes.includes(country.code),
              ).map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name}
                </option>
              ))}
            </select>
            {mustIncludeCodes.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {mustIncludeCodes.map((code) => {
                  const country = countryByCode(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => removeWaypoint(code)}
                      className="inline-flex items-center gap-1 rounded-full border border-teal/40 bg-teal-wash px-2.5 py-1 text-xs font-semibold text-teal hover:bg-teal hover:text-card"
                      aria-label={`Remove waypoint ${country?.name ?? code}`}
                    >
                      {country?.flag} {country?.name ?? code} ×
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button type="submit" className="btn btn-primary">
            Find shortest border route
          </button>
          {(excludeCodes.length > 0 || mustIncludeCodes.length > 0) && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setExcludeCodes([]);
                setMustIncludeCodes([]);
                compute(startCode, endCode, [], [], true);
              }}
            >
              Clear blocks & waypoints
            </button>
          )}
        </div>
      </form>

      <div className="mt-7" role="status" aria-live="polite" aria-atomic="true">
        {result?.status === "found" && primaryRoute && (
          <div className="rounded border border-teal/30 bg-teal-wash/45 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-xl font-semibold text-ink">
                {result.totalHops === 0
                  ? "0 intermediate guesses needed — direct neighbors!"
                  : `${result.totalHops} intermediate ${result.totalHops === 1 ? "guess" : "guesses"} needed`}
              </p>
              <span className="text-xs font-bold uppercase tracking-[0.06em] text-teal">
                {result.borderCrossings} border {result.borderCrossings === 1 ? "crossing" : "crossings"}
              </span>
            </div>

            <ol className="mt-4 flex flex-wrap items-center gap-2" aria-label="Shortest land-border route">
              {primaryRoute.countries.map((country, idx) => {
                const isEndpoint = idx === 0 || idx === primaryRoute.countries.length - 1;
                return (
                  <li key={`${country.code}-${idx}`} className="flex items-center gap-2">
                    <div
                      className={
                        isEndpoint
                          ? "inline-flex items-center gap-1.5 rounded-full border-2 border-teal bg-teal px-3 py-1.5 text-sm font-semibold text-card"
                          : "inline-flex items-center gap-1.5 rounded-full border border-rule bg-card px-3 py-1.5 text-sm font-semibold text-ink"
                      }
                    >
                      <Link
                        href={`/countries/${country.slug}`}
                        className={isEndpoint ? "hover:underline" : "text-teal hover:underline"}
                      >
                        {country.flag} {country.name}
                      </Link>
                      {!isEndpoint && excludeCodes.length < 10 && (
                        <button
                          type="button"
                          onClick={() => addExcluded(country.code)}
                          title={`Exclude ${country.name} to see detour`}
                          aria-label={`Exclude ${country.name} and recalculate route`}
                          className="ml-0.5 rounded-full px-1 text-xs muted hover:bg-air-red/15 hover:text-air-red"
                        >
                          ×
                        </button>
                      )}
                    </div>
                    {idx < primaryRoute.countries.length - 1 && (
                      <span aria-hidden="true" className="font-semibold text-teal">
                        →
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>

            {primaryRoute.intermediateCount > 0 && (
              <p className="mt-3 text-xs muted">
                Tip: Click × on any intermediate country chip to block it and reveal the next-best detour.
              </p>
            )}
          </div>
        )}

        {result?.status === "same" && (
          <p className="rounded border border-rule bg-paper p-4 text-sm sm:text-base">{result.message}</p>
        )}

        {result && (result.status === "no-path" || result.status === "invalid") && (
          <div className="rounded border border-air-red/30 bg-paper p-4 sm:p-5">
            <p className="font-display text-lg font-semibold text-ink">{result.message}</p>
            {result.suggestions && result.suggestions.length > 0 && (
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm muted">
                {result.suggestions.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {alternativeRoutes.length > 0 && (
        <section aria-label="Alternative shortest routes" className="mt-5">
          <h3 className="text-sm font-bold uppercase tracking-[0.08em] muted">
            Alternative shortest routes ({result?.totalHops} intermediate {result?.totalHops === 1 ? "guess" : "guesses"})
          </h3>
          <ul className="mt-3 space-y-2.5">
            {alternativeRoutes.map((route, idx) => (
              <li key={route.codes.join("-")} className="rounded border border-rule bg-paper p-3 text-sm">
                <span className="mr-2 font-semibold muted">Option {idx + 2}:</span>
                <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  {route.countries.map((country, cIdx) => (
                    <span key={`${country.code}-${cIdx}`} className="inline-flex items-center gap-1.5">
                      <Link href={`/countries/${country.slug}`} className="inline-link">
                        {country.flag} {country.name}
                      </Link>
                      {cIdx < route.countries.length - 1 && <span aria-hidden="true" className="muted">→</span>}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4 text-sm">
        <p className="muted">Want to test your own border-chain instincts without hints?</p>
        <Link href="/play/border-hop" className="inline-link font-semibold">
          Play Border Hop →
        </Link>
      </div>
    </div>
  );
}
