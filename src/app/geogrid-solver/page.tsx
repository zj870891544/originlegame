import type { Metadata } from "next";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { GeoGridTraitSolver } from "@/components/solver/GeoGridTraitSolver";
import { SolverPlayCta } from "@/components/solver/SolverPlayCta";
import { COUNTRY_COUNT } from "@/lib/countries";
import { AREA_TIERS } from "@/lib/solver/trait-filter";
import { webToolJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

const description =
  "Free GeoGrid and Countryle solver across all 197 countries. Intersect continent, UN region, landlocked or island status, official language, A–Z starting/ending letters, bordering country, border count, and area size.";

export const metadata: Metadata = pageMetadata({
  title: "GeoGrid & Countryle Solver: Multi-Trait Country Filter",
  description,
  path: "/geogrid-solver",
});

const FAQ = [
  {
    question: "How do I solve a tricky 3×3 GeoGrid cell with this filter?",
    answer:
      "Set the row rule in one dropdown and the column rule in another — for example Continent = Europe plus Landlocked = Landlocked, or Official Language = French plus Borders Country = Brazil. Every country satisfying all active constraints updates instantly.",
  },
  {
    question: "How does this helper work for Countryle?",
    answer:
      "Countryle reveals clues such as continent, coastline/hemisphere cues, neighbor relationships, and size hints after each guess. Apply each confirmed trait here to narrow all 197 nations down to the exact candidates that fit every clue.",
  },
  {
    question: "How are 'island nation' and 'landlocked' defined here?",
    answer:
      "Landlocked countries have no direct access to the open ocean (45 countries in our dataset, including doubly landlocked Liechtenstein and Uzbekistan). Island nations are maritime countries with zero land borders and island geography (39 nations, such as Iceland, Japan, Cuba, and Madagascar). Countries that share an island across a land border — like Ireland, the United Kingdom, Haiti, and Indonesia — are classified as coastal non-islands with 1 or more land borders.",
  },
  {
    question: "Why does France appear when filtering 'Speaks French + Borders Brazil'?",
    answer:
      "French Guiana is an integral overseas region of France located in South America, giving France its longest land border with Brazil (and a border with Suriname). It is one of the highest-value trivia picks in GeoGrid.",
  },
  {
    question: "How are the area size tiers defined?",
    answer:
      "Micro/Tiny is under 10,000 km², Small is 10,000–99,999 km², Medium is 100,000–499,999 km², Large is 500,000–1,999,999 km², and Giant is 2,000,000 km² and above — calculated from Natural Earth spherical polygon areas.",
  },
];

export default function GeoGridSolverPage() {
  return (
    <PageShell
      path="/geogrid-solver"
      parents={[{ name: "Solvers", path: "/solver" }]}
      crumbName="GeoGrid & Countryle solver"
      title="GeoGrid & Countryle multi-trait solver"
      lead={`Intersect continent, UN region, landlocked or island status, official language, starting/ending letters, neighbor counts, bordering country, and area size across all ${COUNTRY_COUNT} countries.`}
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-12">
          <GeoGridTraitSolver />

          <section aria-labelledby="geogrid-tips" className="prose-block">
            <h2 id="geogrid-tips" className="heading">Winning GeoGrid rarity &amp; Countryle intersections</h2>
            <p>
              In rarity-scored 3×3 grid games (like GeoGrid and our own{" "}
              <Link href="/play/grid" className="inline-link">Geo Rarity Grid</Link>
              ), any valid country fills the square — but picking a less-obvious match earns far better rarity points. Use the sort control above to spot overlooked microstates, landlocked nations, or low-border countries that most players forget:
            </p>
            <ul>
              <li>
                <strong>Sort by smallest area first</strong> to uncover high-rarity picks like Andorra, Liechtenstein, San Marino, Eswatini, Brunei, or São Tomé &amp; Príncipe.
              </li>
              <li>
                <strong>Use ending suffixes</strong> like <code>stan</code>, <code>land</code>, or <code>ia</code> to explore letter-based clues cleanly (accents and parentheticals like <em>Côte d&apos;Ivoire</em> and <em>Myanmar (Burma)</em> are normalized automatically).
              </li>
              <li>
                <strong>Check surprising border intersections:</strong> Filtering by <em>Borders country</em> reveals trivia favorites such as France bordering Brazil, Norway bordering Russia, and Botswana bordering four southern African nations.
              </li>
            </ul>
          </section>

          <section aria-labelledby="area-tiers" className="prose-block">
            <h2 id="area-tiers" className="heading">Area size tiers used by this filter</h2>
            <div className="mt-4 overflow-x-auto rounded border border-rule bg-card">
              <table className="ledger">
                <thead>
                  <tr>
                    <th scope="col">Tier</th>
                    <th scope="col">Area range (km²)</th>
                  </tr>
                </thead>
                <tbody>
                  {AREA_TIERS.map((tier) => (
                    <tr key={tier.id}>
                      <td className="font-semibold">{tier.label}</td>
                      <td className="muted">{tier.rangeLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="geogrid-faq">
            <h2 id="geogrid-faq" className="heading">GeoGrid &amp; Countryle solver questions</h2>
            <div className="mt-5">
              <Faq items={FAQ} />
            </div>
          </section>

          <SolverPlayCta current="geogrid" />
        </div>

        <aside className="min-w-0 space-y-6 lg:sticky lg:top-28 lg:self-start">
          <section className="sheet p-5" aria-labelledby="geogrid-sidebar">
            <h2 id="geogrid-sidebar" className="subheading">Grid games &amp; study lists</h2>
            <ul className="mt-4 space-y-4">
              <li>
                <Link href="/play/grid" className="inline-link font-semibold">Play Geo Rarity Grid (3×3)</Link>
                <p className="mt-1 text-sm muted">Daily &amp; unlimited 3×3 geography grid with live community rarity percentages.</p>
              </li>
              <li>
                <Link href="/lists" className="inline-link font-semibold">Curated GeoGrid Study Lists</Link>
                <p className="mt-1 text-sm muted">Quiz yourself on landlocked nations, island states, languages, and A–Z lists.</p>
              </li>
              <li>
                <Link href="/travle-solver" className="inline-link font-semibold">Travle Border Route Finder</Link>
                <p className="mt-1 text-sm muted">Find shortest country-to-country land border paths.</p>
              </li>
              <li>
                <Link href="/worldle-solver" className="inline-link font-semibold">Worldle Distance &amp; Arrow Solver</Link>
                <p className="mt-1 text-sm muted">Combine km or miles with 8-point compass bearings.</p>
              </li>
            </ul>
          </section>
        </aside>
      </div>

      <JsonLd data={webToolJsonLd({ name: "GeoGrid & Countryle Multi-Trait Solver", path: "/geogrid-solver", description })} />
    </PageShell>
  );
}
