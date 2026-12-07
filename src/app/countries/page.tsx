import type { Metadata } from "next";
import { CountryDirectory, type DirectoryCountry } from "@/components/countries/CountryDirectory";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO } from "@/data/country-geo";
import { COUNTRY_COUNT } from "@/lib/countries";
import { COUNTRY_LISTS } from "@/lib/countries/lists";
import { itemListJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: `${COUNTRY_COUNT} Country Geography Cheat-Sheets & Borders`,
  description: `Player-first geography cheat-sheets for all ${COUNTRY_COUNT} countries: exact land borders, 10 closest non-bordering countries in km, map silhouettes, and GeoGrid traits.`,
  path: "/countries",
});

const DIRECTORY_COUNTRIES: DirectoryCountry[] = [...COUNTRY_ROWS]
  .sort((a, b) => a.name.localeCompare(b.name, "en"))
  .map((country) => ({
    code: country.code,
    slug: country.slug,
    name: country.name,
    flag: country.flag,
    continent: country.continent,
    region: country.region,
    capital: country.capital,
    languages: country.languages,
    neighborCount: COUNTRY_GEO[country.code]?.neighbors.length ?? 0,
    landlocked: country.landlocked,
    island: country.island,
  }));

const CONTINENTS = [...new Set(DIRECTORY_COUNTRIES.map((country) => country.continent))].sort();

const FAQ = [
  {
    question: "How are these country cheat-sheets built for daily geography games?",
    answer: `Every one of the ${COUNTRY_COUNT} country pages combines Natural Earth 1:10m border-to-border distances, zero-km land neighbors, compass bearings, map silhouettes, official languages, and GeoGrid tags so Originle, Globle, Worldle, Travle, and GeoGrid players can study real game clues instead of encyclopedic trivia.`,
  },
  {
    question: "How are border-to-border distances calculated?",
    answer:
      "All distances between countries are computed offline from Natural Earth v5.1.2 1:10m primary country polygons (closest boundary-to-boundary spherical distance in kilometres), where 0 km indicates a shared land border.",
  },
  {
    question: "Can I quiz myself on country groups instead of reading one country at a time?",
    answer: `Yes — visit our ${COUNTRY_LISTS.length} curated Geography & GeoGrid Quiz Lists (landlocked countries, island nations, border counts, official languages, and A–Z letters), each equipped with a timed "Quiz Yourself" mode.`,
  },
];

export default function CountriesDirectoryPage() {
  return (
    <PageShell
      path="/countries"
      crumbName="Countries"
      title={`${COUNTRY_COUNT} country geography cheat-sheets`}
      lead="Exact land borders, top 10 closest non-bordering countries in kilometres, map silhouettes, and GeoGrid traits — built for Originle, Globle, Worldle, Travle, and GeoGrid players."
    >
      <nav aria-label="Related geography hubs" className="mb-8 flex flex-wrap gap-3">
        <Link href="/lists" className="btn btn-primary">
          Browse {COUNTRY_LISTS.length} Quiz Lists
        </Link>
        <Link href="/play" className="btn btn-ghost">
          Play Passport Dossier
        </Link>
        <Link href="/solver" className="btn btn-ghost">
          Open Geography Solvers
        </Link>
      </nav>

      <CountryDirectory countries={DIRECTORY_COUNTRIES} continents={CONTINENTS} />

      <section aria-labelledby="countries-faq" className="mt-14">
        <h2 id="countries-faq" className="heading">
          About these country cheat-sheets
        </h2>
        <div className="mt-5">
          <Faq items={FAQ} />
        </div>
      </section>

      <JsonLd
        data={itemListJsonLd(
          `${COUNTRY_COUNT} Country Geography Cheat-Sheets`,
          DIRECTORY_COUNTRIES.map((country) => ({ name: country.name, path: `/countries/${country.slug}` })),
        )}
      />
    </PageShell>
  );
}
