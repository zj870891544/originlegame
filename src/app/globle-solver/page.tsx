import type { Metadata } from "next";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { SolverPlayCta } from "@/components/solver/SolverPlayCta";
import { UniversalDistanceSolver } from "@/components/solver/UniversalDistanceSolver";
import { COUNTRY_COUNT } from "@/lib/countries";
import { webToolJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

const description =
  "Free Globle solver & border-distance helper covering 197 countries. Triangulate your Globle guesses using closest-border km or miles, optional compass direction, and adjustable Natural Earth tolerance.";

export const metadata: Metadata = pageMetadata({
  title: "Globle Solver: Border-Distance Country Helper",
  description,
  path: "/globle-solver",
});

const FAQ = [
  {
    question: "How does this Globle solver calculate distances?",
    answer:
      "Like Globle, this tool estimates shortest border-to-border spherical distances between countries rather than capital-to-capital distances. If two nations share a land border, the model distance is 0 km.",
  },
  {
    question: "How many Globle guesses do I need to narrow down the mystery country?",
    answer:
      "Usually two or three geographically spread-out guesses are enough. A single guess gives a ring of countries at that distance; adding a second guess from a different direction intersects the two rings down to a handful of candidates.",
  },
  {
    question: "Why might a Globle distance differ slightly from this solver?",
    answer:
      "This helper uses public-domain Natural Earth 1:10m country polygons, which include primary overseas footprints such as French Guiana for France or Alaska for the United States. Different games handle overseas territories, maritime exclaves, and coastline simplification differently, so keeping a 100–300 km tolerance helps catch edge cases.",
  },
  {
    question: "Does this Globle helper spoil today's daily Globle answer?",
    answer:
      "No. It has zero connection to Globle's daily answer list and runs strictly in your browser using only the wrong guesses and distances you enter.",
  },
  {
    question: "What if Globle shows 0 km or 'adjacent'?",
    answer:
      "Enter 0 as the distance for that guess. The solver automatically excludes the country you already guessed and returns its bordering neighbors (plus very close maritime neighbors if your tolerance is above 0 km).",
  },
];

export default function GlobleSolverPage() {
  return (
    <PageShell
      path="/globle-solver"
      parents={[{ name: "Solvers", path: "/solver" }]}
      crumbName="Globle solver"
      title="Globle solver & border-distance helper"
      lead="Narrow down your Globle mystery country by combining closest-border distances from up to five guesses — works in kilometres or miles across all 197 countries."
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-12">
          <UniversalDistanceSolver preset="globle" />

          <section aria-labelledby="globle-strategy" className="prose-block">
            <h2 id="globle-strategy" className="heading">How to triangulate a Globle country fast</h2>
            <ol>
              <li>
                <strong>Start with a central anchor:</strong> Countries near continental crossroads (such as Türkiye, Egypt, Nigeria, Brazil, or Kazakhstan) immediately split the globe into clear distance bands.
              </li>
              <li>
                <strong>Add a perpendicular second guess:</strong> Pick a second country roughly 90° away from your first guess relative to the warm region. Two border distances intersect much tighter than two guesses in a straight line.
              </li>
              <li>
                <strong>Use 0 km for hot neighbors:</strong> When Globle highlights an adjacent country at 0 km, enter 0 km here and combine it with one earlier guess to isolate the exact neighbor.
              </li>
              <li>
                <strong>Widen tolerance around islands and overseas territories:</strong> If an expected region returns zero matches, slide the tolerance up to 250–500 km to account for map-polygon differences.
              </li>
            </ol>
          </section>

          <section aria-labelledby="globle-caveats" className="prose-block">
            <h2 id="globle-caveats" className="heading">Natural Earth boundary model notes</h2>
            <p>
              Distances are computed across all {COUNTRY_COUNT} countries from{" "}
              <a href="https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/" className="inline-link">
                Natural Earth&apos;s public-domain 1:10m Admin-0 boundaries
              </a>
              . Because Natural Earth keeps primary overseas polygon parts attached to their sovereign state (for example French Guiana with France), border distances from France to South American countries can read lower here than in games that measure mainland France only.
            </p>
            <p>
              This solver is an independent geography utility on originlegame.app and is not affiliated with Globle.
            </p>
          </section>

          <section aria-labelledby="globle-faq">
            <h2 id="globle-faq" className="heading">Globle solver questions</h2>
            <div className="mt-5">
              <Faq items={FAQ} />
            </div>
          </section>

          <SolverPlayCta current="globle" />
        </div>

        <aside className="min-w-0 space-y-6 lg:sticky lg:top-28 lg:self-start">
          <section className="sheet p-5" aria-labelledby="globle-sidebar">
            <h2 id="globle-sidebar" className="subheading">Helpful next stops</h2>
            <ul className="mt-4 space-y-4">
              <li>
                <Link href="/worldle-solver" className="inline-link font-semibold">Worldle Solver (with compass arrows)</Link>
                <p className="mt-1 text-sm muted">Add N/NE/E/SE/S/SW/W/NW bearing arrows alongside distance.</p>
              </li>
              <li>
                <Link href="/travle-solver" className="inline-link font-semibold">Travle Border Route Finder</Link>
                <p className="mt-1 text-sm muted">Trace the shortest land-border chain between two countries.</p>
              </li>
              <li>
                <Link href="/play/unlimited" className="inline-link font-semibold">Play Unlimited Country Guessing</Link>
                <p className="mt-1 text-sm muted">Practice border-distance triangulation with endless cultural dossiers.</p>
              </li>
              <li>
                <Link href="/countries" className="inline-link font-semibold">197 Country Cheat-Sheets</Link>
                <p className="mt-1 text-sm muted">Check exact neighbors and closest non-bordering countries.</p>
              </li>
            </ul>
          </section>
        </aside>
      </div>

      <JsonLd data={webToolJsonLd({ name: "Globle Solver & Border-Distance Helper", path: "/globle-solver", description })} />
    </PageShell>
  );
}
