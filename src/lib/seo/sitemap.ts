import type { MetadataRoute } from "next";
import { ALL_LIST_SLUGS } from "@/lib/countries/lists";
import { ALL_COUNTRY_SLUGS } from "@/lib/countries/profiles";
import type { PuzzleSummary } from "@/lib/db/puzzles";
import type { GameDate } from "@/lib/time/game-day";
import { absoluteUrl } from "./site";
import { PUZZLE_GUIDE_EDITED, puzzleGuideModified } from "./puzzle";

/** Editorial launch dates for interactive suites and reference hubs — never a build or request time. */
export const SUITE_LAUNCH_EDITED = "2026-12-07";

/** Evergreen pages with the date of their last editorial change, never a request or build time. */
const STATIC_PAGES: [path: string, edited: string][] = [
  ["/how-to-play", "2026-11-05"],
  ["/originle-score-calculator", "2026-11-05"],
  ["/originle-solver", "2026-10-20"],
  ["/guess-where-im-from-game", "2026-11-05"],
  ["/games-like-originle", "2026-11-05"],
  ["/about", "2026-10-20"],
  ["/privacy", SUITE_LAUNCH_EDITED],
  ["/terms", "2026-10-15"],
];

/** Public playable modes (intentionally excludes noindex `/play/c/[id]` friend challenge pages). */
const PLAY_PAGES: [path: string, edited: string, changeFrequency: "daily" | "weekly", priority: number][] = [
  ["/play", SUITE_LAUNCH_EDITED, "daily", 0.9],
  ["/play/unlimited", SUITE_LAUNCH_EDITED, "weekly", 0.85],
  ["/play/food", SUITE_LAUNCH_EDITED, "daily", 0.8],
  ["/play/language", SUITE_LAUNCH_EDITED, "daily", 0.8],
  ["/play/silhouette", SUITE_LAUNCH_EDITED, "daily", 0.8],
  ["/play/border-hop", SUITE_LAUNCH_EDITED, "daily", 0.85],
  ["/play/grid", SUITE_LAUNCH_EDITED, "daily", 0.85],
  ["/play/create", SUITE_LAUNCH_EDITED, "weekly", 0.8],
];

/** Multi-game geography solver hub and specialized solver pages. */
const SOLVER_PAGES: [path: string, edited: string, priority: number][] = [
  ["/solver", SUITE_LAUNCH_EDITED, 0.85],
  ["/globle-solver", SUITE_LAUNCH_EDITED, 0.8],
  ["/worldle-solver", SUITE_LAUNCH_EDITED, 0.8],
  ["/travle-solver", SUITE_LAUNCH_EDITED, 0.8],
  ["/geogrid-solver", SUITE_LAUNCH_EDITED, 0.8],
];

function latestChange(puzzles: PuzzleSummary[], edited?: string): string | undefined {
  return puzzles.reduce<string | undefined>((latest, puzzle) =>
    !latest || puzzle.updatedAt > latest ? puzzle.updatedAt : latest, edited);
}

/** Missing data must not manufacture a new lastmod on every visit or midnight. */
export function buildSitemap(puzzles: PuzzleSummary[], today: GameDate): MetadataRoute.Sitemap {
  const latest = latestChange(puzzles, PUZZLE_GUIDE_EDITED);
  const dailyRecord = puzzles.find((puzzle) => puzzle.gameDate === today)?.updatedAt;
  const daily = dailyRecord ? puzzleGuideModified(dailyRecord) : undefined;
  const modified = (value: string | undefined) => value ? { lastModified: value } : {};
  return [
    { url: absoluteUrl("/"), ...modified(latestChange(puzzles.slice(0, 8), PUZZLE_GUIDE_EDITED)), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/today"), ...modified(daily), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/hints"), ...modified(daily), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/archive"), ...modified(latest), changeFrequency: "daily", priority: 0.8 },
    ...PLAY_PAGES.map(([path, edited, changeFrequency, priority]) => ({
      url: absoluteUrl(path),
      lastModified: edited,
      changeFrequency,
      priority,
    })),
    ...SOLVER_PAGES.map(([path, edited, priority]) => ({
      url: absoluteUrl(path),
      lastModified: edited,
      priority,
    })),
    { url: absoluteUrl("/countries"), lastModified: SUITE_LAUNCH_EDITED, priority: 0.8 },
    ...ALL_COUNTRY_SLUGS.map((slug) => ({
      url: absoluteUrl(`/countries/${slug}`),
      lastModified: SUITE_LAUNCH_EDITED,
      priority: 0.65,
    })),
    { url: absoluteUrl("/lists"), lastModified: SUITE_LAUNCH_EDITED, priority: 0.8 },
    ...ALL_LIST_SLUGS.map((slug) => ({
      url: absoluteUrl(`/lists/${slug}`),
      lastModified: SUITE_LAUNCH_EDITED,
      priority: 0.7,
    })),
    ...STATIC_PAGES.map(([path, edited]) => ({ url: absoluteUrl(path), lastModified: edited })),
    ...puzzles.map((puzzle) => ({ url: absoluteUrl(`/archive/${puzzle.number}`), lastModified: puzzleGuideModified(puzzle.updatedAt) })),
  ];
}
