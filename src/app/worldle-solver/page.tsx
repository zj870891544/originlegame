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
  "Free Worldle solver with distance (km or miles) and 8-point compass direction arrow filtering (N, NE, E, SE, S, SW, W, NW). Narrow down any of 197 countries in seconds.";

export const metadata: Metadata = pageMetadata({
  title: "Worldle Solver: Distance & Compass Arrow Helper",
  description,
  path: "/worldle-solver",
});

const FAQ = [
  {
    question: "How do I use the compass arrow filter for Worldle?",
    answer:
      "After typing a country you guessed and the distance shown by Worldle, click the matching compass arrow (N, NE, E, SE, S, SW, W, or NW) on that row. The solver keeps only countries whose spherical bearing from your guessed country falls inside that directional sector.",
  },
  {
    question: "Can I enter Worldle distances in miles instead of kilometres?",
    answer:
      "Yes. Switch the distance unit toggle at the top of the tool to miles. Both your entered guess distances and the tolerance slider convert automatically while computing matches.",
  },
  {
    question: "Why should I use a wider tolerance for Worldle than for Globle?",
    answer:
      "Worldle typically reports center-to-center distance between country centroids, whereas this solver's distance matrix measures shortest border-to-border distance. For medium or large countries, those two measurements can differ by 200–800 km, so starting with a 300–500 km tolerance and relying on the compass arrow produces the most reliable candidate list.",
  },
  {
    question: "What does the compass cone strictness setting do?",
    answer:
      "Standard (±50°) allows a slightly generous buffer around each 45° compass sector so borderline angles between adjacent directions (such as N vs NE) are not accidentally dropped. Switch to Strict (±35°) to trim long lists, or Wide (±70°) near the poles or large countries.",
  },
  {
    question: "Does this Worldle helper know today's Worldle answer?",
    answer:
      "No. Everything runs locally in your browser from public-domain Natural Earth coordinates and boundaries across 197 sovereign countries.",
  },
];

export default function WorldleSolverPage() {
  return (
    <PageShell
      path="/worldle-solver"
      parents={[{ name: "Solvers", path: "/solver" }]}
      crumbName="Worldle solver"
      title="Worldle solver: distance & compass arrow helper"
      lead="Combine Worldle distances (in km or miles) with 8-point compass arrows across up to five guesses to pinpoint matching countries fast."
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-12">
          <UniversalDistanceSolver preset="worldle" />

          <section aria-labelledby="worldle-how" className="prose-block">
            <h2 id="worldle-how" className="heading">Getting the best matches from Worldle clues</h2>
            <ol>
              <li>
                <strong>Match your unit setting:</strong> Toggle between <strong>km</strong> and <strong>miles</strong> to match whatever Worldle displays in your settings.
              </li>
              <li>
                <strong>Pick the exact arrow shown:</strong> Bearings are computed using great-circle initial bearings between primary-landmass centroids, so the compass arrow is often your sharpest constraint.
              </li>
              <li>
                <strong>Keep tolerance generous on large guesses:</strong> Because Worldle measures center-to-center while our model measures border-to-border, a guess like Brazil, China, or Russia can show a higher distance in Worldle than the border gap. Start around <strong>300–600 km</strong> (or <strong>200–400 mi</strong>) and tighten once you add a second guess.
              </li>
              <li>
                <strong>Verify shapes on country cheat-sheets:</strong> Click any candidate country to view its outline silhouette, capital, and neighbors before spending your next guess.
              </li>
            </ol>
          </section>

          <section aria-labelledby="worldle-source" className="prose-block">
            <h2 id="worldle-source" className="heading">Independent map model &amp; coverage</h2>
            <p>
              Covers all {COUNTRY_COUNT} sovereign countries in our Natural Earth 1:10m dataset (excluding non-sovereign overseas territories that appear occasionally in Worldle). Bearings use primary-landmass centroids so distant overseas islands do not skew compass arrows.
            </p>
            <p>
              This tool is an independent geography helper on originlegame.app and is not affiliated with Worldle.
            </p>
          </section>

          <section aria-labelledby="worldle-faq">
            <h2 id="worldle-faq" className="heading">Worldle solver questions</h2>
            <div className="mt-5">
              <Faq items={FAQ} />
            </div>
          </section>

          <SolverPlayCta current="worldle" />
        </div>

        <aside className="min-w-0 space-y-6 lg:sticky lg:top-28 lg:self-start">
          <section className="sheet p-5" aria-labelledby="worldle-sidebar">
            <h2 id="worldle-sidebar" className="subheading">Practice &amp; sibling helpers</h2>
            <ul className="mt-4 space-y-4">
              <li>
                <Link href="/play/silhouette" className="inline-link font-semibold">Play Country Silhouette Mode</Link>
                <p className="mt-1 text-sm muted">Guess daily &amp; unlimited country outlines with live km and compass arrows.</p>
              </li>
              <li>
                <Link href="/globle-solver" className="inline-link font-semibold">Globle Border-Distance Solver</Link>
                <p className="mt-1 text-sm muted">Triangulate pure border-to-border distances without arrows.</p>
              </li>
              <li>
                <Link href="/geogrid-solver" className="inline-link font-semibold">GeoGrid &amp; Countryle Solver</Link>
                <p className="mt-1 text-sm muted">Filter countries by continent, coastline, language, and size.</p>
              </li>
              <li>
                <Link href="/countries" className="inline-link font-semibold">Browse 197 Country Outlines</Link>
                <p className="mt-1 text-sm muted">Study every country silhouette alongside its borders and closest peers.</p>
              </li>
            </ul>
          </section>
        </aside>
      </div>

      <JsonLd data={webToolJsonLd({ name: "Worldle Solver: Distance & Compass Arrow Helper", path: "/worldle-solver", description })} />
    </PageShell>
  );
}
