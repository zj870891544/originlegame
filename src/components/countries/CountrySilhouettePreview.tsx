"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/Link";

interface SilhouetteEntry {
  vb: string;
  d: string;
}

type SilhouetteMap = Record<string, SilhouetteEntry>;

let silhouetteCache: SilhouetteMap | null = null;
let silhouetteRequest: Promise<SilhouetteMap> | null = null;

function loadSilhouettes(): Promise<SilhouetteMap> {
  if (silhouetteCache) return Promise.resolve(silhouetteCache);
  if (!silhouetteRequest) {
    silhouetteRequest = fetch("/data/silhouettes.json")
      .then((response) => {
        if (!response.ok) throw new Error(`Failed to fetch silhouettes (${response.status})`);
        return response.json() as Promise<SilhouetteMap>;
      })
      .then((data) => {
        silhouetteCache = data;
        return data;
      })
      .catch((error) => {
        silhouetteRequest = null;
        throw error;
      });
  }
  return silhouetteRequest;
}

interface Props {
  code: string;
  name: string;
  continent: string;
}

export function CountrySilhouettePreview({ code, name, continent }: Props) {
  const [loadedMap, setLoadedMap] = useState<SilhouetteMap | null>(() => silhouetteCache);
  const [loadFailed, setLoadFailed] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (loadedMap) return;
    let active = true;
    loadSilhouettes()
      .then((map) => {
        if (active) setLoadedMap(map);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [loadedMap]);

  const entry = loadedMap?.[code] ?? null;
  const status: "loading" | "ready" | "error" = loadedMap ? (entry ? "ready" : "error") : loadFailed ? "error" : "loading";

  return (
    <section aria-labelledby="silhouette-heading" className="sheet p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="silhouette-heading" className="subheading">
          Map silhouette
        </h2>
        <span className="rounded-full bg-teal-wash px-2.5 py-0.5 text-xs font-semibold text-teal">
          Worldle &amp; Originle
        </span>
      </div>

      <div className="mt-4 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-md border border-rule bg-paper p-5">
        {hidden ? (
          <div className="text-center">
            <p className="font-display text-lg font-semibold text-ink">Outline hidden</p>
            <p className="mt-1 max-w-[26ch] text-sm muted">
              Picture {name}&apos;s shape ({continent}) in your head, then reveal to check.
            </p>
          </div>
        ) : status === "ready" && entry ? (
          <svg
            viewBox={entry.vb}
            role="img"
            aria-label={`Map silhouette outline of ${name}`}
            className="h-full max-h-48 w-full max-w-[14rem] drop-shadow-[0_2px_6px_rgba(29,43,42,0.12)]"
          >
            <path
              d={entry.d}
              fill="var(--color-teal)"
              stroke="var(--color-ink)"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
          </svg>
        ) : status === "error" ? (
          <p className="text-sm muted">Outline preview unavailable offline.</p>
        ) : (
          <p className="text-sm muted">Loading outline…</p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setHidden((prev) => !prev)}
          aria-pressed={hidden}
          className="btn btn-ghost min-h-10 px-4 py-1.5 text-sm"
        >
          {hidden ? "Reveal silhouette" : "Hide silhouette quiz"}
        </button>
        <Link href="/play/silhouette" className="inline-link text-sm font-semibold">
          Play outline mode
        </Link>
      </div>
    </section>
  );
}
