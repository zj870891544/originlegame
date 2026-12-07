"use client";

import type { SilhouetteEntry } from "@/lib/game/types";

interface SilhouetteSvgProps {
  entry: SilhouetteEntry | null | undefined;
  /** Accessible label — NEVER pass the country name while the puzzle is unsolved. */
  label?: string;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<SilhouetteSvgProps["size"]>, string> = {
  sm: "h-36 w-36",
  md: "h-48 w-48 sm:h-56 sm:w-56",
  lg: "h-56 w-56 sm:h-64 sm:w-64",
};

/** Crisp country outline renderer using `vb` & `d` from `/data/silhouettes.json`. */
export function SilhouetteSvg({
  entry,
  label = "Mystery country map silhouette",
  size = "md",
  loading = false,
}: SilhouetteSvgProps) {
  return (
    <div className="flex items-center justify-center rounded-md border border-rule bg-paper/90 p-4">
      {loading || !entry ? (
        <div
          className={`${SIZE_CLASSES[size]} flex items-center justify-center rounded text-sm muted`}
          role="status"
        >
          {loading ? "Loading map outline…" : "Map outline unavailable"}
        </div>
      ) : (
        <svg
          viewBox={entry.vb}
          role="img"
          aria-label={label}
          className={`${SIZE_CLASSES[size]} max-w-full drop-shadow-[0_2px_6px_rgba(29,43,42,0.14)]`}
        >
          <path
            d={entry.d}
            fill="var(--color-teal)"
            stroke="var(--color-ink)"
            strokeWidth="0.7"
            strokeLinejoin="round"
            fillRule="evenodd"
          />
        </svg>
      )}
    </div>
  );
}
