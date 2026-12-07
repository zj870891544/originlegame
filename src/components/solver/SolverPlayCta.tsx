import Link from "@/components/shared/Link";

export type SolverKind = "hub" | "globle" | "worldle" | "travle" | "geogrid" | "originle";

interface PlayRecommendation {
  eyebrow: string;
  heading: string;
  body: string;
  primary: { href: string; label: string };
  secondary: { href: string; label: string };
}

const RECOMMENDATIONS: Record<SolverKind, PlayRecommendation> = {
  hub: {
    eyebrow: "Ready to test your map instincts?",
    heading: "Play free daily & unlimited geography games here",
    body: "Finished narrowing down today's clue? Keep your streak going with our original Cultural Dossier, Border Hop, and 3×3 Geo Rarity Grid — no sign-up required.",
    primary: { href: "/play", label: "Play Daily Dossier" },
    secondary: { href: "/play/unlimited", label: "Play Unlimited Mode" },
  },
  globle: {
    eyebrow: "Keep practicing distance triangulation",
    heading: "Try Unlimited Country Guessing with border distances",
    body: "Want another round right away? Guess mystery countries across all 197 nations with live border-to-border km, compass arrows, and progressive cultural clues.",
    primary: { href: "/play/unlimited", label: "Play Unlimited Mode" },
    secondary: { href: "/play", label: "Play Today's Daily Dossier" },
  },
  worldle: {
    eyebrow: "Love country outlines & compass arrows?",
    heading: "Play Silhouette Mode — free daily & unlimited outlines",
    body: "Put your shape recognition to the test with clean country silhouettes, distance feedback, and 8-point compass arrows across all 197 countries.",
    primary: { href: "/play/silhouette", label: "Play Silhouette Mode" },
    secondary: { href: "/play/unlimited", label: "Play Unlimited Dossier" },
  },
  travle: {
    eyebrow: "Turn border knowledge into a daily streak",
    heading: "Play Border Hop — shortest land-border puzzle",
    body: "Connect two countries country-by-country using the fewest land borders possible in both daily and unlimited runs.",
    primary: { href: "/play/border-hop", label: "Play Border Hop" },
    secondary: { href: "/play/unlimited", label: "Play Unlimited Mode" },
  },
  geogrid: {
    eyebrow: "Test your rarest country picks",
    heading: "Play Geo Rarity Grid — 3×3 geography puzzle",
    body: "Fill all nine intersecting geography cells and chase Mythical rarity stamps scored against live community picks.",
    primary: { href: "/play/grid", label: "Play Geo Rarity Grid" },
    secondary: { href: "/play/unlimited", label: "Play Unlimited Mode" },
  },
  originle: {
    eyebrow: "Done with today's Originle?",
    heading: "Play Unlimited Country Dossiers right here",
    body: "Keep guessing with eight original cultural clues per country, border-distance feedback, and zero wait for tomorrow's reset.",
    primary: { href: "/play/unlimited", label: "Play Unlimited Mode" },
    secondary: { href: "/play", label: "Play Daily Dossier" },
  },
};

const SIBLING_SOLVERS: ReadonlyArray<{ kind: SolverKind; href: string; label: string; note: string }> = [
  { kind: "hub", href: "/solver", label: "All Solvers Hub", note: "Compare all 5 tools" },
  { kind: "globle", href: "/globle-solver", label: "Globle Solver", note: "Border distance triangulation" },
  { kind: "worldle", href: "/worldle-solver", label: "Worldle Solver", note: "Distance + compass arrow" },
  { kind: "travle", href: "/travle-solver", label: "Travle Solver", note: "Shortest land-border route" },
  { kind: "geogrid", href: "/geogrid-solver", label: "GeoGrid & Countryle", note: "Multi-trait filter" },
  { kind: "originle", href: "/originle-solver", label: "Originle Solver", note: "Original distance helper" },
];

export function SolverPlayCta({ current }: { current: SolverKind }) {
  const rec = RECOMMENDATIONS[current];
  const siblings = SIBLING_SOLVERS.filter((item) => item.kind !== current);

  return (
    <section aria-label="Play geography games and related solvers" className="sheet overflow-hidden border-teal/30 bg-card p-5 sm:p-7">
      <div className="rounded border border-teal/20 bg-teal-wash/55 p-4 sm:p-5">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">{rec.eyebrow}</p>
        <h2 className="subheading mt-1.5 text-ink">{rec.heading}</h2>
        <p className="mt-2 max-w-[62ch] text-sm muted sm:text-base">{rec.body}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={rec.primary.href} className="btn btn-primary">
            {rec.primary.label}
          </Link>
          <Link href={rec.secondary.href} className="btn btn-ghost">
            {rec.secondary.label}
          </Link>
        </div>
      </div>

      <div className="mt-5">
        <p className="text-xs font-bold uppercase tracking-[0.08em] muted">Other geography solvers</p>
        <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {siblings.map((solver) => (
            <li key={solver.href} className="min-w-0">
              <Link
                href={solver.href}
                className="flex h-full flex-col justify-between rounded border border-rule bg-paper px-3.5 py-2.5 transition-colors hover:border-teal hover:bg-card"
              >
                <span className="font-display text-base font-semibold text-teal">{solver.label}</span>
                <span className="mt-0.5 text-xs muted">{solver.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
