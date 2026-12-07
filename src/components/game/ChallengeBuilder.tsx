"use client";

import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import Link from "@/components/shared/Link";
import { trackEvent } from "@/lib/analytics/google-analytics";
import { countryByCode } from "@/lib/countries";
import {
  encodeChallengeHash,
  validateChallengeDraft,
} from "@/lib/game/challenge-codec";
import { createUgcChallenge, fetchDossiers } from "@/lib/game/client-api";
import type { ChallengeClueInput, DossiersMap } from "@/lib/game/types";
import { SITE } from "@/lib/seo/site";
import { CountryAutocomplete } from "./CountryAutocomplete";

const DEFAULT_CLUE_LABELS = [
  "First hello",
  "On the table",
  "Daily rhythm",
  "Outside the window",
  "What keeps us busy",
  "When we celebrate",
  "On the compass",
  "Shape on the map",
];

function blankClues(): ChallengeClueInput[] {
  return DEFAULT_CLUE_LABELS.slice(0, 5).map((label) => ({ label, text: "" }));
}

interface CreatedLink {
  path: string;
  fullUrl: string;
  mode: "d1" | "hash";
  creatorName: string;
  clueCount: number;
}

export function ChallengeBuilder() {
  const formId = useId();
  const [dossiers, setDossiers] = useState<DossiersMap | null>(null);
  const [countryCode, setCountryCode] = useState("");
  const [clues, setClues] = useState<ChallengeClueInput[]>(blankClues);
  const [creatorName, setCreatorName] = useState("");
  const [touchedClues, setTouchedClues] = useState<Record<number, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedLink | null>(null);
  const [copiedMode, setCopiedMode] = useState<"url" | "invite" | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchDossiers()
      .then((map) => {
        if (!cancelled) setDossiers(map);
      })
      .catch(() => {
        // Non-fatal: users can still author custom clues manually.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedCountry = countryCode ? countryByCode(countryCode) : null;

  const populateSuggestions = (code: string) => {
    const entry = dossiers?.[code];
    if (entry && entry.clues.length >= 5) {
      setClues(
        entry.clues.slice(0, 8).map((c) => ({
          label: c.label,
          text: c.text,
        })),
      );
      setTouchedClues({});
    }
  };

  const handlePickCountry = (code: string) => {
    setCountryCode(code);
    setCreated(null);
    setSubmitError(null);
    const entry = dossiers?.[code];
    if (entry && entry.clues.length >= 5) {
      setClues(
        entry.clues.slice(0, 8).map((c) => ({
          label: c.label,
          text: c.text,
        })),
      );
      setTouchedClues({});
    }
  };

  const validation = useMemo(
    () =>
      validateChallengeDraft({
        countryCode,
        creatorName,
        clues,
      }),
    [countryCode, creatorName, clues],
  );

  const markClueTouched = (index: number) => {
    setTouchedClues((prev) => (prev[index] ? prev : { ...prev, [index]: true }));
  };

  const updateClue = (index: number, patch: Partial<ChallengeClueInput>) => {
    setClues((prev) =>
      prev.map((clue, idx) => (idx === index ? { ...clue, ...patch } : clue)),
    );
    markClueTouched(index);
    setSubmitError(null);
  };

  const removeClue = (index: number) => {
    if (clues.length <= 5) return;
    setClues((prev) => prev.filter((_, idx) => idx !== index));
    setTouchedClues((prev) => {
      const next: Record<number, boolean> = {};
      for (const [key, val] of Object.entries(prev)) {
        const idx = Number(key);
        if (idx < index) next[idx] = val;
        else if (idx > index) next[idx - 1] = val;
      }
      return next;
    });
  };

  const addClue = () => {
    if (clues.length >= 8) return;
    const label = DEFAULT_CLUE_LABELS[clues.length] ?? `Clue ${clues.length + 1}`;
    setClues((prev) => [...prev, { label, text: "" }]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);
    setSubmitError(null);

    if (!validation.valid || !validation.sanitized) {
      setSubmitError(validation.errors[0] ?? "Please check the form fields above.");
      return;
    }

    const sanitized = validation.sanitized;
    setSubmitting(true);

    const apiResult = await createUgcChallenge(sanitized);
    setSubmitting(false);

    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : SITE.origin;

    if (apiResult.ok) {
      trackEvent("challenge_create", sanitized.clues.length);
      setCreated({
        path: apiResult.path,
        fullUrl: `${origin}${apiResult.path}`,
        mode: "d1",
        creatorName: sanitized.creatorName,
        clueCount: sanitized.clues.length,
      });
      return;
    }

    // If API rejected due to validation (400), show exact server message instead of bypassing.
    if (!apiResult.transient) {
      setSubmitError(apiResult.error);
      return;
    }

    // Graceful stateless fallback when D1 / Worker API is temporarily unavailable.
    const token = encodeChallengeHash(sanitized);
    const fallbackPath = `/play/c/custom#c=${token}`;
    trackEvent("challenge_create", sanitized.clues.length);
    setCreated({
      path: fallbackPath,
      fullUrl: `${origin}${fallbackPath}`,
      mode: "hash",
      creatorName: sanitized.creatorName,
      clueCount: sanitized.clues.length,
    });
  };

  const copyText = async (text: string, kind: "url" | "invite") => {
    trackEvent("share_score");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(kind);
      window.setTimeout(() => setCopiedMode(null), 2400);
    } catch {
      setCopiedMode(null);
    }
  };

  if (created) {
    const inviteText = `Can you guess where I'm from? Try ${created.creatorName}'s ${created.clueCount}-clue Passport Challenge:\n${created.fullUrl}`;
    return (
      <div className="sheet space-y-5 p-5 sm:p-7" role="region" aria-label="Challenge link ready">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
              Challenge Sealed &amp; Ready
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold">
              Send your link to friends!
            </h2>
            <p className="mt-1 text-sm muted">
              {created.mode === "d1"
                ? "Short link saved with live friend solve-rate & average score tracking."
                : "Created as a direct self-contained link (works immediately, zero login required)."}
            </p>
          </div>
          <div className="stamp">
            <span className="stamp-meta">FRIEND CHALLENGE</span>
            <span className="stamp-country text-xl">READY</span>
          </div>
        </div>

        <div className="rounded-md border border-rule bg-paper p-3.5">
          <p className="text-xs font-bold uppercase tracking-[0.06em] muted">
            Shareable challenge URL
          </p>
          <p className="mt-1 break-all font-mono text-sm text-ink">{created.fullUrl}</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => copyText(created.fullUrl, "url")}
            className="btn btn-primary"
          >
            {copiedMode === "url" ? "✓ Link copied!" : "Copy link"}
          </button>
          <button
            type="button"
            onClick={() => copyText(inviteText, "invite")}
            className="btn btn-ghost"
          >
            {copiedMode === "invite" ? "✓ Invite copied!" : "Copy invite message"}
          </button>
          <Link href={created.path} className="btn btn-ghost">
            Preview challenge →
          </Link>
          <button
            type="button"
            onClick={() => {
              setCreated(null);
              setCountryCode("");
              setClues(blankClues());
              setTouchedClues({});
              setSubmitAttempted(false);
              setSubmitError(null);
            }}
            className="btn btn-ghost"
          >
            Create another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Step 1: Pick your country */}
      <section className="sheet p-5 sm:p-7" aria-labelledby={`${formId}-step1`}>
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">Step 1 of 3</p>
        <h2 id={`${formId}-step1`} className="mt-1 font-display text-xl font-bold">
          Choose the mystery country
        </h2>
        <p className="mt-1 text-sm muted">
          Pick your home country, heritage, or favorite destination from all 197 countries. We&apos;ll pre-fill 8 editable cultural clues for you.
        </p>

        <div className="mt-4">
          <CountryAutocomplete
            key={countryCode || "empty"}
            label="Secret answer country"
            value={countryCode}
            placeholder="Search any of 197 countries…"
            onSelect={handlePickCountry}
            clearOnSelect={false}
          />
        </div>

        {selectedCountry ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-teal/35 bg-teal-wash/55 px-3.5 py-2.5 text-sm">
            <span className="font-semibold">
              Selected: {selectedCountry.flag} {selectedCountry.name} ({selectedCountry.region})
            </span>
            {dossiers?.[selectedCountry.code] ? (
              <button
                type="button"
                onClick={() => populateSuggestions(selectedCountry.code)}
                className="inline-link text-xs font-bold"
              >
                Reload suggested clues
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Step 2: Customize 5–8 clues */}
      <section className="sheet p-5 sm:p-7" aria-labelledby={`${formId}-step2`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">Step 2 of 3</p>
            <h2 id={`${formId}-step2`} className="mt-1 font-display text-xl font-bold">
              Personalize your clues ({clues.length}/8)
            </h2>
            <p className="mt-1 text-sm muted">
              Keep 5 to 8 clues in order from hardest to easiest. Avoid naming the country or its capital — we check automatically!
            </p>
          </div>
          {clues.length < 8 ? (
            <button
              type="button"
              onClick={addClue}
              className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm"
            >
              + Add clue
            </button>
          ) : null}
        </div>

        <ol className="mt-5 space-y-4">
          {clues.map((clue, index) => {
            const rawClueError = validation.clueErrors[index];
            const showClueError = Boolean(
              rawClueError &&
                (submitAttempted ||
                  touchedClues[index] ||
                  (Boolean(countryCode) && clue.text.trim().length > 0)),
            );
            const clueError = showClueError ? rawClueError : undefined;
            return (
              <li
                key={index}
                className={[
                  "rounded-md border p-3.5 sm:p-4",
                  clueError
                    ? "border-air-red bg-air-red/5"
                    : "border-rule bg-paper/65",
                ].join(" ")}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="shrink-0 rounded-full bg-teal px-2.5 py-0.5 text-xs font-bold text-card">
                      #{index + 1}
                    </span>
                    <label htmlFor={`${formId}-label-${index}`} className="sr-only">
                      Clue {index + 1} title
                    </label>
                    <input
                      id={`${formId}-label-${index}`}
                      type="text"
                      maxLength={40}
                      value={clue.label}
                      onChange={(event) => updateClue(index, { label: event.target.value })}
                      onBlur={() => markClueTouched(index)}
                      placeholder="Clue label (e.g. Favorite dish)"
                      className="min-h-9 w-full max-w-xs rounded border border-rule bg-card px-2.5 py-1 text-sm font-semibold text-ink focus:border-teal focus:outline-none"
                    />
                  </div>
                  {clues.length > 5 ? (
                    <button
                      type="button"
                      onClick={() => removeClue(index)}
                      className="text-xs font-semibold text-air-red hover:underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                <label htmlFor={`${formId}-text-${index}`} className="sr-only">
                  Clue {index + 1} description
                </label>
                <textarea
                  id={`${formId}-text-${index}`}
                  rows={2}
                  maxLength={220}
                  value={clue.text}
                  onChange={(event) => updateClue(index, { text: event.target.value })}
                  onBlur={() => markClueTouched(index)}
                  placeholder="Write a personal or cultural clue without naming the country or capital…"
                  className="mt-2.5 w-full rounded border border-rule bg-card px-3 py-2 text-base text-ink placeholder:text-ink-soft/70 focus:border-teal focus:outline-none"
                />

                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {clueError ? (
                    <span className="font-semibold text-air-red" role="alert">
                      {clueError}
                    </span>
                  ) : (
                    <span className="muted">No links, emails, phone numbers, or spoilers.</span>
                  )}
                  <span className="tabular-nums muted">{clue.text.length}/220</span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Step 3: Sign & Publish */}
      <section className="sheet p-5 sm:p-7" aria-labelledby={`${formId}-step3`}>
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">Step 3 of 3</p>
        <h2 id={`${formId}-step3`} className="mt-1 font-display text-xl font-bold">
          Sign your passport &amp; get a link
        </h2>
        <div className="mt-4 max-w-md">
          <label htmlFor={`${formId}-creator`} className="mb-1.5 block text-sm font-semibold">
            Your nickname (shown to friends)
          </label>
          <input
            id={`${formId}-creator`}
            type="text"
            required
            maxLength={40}
            value={creatorName}
            onChange={(event) => {
              setCreatorName(event.target.value);
              setSubmitError(null);
            }}
            placeholder="e.g. Maya, Alex from Austin, Coach Sam"
            className="min-h-11 w-full rounded-md border-[1.5px] border-rule bg-card px-3.5 py-2 text-base text-ink focus:border-teal focus:outline-none"
          />
        </div>

        {submitError ? (
          <p className="mt-3 text-sm font-semibold text-air-red" role="alert">
            {submitError}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Sealing challenge…" : "Create shareable challenge"}
          </button>
          <span className="text-xs muted">
            Zero sign-up · Free forever · Spoiler-checked before sharing
          </span>
        </div>
      </section>
    </form>
  );
}
