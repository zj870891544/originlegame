import Link from "@/components/shared/Link";

interface ModeCard {
  href: string;
  icon: string;
  title: string;
  tagline: string;
}

const PLAY_MODES: readonly ModeCard[] = [
  {
    href: "/play",
    icon: "🛂",
    title: "Daily Cultural Dossier",
    tagline: "8 progressive clues · 3 guesses · Bonus stamps",
  },
  {
    href: "/play/unlimited",
    icon: "🌍",
    title: "Unlimited Mode",
    tagline: "Endless rounds across 197 countries & continent filters",
  },
  {
    href: "/play/border-hop",
    icon: "🧭",
    title: "Border Hop",
    tagline: "Connect two countries via the shortest land-border chain",
  },
  {
    href: "/play/grid",
    icon: "🧩",
    title: "Geo Rarity Grid",
    tagline: "3×3 country trivia matrix with live global rarity %",
  },
  {
    href: "/play/food",
    icon: "🍽️",
    title: "Guess by Food",
    tagline: "Signature dishes & culinary clues first",
  },
  {
    href: "/play/language",
    icon: "🗣️",
    title: "Guess by Language",
    tagline: "Scripts, greetings & linguistics clues first",
  },
  {
    href: "/play/silhouette",
    icon: "🗺️",
    title: "Guess by Silhouette",
    tagline: "Map outlines with border distance & compass arrows",
  },
  {
    href: "/play/create",
    icon: "✉️",
    title: "Make a Friend Challenge",
    tagline: "Create your own 'Guess Where I'm From' link in 30s",
  },
];

interface PlaySuiteLinksProps {
  currentPath: string;
}

/** Cross-navigation strip connecting all playable modes on originlegame.app. */
export function PlaySuiteLinks({ currentPath }: PlaySuiteLinksProps) {
  const siblings = PLAY_MODES.filter((mode) => mode.href !== currentPath);

  return (
    <section aria-labelledby="more-play-modes" className="mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="more-play-modes" className="heading">
          More free geography games on Originle Game
        </h2>
        <Link href="/countries" className="inline-link text-sm font-semibold">
          Browse 197 country cheat-sheets →
        </Link>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {siblings.map((mode) => (
          <Link
            key={mode.href}
            href={mode.href}
            className="sheet flex items-start gap-3 p-4 transition-colors hover:border-teal"
          >
            <span aria-hidden="true" className="text-2xl leading-none">
              {mode.icon}
            </span>
            <span className="min-w-0">
              <span className="block font-display text-base font-bold text-ink">
                {mode.title}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed muted">
                {mode.tagline}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
