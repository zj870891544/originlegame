import type { Metadata } from "next";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { SolverPlayCta } from "@/components/solver/SolverPlayCta";
import { TravleRouteSolver } from "@/components/solver/TravleRouteSolver";
import { webToolJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

const description =
  "Free Travle solver and shortest land-border route finder between any two countries. Computes minimum intermediate guesses, alternative optimal routes, excluded-country detours, and waypoint paths.";

export const metadata: Metadata = pageMetadata({
  title: "Travle Solver: Shortest Land-Border Route Finder",
  description,
  path: "/travle-solver",
});

const FAQ = [
  {
    question: "How does this Travle solver count the number of guesses needed?",
    answer:
      "It counts intermediate countries between your start and destination — matching Travle's rule. If two countries share a direct land border (such as France and Germany), 0 intermediate guesses are needed. Going from Portugal to Germany via Spain and France requires 2 intermediate guesses.",
  },
  {
    question: "Why does the solver connect France to Brazil or Spain to Morocco?",
    answer:
      "Our land-border graph comes from Natural Earth 1:10m primary country boundaries, which include legally integral overseas territories and exclaves: French Guiana gives France land borders with Brazil and Suriname, Ceuta and Melilla give Spain a land border with Morocco, and Kaliningrad gives Russia land borders with Poland and Lithuania. If a specific Travle rule excludes overseas borders, click × on that country to exclude it and recalculate a mainland route.",
  },
  {
    question: "Are bridges and tunnels like the Channel Tunnel or Øresund Bridge included?",
    answer:
      "No. Natural Earth treats only physical land borders as zero-distance neighbors. Maritime crossings — including the UK–France Channel Tunnel, Denmark–Sweden Øresund Bridge, Bahrain–Saudi Arabia King Fahd Causeway, and Singapore–Malaysia causeways — are not connected in this pure land-border graph.",
  },
  {
    question: "How do excluded countries and waypoints work?",
    answer:
      "Use 'Exclude / block countries' when you want to avoid a country (or test whether an alternative corridor exists without Russia, Brazil, or France). Use 'Must pass through' when you have already guessed a country mid-puzzle in Travle and want the shortest remaining chain passing through it.",
  },
  {
    question: "Why does my chosen route say no land-border route was found?",
    answer:
      "Either one of the countries is an island nation with no land borders (such as Japan, Iceland, Australia, or Madagascar), the two countries lie on disconnected landmasses (such as the United Kingdom & Ireland or Hispaniola vs. mainland continents), or your excluded countries block the only land bridge between them.",
  },
];

export default function TravleSolverPage() {
  return (
    <PageShell
      path="/travle-solver"
      parents={[{ name: "Solvers", path: "/solver" }]}
      crumbName="Travle route solver"
      title="Travle solver & shortest land-border route finder"
      lead="Find the shortest country-by-country land border chain between any two nations, view alternative optimal paths, block countries for detours, or route through a country you already guessed."
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-12">
          <TravleRouteSolver />

          <section aria-labelledby="travle-how" className="prose-block">
            <h2 id="travle-how" className="heading">How the shortest land-border finder works</h2>
            <p>
              The route engine runs a breadth-first search (BFS) across all 197 sovereign countries using zero-distance land borders from Natural Earth 1:10m. Because BFS expands hop-by-hop, the first route reaching your destination is mathematically guaranteed to require the minimum number of intermediate countries.
            </p>
            <ul>
              <li>
                <strong>Alternative optimal corridors:</strong> When multiple chains tie for the fewest hops (common across Central Europe, the Balkans, and East/Central Africa), the solver lists up to five distinct shortest paths.
              </li>
              <li>
                <strong>One-click detours:</strong> Click the <strong>×</strong> button on any intermediate country chip to block it and immediately inspect the next-shortest workaround.
              </li>
              <li>
                <strong>Mid-game waypoints:</strong> Already entered a guess that opened a side branch? Add it under <em>Must pass through</em> to find the tightest non-repeating chain incorporating that country.
              </li>
            </ul>
          </section>

          <section aria-labelledby="travle-caveats" className="prose-block">
            <h2 id="travle-caveats" className="heading">Important land-border graph caveats (exclaves &amp; bridges)</h2>
            <p>
              Border-path games occasionally differ on edge-case geography rules. Keep three border quirks in mind when comparing routes here with Travle:
            </p>
            <ul>
              <li>
                <strong>Exclaves &amp; overseas departments:</strong> Russia borders Poland and Lithuania via Kaliningrad; France borders Brazil and Suriname via French Guiana; Spain borders Morocco via Ceuta and Melilla. You can block any shortcut country in one click if your game uses mainland-only rules.
              </li>
              <li>
                <strong>Bridges, causeways &amp; tunnels:</strong> Physical water crossings (such as UK–France, Denmark–Sweden, Malaysia–Singapore, and Saudi Arabia–Bahrain) are excluded from this pure land-border graph.
              </li>
              <li>
                <strong>Darién Gap &amp; Sinai:</strong> Panama–Colombia and Egypt–Israel/Palestine are contiguous land borders in Natural Earth, connecting North &amp; South America and Africa &amp; Eurasia respectively.
              </li>
            </ul>
          </section>

          <section aria-labelledby="travle-faq">
            <h2 id="travle-faq" className="heading">Travle route solver questions</h2>
            <div className="mt-5">
              <Faq items={FAQ} />
            </div>
          </section>

          <SolverPlayCta current="travle" />
        </div>

        <aside className="min-w-0 space-y-6 lg:sticky lg:top-28 lg:self-start">
          <section className="sheet p-5" aria-labelledby="travle-sidebar">
            <h2 id="travle-sidebar" className="subheading">Border puzzles &amp; study lists</h2>
            <ul className="mt-4 space-y-4">
              <li>
                <Link href="/play/border-hop" className="inline-link font-semibold">Play Border Hop (Daily &amp; Unlimited)</Link>
                <p className="mt-1 text-sm muted">Build shortest border chains yourself and score up to 10,000 points.</p>
              </li>
              <li>
                <Link href="/lists/countries-with-most-borders" className="inline-link font-semibold">Countries with the Most Borders</Link>
                <p className="mt-1 text-sm muted">Memorize major transit hubs like China, Russia, Brazil, Germany, and Tanzania.</p>
              </li>
              <li>
                <Link href="/lists/countries-with-one-border" className="inline-link font-semibold">1-Border Dead-End Countries</Link>
                <p className="mt-1 text-sm muted">Know which countries only enter and exit through a single neighbor.</p>
              </li>
              <li>
                <Link href="/geogrid-solver" className="inline-link font-semibold">GeoGrid &amp; Countryle Solver</Link>
                <p className="mt-1 text-sm muted">Find every country bordering a specific neighbor or matching exact border counts.</p>
              </li>
            </ul>
          </section>
        </aside>
      </div>

      <JsonLd data={webToolJsonLd({ name: "Travle Solver & Shortest Land-Border Route Finder", path: "/travle-solver", description })} />
    </PageShell>
  );
}
