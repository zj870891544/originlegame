import type { Metadata } from "next";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { COUNTRY_LISTS, getListCount, LIST_CATEGORIES } from "@/lib/countries/lists";
import { itemListJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: `${COUNTRY_LISTS.length} Geography & GeoGrid Quiz Lists (Timed Recall)`,
  description: `Study and quiz yourself on ${COUNTRY_LISTS.length} curated geography lists: landlocked countries, island nations, border counts, official languages, largest/smallest nations, and A–Z letters.`,
  path: "/lists",
});

export default function ListsHubPage() {
  const nonAlphabetCategories = LIST_CATEGORIES.filter((cat) => cat.key !== "alphabet");
  const alphabetLists = COUNTRY_LISTS.filter((list) => list.category === "alphabet");

  return (
    <PageShell
      path="/lists"
      crumbName="Quiz lists"
      title="Geography & GeoGrid quiz lists"
      lead={`Browse ${COUNTRY_LISTS.length} zero-clutter geography reference lists — every page doubles as a timed "Quiz Yourself" recall drill built for GeoGrid, Countryle, Travle, and Originle players.`}
    >
      <nav aria-label="Jump to list category" className="mb-10 flex flex-wrap gap-2.5">
        {LIST_CATEGORIES.map((category) => (
          <a key={category.key} href={`#cat-${category.key}`} className="segment text-sm">
            {category.label}
          </a>
        ))}
      </nav>

      <div className="space-y-14">
        {nonAlphabetCategories.map((category) => {
          const lists = COUNTRY_LISTS.filter((item) => item.category === category.key);
          return (
            <section key={category.key} id={`cat-${category.key}`} aria-labelledby={`heading-${category.key}`}>
              <h2 id={`heading-${category.key}`} className="heading">
                {category.label}
              </h2>
              <p className="mt-2 max-w-[66ch] muted">{category.description}</p>
              <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {lists.map((list) => {
                  const count = getListCount(list.slug);
                  return (
                    <li key={list.slug} className="sheet flex flex-col justify-between p-5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="subheading">
                            <Link href={`/lists/${list.slug}`} className="inline-link">
                              {list.shortTitle}
                            </Link>
                          </h3>
                          <span className="shrink-0 rounded-full bg-teal-wash px-2.5 py-0.5 text-xs font-bold tabular-nums text-teal">
                            {count}
                          </span>
                        </div>
                        <p className="mt-2 text-sm muted">{list.description}</p>
                      </div>
                      <p className="mt-4 pt-2 text-sm font-semibold">
                        <Link href={`/lists/${list.slug}`} className="inline-link">
                          View list &amp; quiz yourself →
                        </Link>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        <section id="cat-alphabet" aria-labelledby="heading-alphabet">
          <h2 id="heading-alphabet" className="heading">
            Alphabet A–Z country quizzes
          </h2>
          <p className="mt-2 max-w-[66ch] muted">
            Pick any starting letter to see landlocked, island, and border breakdowns and test your memory. No sovereign country starts with W or X; O (Oman), Q (Qatar), and Y (Yemen) are grouped in our single-letter exclusives quiz.
          </p>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {alphabetLists.map((list) => {
              const count = getListCount(list.slug);
              const badge =
                list.slug === "countries-starting-with-o-q-y"
                  ? "O · Q · Y"
                  : list.slug.replace("countries-starting-with-", "").toUpperCase();
              return (
                <li key={list.slug}>
                  <Link
                    href={`/lists/${list.slug}`}
                    className="sheet flex flex-col items-center justify-center p-4 text-center transition-colors hover:border-teal"
                  >
                    <span className="font-display text-2xl font-bold text-ink">{badge}</span>
                    <span className="mt-1 text-xs font-semibold tabular-nums text-teal">
                      {count} {count === 1 ? "country" : "countries"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="lists-cta" className="sheet flex flex-wrap items-center justify-between gap-5 p-6">
          <div className="max-w-[54ch]">
            <h2 id="lists-cta" className="subheading">
              Ready for a live multi-trait grid?
            </h2>
            <p className="mt-1.5 text-sm muted">
              Combine continents, languages, borders, and starting letters in today&apos;s 3×3 Geo Rarity Grid, or use our GeoGrid Trait Solver to check any combination.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/play/grid" className="btn btn-primary">
              Play Geo Rarity Grid
            </Link>
            <Link href="/geogrid-solver" className="btn btn-ghost">
              GeoGrid Trait Solver
            </Link>
            <Link href="/countries" className="btn btn-ghost">
              All 197 Countries
            </Link>
          </div>
        </section>
      </div>

      <JsonLd
        data={itemListJsonLd(
          "Geography & GeoGrid Quiz Lists",
          COUNTRY_LISTS.map((list) => ({ name: list.h1, path: `/lists/${list.slug}` })),
        )}
      />
    </PageShell>
  );
}
