import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CountrySilhouettePreview } from "@/components/countries/CountrySilhouettePreview";
import { Faq } from "@/components/shared/Faq";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { COUNTRY_COUNT, countryInSentence } from "@/lib/countries";
import { COMPASS_ARROWS, getCountryProfile, type CountryProfile } from "@/lib/countries/profiles";
import { pageMetadata } from "@/lib/seo/metadata";

interface Props {
  params: Promise<{ slug: string }>;
}

const fmt = (n: number) => n.toLocaleString("en-US");

const COASTLINE_LEAD_PHRASE: Record<CountryProfile["coastlineType"], string> = {
  "Doubly landlocked": "a doubly landlocked country",
  Landlocked: "a landlocked country",
  "Island nation": "an island nation",
  Coastal: "a coastal country",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const profile = getCountryProfile(slug);
  if (!profile) {
    return { title: "Country not found", robots: { index: false, follow: true } };
  }
  const { country, neighbors, closestNonNeighbors, areaRank, coastlineType } = profile;
  const nearest = closestNonNeighbors[0];
  const borderSummary =
    neighbors.length === 0
      ? "no land borders"
      : `${neighbors.length} land ${neighbors.length === 1 ? "border" : "borders"}`;
  const nearestText = nearest
    ? ` Closest non-neighbor: ${nearest.country.name} (${fmt(nearest.distanceKm)} km).`
    : "";

  return pageMetadata({
    title: `${country.name}: Borders, Closest Countries & GeoGrid`,
    description: `${country.name} geography cheat-sheet for Originle, Globle, Travle, and GeoGrid: ${COASTLINE_LEAD_PHRASE[coastlineType]} in ${country.region}, ${borderSummary}, area rank #${areaRank}/${COUNTRY_COUNT}.${nearestText}`,
    path: `/countries/${country.slug}`,
  });
}

export default async function CountryProfilePage({ params }: Props) {
  const { slug } = await params;
  const profile = getCountryProfile(slug);
  if (!profile) notFound();

  const {
    country,
    areaKm2,
    areaRank,
    coastlineType,
    neighbors,
    neighborDetails,
    closestNonNeighbors,
    sameLanguagePeers,
    sameRegionPeers,
    geogridTags,
    relatedLists,
    miniQuizFacts,
    faq,
  } = profile;

  const inSentence = countryInSentence(country);
  const regionLabel = country.region === country.continent ? country.region : `${country.region} (${country.continent})`;
  const borderPhrase =
    neighbors.length === 0
      ? "zero land borders"
      : neighbors.length === 1
        ? "1 land border"
        : `${neighbors.length} land borders`;

  return (
    <PageShell
      path={`/countries/${country.slug}`}
      crumbName={country.name}
      parents={[{ name: "Countries", path: "/countries" }]}
      title={
        <>
          <span aria-hidden="true" className="mr-3">
            {country.flag}
          </span>
          {country.name}
        </>
      }
      lead={`${country.name} is ${COASTLINE_LEAD_PHRASE[coastlineType]} in ${regionLabel} with ${borderPhrase}, ranked #${areaRank} of ${COUNTRY_COUNT} by land area.`}
    >
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-12">
          {/* ── GeoGrid Trait Cards ── */}
          <section aria-labelledby="geogrid-traits">
            <h2 id="geogrid-traits" className="heading">
              GeoGrid &amp; Countryle cheat-sheet
            </h2>
            <p className="mt-2 muted">
              Fast-reference traits for {inSentence} across daily geography games.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {geogridTags.map((tag) =>
                tag.href ? (
                  <Link
                    key={`${tag.label}-${tag.value}`}
                    href={tag.href}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-card px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-teal hover:text-teal"
                  >
                    <span className="text-xs uppercase tracking-wide muted">{tag.label}:</span>
                    <span className="font-semibold text-ink">{tag.value}</span>
                  </Link>
                ) : (
                  <span
                    key={`${tag.label}-${tag.value}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-card px-3.5 py-1.5 text-sm font-medium"
                  >
                    <span className="text-xs uppercase tracking-wide muted">{tag.label}:</span>
                    <span className="font-semibold text-ink">{tag.value}</span>
                  </span>
                ),
              )}
            </div>

            <dl className="mt-5 grid gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-2">
              <div className="bg-card p-4">
                <dt className="text-xs font-bold uppercase tracking-wide muted">Continent &amp; UN Region</dt>
                <dd className="mt-1 font-semibold">
                  {country.continent} · {country.region}
                </dd>
              </div>
              {country.capital ? (
                <div className="bg-card p-4">
                  <dt className="text-xs font-bold uppercase tracking-wide muted">Capital</dt>
                  <dd className="mt-1 font-semibold">{country.capital}</dd>
                </div>
              ) : null}
              <div className="bg-card p-4">
                <dt className="text-xs font-bold uppercase tracking-wide muted">
                  Official {country.languages.length === 1 ? "language" : "languages"}
                </dt>
                <dd className="mt-1 font-semibold">{country.languages.join(", ")}</dd>
              </div>
              <div className="bg-card p-4">
                <dt className="text-xs font-bold uppercase tracking-wide muted">Land area &amp; rank</dt>
                <dd className="mt-1 font-semibold tabular-nums">
                  {fmt(areaKm2)} km²{" "}
                  <span className="text-sm font-normal muted">
                    (#{areaRank} of {COUNTRY_COUNT})
                  </span>
                </dd>
              </div>
              <div className="bg-card p-4">
                <dt className="text-xs font-bold uppercase tracking-wide muted">Coastline status</dt>
                <dd className="mt-1 font-semibold">{coastlineType}</dd>
              </div>
              <div className="bg-card p-4">
                <dt className="text-xs font-bold uppercase tracking-wide muted">ISO code &amp; borders</dt>
                <dd className="mt-1 font-semibold tabular-nums">
                  {country.code} · {borderPhrase}
                </dd>
              </div>
            </dl>
          </section>

          {/* ── Land Borders (0 km Neighbors) ── */}
          <section aria-labelledby="land-borders">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="land-borders" className="heading">
                Land borders ({neighbors.length})
              </h2>
              {neighbors.length > 0 ? (
                <Link href="/travle-solver" className="inline-link text-sm font-semibold">
                  Plan a Travle route from {country.name}
                </Link>
              ) : null}
            </div>

            {neighbors.length === 0 ? (
              <div className="sheet mt-4 p-5">
                <p>
                  <strong>{country.name} has no land borders.</strong>{" "}
                  {country.island
                    ? `As an island nation, no other sovereign country registers 0 km against ${inSentence} in Originle or Globle.`
                    : `Occupying its own continental landmass, no other sovereign country registers 0 km against ${inSentence} in Originle or Globle.`}
                </p>
                <p className="mt-2 text-sm muted">
                  Check the 10 closest non-bordering countries below to read maritime distance clues, or browse{" "}
                  <Link href="/lists/countries-with-no-land-borders" className="inline-link">
                    all 40 countries with no land borders
                  </Link>
                  .
                </p>
              </div>
            ) : (
              <div className="sheet mt-4 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="ledger">
                    <thead>
                      <tr>
                        <th scope="col">Neighboring country</th>
                        <th scope="col">Region</th>
                        <th scope="col">Direction</th>
                        <th scope="col" className="num">
                          Border km
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {neighborDetails.map(({ country: neighbor, direction }) => (
                        <tr key={neighbor.code}>
                          <td>
                            <Link href={`/countries/${neighbor.slug}`} className="inline-link font-semibold">
                              <span aria-hidden="true" className="mr-2">
                                {neighbor.flag}
                              </span>
                              {neighbor.name}
                            </Link>
                          </td>
                          <td className="text-sm muted">{neighbor.region}</td>
                          <td className="text-sm font-semibold">
                            {direction ? (
                              <span>
                                <span aria-hidden="true" className="mr-1 text-teal">
                                  {COMPASS_ARROWS[direction]}
                                </span>
                                {direction}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="num text-sm font-semibold text-teal">0 km</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* ── Top 10 Closest Non-Bordering Countries ── */}
          <section aria-labelledby="closest-countries">
            <h2 id="closest-countries" className="heading">
              10 closest non-bordering countries to {inSentence}
            </h2>
            <p className="mt-2 muted">
              Measured border-to-border using Natural Earth 1:10m boundaries. Invaluable when an Originle, Globle, or Worldle guess lands nearby without touching a land border.
            </p>
            <div className="sheet mt-4 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="ledger">
                  <thead>
                    <tr>
                      <th scope="col" className="w-12">
                        #
                      </th>
                      <th scope="col">Country</th>
                      <th scope="col">Continent</th>
                      <th scope="col">Bearing</th>
                      <th scope="col" className="num">
                        Distance
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {closestNonNeighbors.map((entry, index) => (
                      <tr key={entry.country.code}>
                        <td className="text-sm font-semibold tabular-nums muted">{index + 1}</td>
                        <td>
                          <Link href={`/countries/${entry.country.slug}`} className="inline-link font-semibold">
                            <span aria-hidden="true" className="mr-2">
                              {entry.country.flag}
                            </span>
                            {entry.country.name}
                          </Link>
                        </td>
                        <td className="text-sm muted">{entry.country.continent}</td>
                        <td className="text-sm font-semibold">
                          {entry.direction ? (
                            <span>
                              <span aria-hidden="true" className="mr-1 text-teal">
                                {COMPASS_ARROWS[entry.direction]}
                              </span>
                              {entry.direction}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="num text-sm font-semibold tabular-nums">{fmt(entry.distanceKm)} km</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <p className="mt-3 text-sm muted">
              Need to intersect 2 or 3 wrong guesses at once? Try the{" "}
              <Link href="/globle-solver" className="inline-link">
                Globle &amp; distance solver
              </Link>{" "}
              or{" "}
              <Link href="/worldle-solver" className="inline-link">
                Worldle direction solver
              </Link>
              .
            </p>
          </section>

          {/* ── 3-Fact Folded Mini-Quiz ── */}
          <section aria-labelledby="mini-quiz">
            <h2 id="mini-quiz" className="heading">
              Quick 3-fact recall check
            </h2>
            <p className="mt-2 muted">
              Tap each card to check your memory of {inSentence} before opening a daily grid.
            </p>
            <div className="mt-4 space-y-3">
              {miniQuizFacts.map((fact) => (
                <details key={fact.label} className="envelope">
                  <summary>
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-teal">{fact.label}</p>
                      <p className="mt-0.5 font-semibold text-ink">{fact.prompt}</p>
                    </div>
                    <span className="envelope-action">
                      <span className="when-closed">Reveal</span>
                      <span className="when-open">Hide</span>
                    </span>
                  </summary>
                  <div className="envelope-body">
                    <p className="font-semibold text-ink">{fact.answer}</p>
                  </div>
                </details>
              ))}
            </div>
          </section>

          {/* ── Peer Links: Same Language & Same Region ── */}
          {sameLanguagePeers.length > 0 || sameRegionPeers.length > 0 ? (
            <section aria-labelledby="peer-countries" className="space-y-6">
              <h2 id="peer-countries" className="heading">
                Related countries for GeoGrid &amp; Originle
              </h2>
              {sameLanguagePeers.length > 0 ? (
                <div className="sheet p-5">
                  <h3 className="subheading">Shared official language peers</h3>
                  <p className="mt-1 text-sm muted">
                    Countries sharing an official language ({country.languages.join(", ")}) with {inSentence}:
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {sameLanguagePeers.map((peer) => (
                      <li key={peer.code}>
                        <Link
                          href={`/countries/${peer.slug}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-paper px-3 py-1 text-sm font-medium hover:border-teal hover:text-teal"
                        >
                          <span aria-hidden="true">{peer.flag}</span>
                          {peer.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {sameRegionPeers.length > 0 ? (
                <div className="sheet p-5">
                  <h3 className="subheading">Other countries in {country.region}</h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {sameRegionPeers.map((peer) => (
                      <li key={peer.code}>
                        <Link
                          href={`/countries/${peer.slug}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-paper px-3 py-1 text-sm font-medium hover:border-teal hover:text-teal"
                        >
                          <span aria-hidden="true">{peer.flag}</span>
                          {peer.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          ) : null}

          {/* ── Country FAQ + FAQPage JSON-LD ── */}
          <section aria-labelledby="country-faq">
            <h2 id="country-faq" className="heading">
              {country.name} geography questions
            </h2>
            <div className="mt-5">
              <Faq items={faq} />
            </div>
          </section>
        </div>

        {/* ── Sticky Sidebar ── */}
        <aside className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
          <CountrySilhouettePreview code={country.code} name={country.name} continent={country.continent} />

          <section aria-labelledby="play-solve-cta" className="sheet p-5">
            <h2 id="play-solve-cta" className="subheading">
              Play &amp; solve right now
            </h2>
            <p className="mt-2 text-sm muted">
              Put your knowledge of {inSentence} to work in a free playable game or open a solver for your current puzzle.
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              <Link href="/play/unlimited" className="btn btn-primary w-full text-sm">
                Play Unlimited Country Dossier
              </Link>
              <Link href="/travle-solver" className="btn btn-ghost w-full text-sm">
                Travle Border Route Solver
              </Link>
              <Link href="/geogrid-solver" className="btn btn-ghost w-full text-sm">
                GeoGrid Trait Solver
              </Link>
            </div>
            <p className="mt-3 text-center text-sm muted">
              Or try today&apos;s{" "}
              <Link href="/play/grid" className="inline-link">
                3×3 Geo Rarity Grid
              </Link>
              .
            </p>
          </section>

          {relatedLists.length > 0 ? (
            <section aria-labelledby="featured-lists" className="sheet p-5">
              <h2 id="featured-lists" className="subheading">
                Quiz lists featuring {country.name}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {relatedLists.map((list) => (
                  <li key={list.slug}>
                    <Link href={`/lists/${list.slug}`} className="inline-link text-sm font-semibold">
                      {list.h1}
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-rule pt-3 text-sm">
                <Link href="/lists" className="inline-link">
                  Browse all geography quiz lists →
                </Link>
              </p>
            </section>
          ) : null}
        </aside>
      </div>
    </PageShell>
  );
}
