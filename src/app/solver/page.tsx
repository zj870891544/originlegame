import type { Metadata } from "next";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { SolverHubLauncher } from "@/components/solver/SolverHubLauncher";
import { SolverPlayCta } from "@/components/solver/SolverPlayCta";
import { COUNTRY_COUNT } from "@/lib/countries";
import { webToolJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

const description =
  "Free geography game solvers for Globle, Worldle, Travle, GeoGrid, Countryle, and Originle. Narrow 197 countries by border distance, compass direction, shortest land route, or geographic traits.";

export const metadata: Metadata = pageMetadata({
  title: "Geography Game Solvers: Distance, Border Route & GeoGrid Helper",
  description,
  path: "/solver",
});

const SOLVER_CARDS = [
  {
    href: "/globle-solver",
    badge: "Distance triangulation",
    title: "Globle Solver",
    summary: "Combine up to 5 border-to-border distances (km or miles) with adjustable tolerance and continent filtering.",
  },
  {
    href: "/worldle-solver",
    badge: "Distance + compass arrow",
    title: "Worldle Solver",
    summary: "Filter by km or miles plus 8-point compass arrows (N, NE, E, SE, S, SW, W, NW) with adjustable bearing cones.",
  },
  {
    href: "/travle-solver",
    badge: "Shortest land path",
    title: "Travle Route Solver",
    summary: "Compute the fewest intermediate countries between any two nations, explore alternative routes, and route around blocked countries.",
  },
  {
    href: "/geogrid-solver",
    badge: "Multi-trait filter",
    title: "GeoGrid & Countryle Solver",
    summary: "Intersect continent, UN region, landlocked/island status, official language, A–Z letters, neighbor counts, bordering country, and area size.",
  },
  {
    href: "/originle-solver",
    badge: "Originle feedback",
    title: "Originle Country Solver",
    summary: "Original spoiler-free Originle helper that narrows candidates strictly from the wrong-guess distances you enter.",
  },
] as const;

const GAME_MATRIX = [
  { game: "Globle", clues: "Border-to-border km + heat color", solver: "Globle Solver", href: "/globle-solver" },
  { game: "Worldle", clues: "Distance (km / mi) + compass arrow + silhouette", solver: "Worldle Solver", href: "/worldle-solver" },
  { game: "Travle", clues: "Start country → destination via land borders", solver: "Travle Route Solver", href: "/travle-solver" },
  { game: "GeoGrid", clues: "3×3 intersecting row & column country traits", solver: "GeoGrid & Countryle Solver", href: "/geogrid-solver" },
  { game: "Countryle", clues: "Continent, hemisphere, population/area & borders", solver: "GeoGrid & Countryle Solver", href: "/geogrid-solver" },
  { game: "Originle", clues: "Wrong-guess distance (km) + cultural clues", solver: "Originle Country Solver", href: "/originle-solver" },
] as const;

const FAQ = [
  {
    question: "Do these solvers look up today's secret answer for Globle, Worldle, Travle, or Originle?",
    answer:
      "No. Every solver on this page runs completely offline in your browser against an independent public-domain Natural Earth dataset of 197 countries. None of these tools read daily puzzle answers from external games.",
  },
  {
    question: "Which solver should I use if my game gives both a distance and an arrow?",
    answer:
      "Use the Worldle Solver. It lets you enter up to 5 guesses in kilometres or miles together with the 8-point compass direction (N, NE, E, SE, S, SW, W, NW) and tune both distance tolerance and compass cone width.",
  },
  {
    question: "How does the Travle route solver count hops?",
    answer:
      "It counts intermediate countries between your start and destination, matching Travle's scoring rule. Direct land neighbors need 0 intermediate guesses, while Portugal to Germany (via Spain and France) needs 2 intermediate guesses.",
  },
  {
    question: "Can I use the GeoGrid solver for Countryle and trivia lists too?",
    answer:
      "Yes. You can combine continent, UN region, landlocked or island status, official language, starting/ending letters, exact border count, bordering a specific country, and area size tier to solve both GeoGrid cells and Countryle clue chains.",
  },
  {
    question: "Are all 197 countries included?",
    answer:
      "Yes. Every solver shares the same 197-country dataset covering all UN member states plus Vatican City, Palestine, Taiwan, and Kosovo, linked directly to individual country geography cheat-sheets.",
  },
];

export default function SolverHubPage() {
  return (
    <PageShell
      path="/solver"
      crumbName="Geography solvers"
      title="Geography game solvers"
      lead={`Independent, browser-side helpers covering all ${COUNTRY_COUNT} countries — triangulate border distances, compass arrows, shortest land-border chains, and GeoGrid trait intersections in seconds.`}
    >
      <div className="space-y-12">
        <section aria-labelledby="choose-solver">
          <h2 id="choose-solver" className="heading">Pick a specialized solver</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SOLVER_CARDS.map((card) => (
              <li key={card.href} className="min-w-0">
                <Link
                  href={card.href}
                  className="sheet flex h-full flex-col justify-between p-5 transition-colors hover:border-teal"
                >
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">{card.badge}</p>
                    <h3 className="subheading mt-1.5 text-ink">{card.title}</h3>
                    <p className="mt-2 text-sm muted">{card.summary}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center text-sm font-semibold text-teal">
                    Open {card.title} →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="quick-launcher">
          <h2 id="quick-launcher" className="heading">Quick interactive solver</h2>
          <p className="mt-2 max-w-[66ch] muted">
            Switch between all three engines right here, or open a dedicated solver page above for game-specific strategy guides and caveats.
          </p>
          <div className="mt-5">
            <SolverHubLauncher />
          </div>
        </section>

        <section aria-labelledby="solver-comparison" className="prose-block">
          <h2 id="solver-comparison" className="heading">Which solver fits your geography game?</h2>
          <div className="mt-4 overflow-x-auto rounded border border-rule bg-card">
            <table className="ledger">
              <thead>
                <tr>
                  <th scope="col">Game</th>
                  <th scope="col">Feedback you have</th>
                  <th scope="col">Recommended tool</th>
                </tr>
              </thead>
              <tbody>
                {GAME_MATRIX.map((row) => (
                  <tr key={row.game}>
                    <td className="font-semibold">{row.game}</td>
                    <td className="muted">{row.clues}</td>
                    <td>
                      <Link href={row.href} className="inline-link font-semibold">
                        {row.solver}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="hub-faq">
          <h2 id="hub-faq" className="heading">Geography solver questions</h2>
          <div className="mt-5">
            <Faq items={FAQ} />
          </div>
        </section>

        <SolverPlayCta current="hub" />
      </div>

      <JsonLd data={webToolJsonLd({ name: "Geography Game Solvers Hub", path: "/solver", description })} />
    </PageShell>
  );
}
