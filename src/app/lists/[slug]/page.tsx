import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QuizListToggle, type QuizListCountry } from "@/components/countries/QuizListToggle";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { COUNTRY_GEO } from "@/data/country-geo";
import { getCountryList, getListCount } from "@/lib/countries/lists";
import { itemListJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const resolved = getCountryList(slug);
  if (!resolved) {
    return { title: "Quiz list not found", robots: { index: false, follow: true } };
  }
  const { list } = resolved;
  return pageMetadata({
    title: list.title,
    description: list.description,
    path: `/lists/${list.slug}`,
  });
}

export default async function CountryListPage({ params }: Props) {
  const { slug } = await params;
  const resolved = getCountryList(slug);
  if (!resolved) notFound();

  const { list, countries, stats, relatedLists } = resolved;
  const ranked = list.sort !== "name";

  const dtoCountries: QuizListCountry[] = countries.map((country) => ({
    code: country.code,
    slug: country.slug,
    name: country.name,
    flag: country.flag,
    continent: country.continent,
    region: country.region,
    capital: country.capital,
    areaKm2: COUNTRY_GEO[country.code]?.areaKm2 ?? 0,
    neighborCount: COUNTRY_GEO[country.code]?.neighbors.length ?? 0,
    landlocked: country.landlocked,
    island: country.island,
  }));

  return (
    <PageShell
      path={`/lists/${list.slug}`}
      crumbName={list.shortTitle}
      parents={[{ name: "Quiz lists", path: "/lists" }]}
      title={list.h1}
      lead={list.intro}
    >
      <div className="space-y-12">
        {/* ── Summary Stats Strip ── */}
        <section aria-label="List summary statistics">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="sheet p-4">
              <dt className="text-xs font-bold uppercase tracking-wide muted">Total countries</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">{stats.count}</dd>
            </div>
            <div className="sheet p-4">
              <dt className="text-xs font-bold uppercase tracking-wide muted">Continents</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
                {stats.continents.length}
              </dd>
              <p className="mt-0.5 text-xs muted">{stats.continents.join(", ")}</p>
            </div>
            <div className="sheet p-4">
              <dt className="text-xs font-bold uppercase tracking-wide muted">Landlocked / Island</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
                {stats.landlockedCount} / {stats.islandCount}
              </dd>
              <p className="mt-0.5 text-xs muted">Landlocked · zero-border island</p>
            </div>
            <div className="sheet p-4">
              <dt className="text-xs font-bold uppercase tracking-wide muted">Avg land borders</dt>
              <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
                {stats.avgNeighbors}
              </dd>
              <p className="mt-0.5 text-xs muted">Natural Earth 1:10m</p>
            </div>
          </dl>
        </section>

        {/* ── Full SSR List + Interactive Timed Quiz Toggle ── */}
        <QuizListToggle
          listSlug={list.slug}
          listTitle={list.h1}
          countries={dtoCountries}
          ranked={ranked}
        />

        {/* ── Play & Solve Conversion Band ── */}
        <section aria-labelledby="list-play-cta" className="sheet flex flex-wrap items-center justify-between gap-5 p-6">
          <div className="max-w-[54ch]">
            <h2 id="list-play-cta" className="subheading">
              Turn this cheat-sheet into a winning streak
            </h2>
            <p className="mt-1.5 text-sm muted">
              Test these countries inside our daily 3×3 Geo Rarity Grid, intersect multiple traits in the GeoGrid Solver, or launch an unlimited Passport Dossier round.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/play/grid" className="btn btn-primary">
              Play Geo Rarity Grid
            </Link>
            <Link href="/geogrid-solver" className="btn btn-ghost">
              Open GeoGrid Solver
            </Link>
            <Link href="/play/unlimited" className="btn btn-ghost">
              Play Unlimited Dossier
            </Link>
          </div>
        </section>

        {/* ── Related Lists Cross-Links ── */}
        {relatedLists.length > 0 ? (
          <section aria-labelledby="related-lists">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="related-lists" className="heading">
                More geography &amp; GeoGrid lists
              </h2>
              <Link href="/lists" className="inline-link text-sm font-semibold">
                View all quiz lists
              </Link>
            </div>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {relatedLists.map((related) => (
                <li key={related.slug} className="sheet flex items-center justify-between gap-3 p-4">
                  <Link href={`/lists/${related.slug}`} className="inline-link font-semibold">
                    {related.h1}
                  </Link>
                  <span className="shrink-0 rounded-full bg-paper-deep px-2.5 py-0.5 text-xs font-bold tabular-nums muted">
                    {getListCount(related.slug)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* ── FAQ + FAQPage JSON-LD ── */}
        <section aria-labelledby="list-faq">
          <h2 id="list-faq" className="heading">
            {list.h1} FAQ
          </h2>
          <div className="mt-5">
            <Faq items={list.faq} />
          </div>
        </section>
      </div>

      <JsonLd
        data={itemListJsonLd(
          list.h1,
          countries.map((country) => ({ name: country.name, path: `/countries/${country.slug}` })),
        )}
      />
    </PageShell>
  );
}
