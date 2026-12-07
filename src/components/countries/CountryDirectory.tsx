"use client";

import { useMemo, useState } from "react";
import Link from "@/components/shared/Link";

export interface DirectoryCountry {
  code: string;
  slug: string;
  name: string;
  flag: string;
  continent: string;
  region: string;
  capital: string | null;
  languages: string[];
  neighborCount: number;
  landlocked: boolean;
  island: boolean;
}

interface Props {
  countries: DirectoryCountry[];
  continents: string[];
}

type GeoFilter = "all" | "landlocked" | "island" | "coastal";

export function CountryDirectory({ countries, continents }: Props) {
  const [query, setQuery] = useState("");
  const [selectedContinent, setSelectedContinent] = useState<string>("All");
  const [geoFilter, setGeoFilter] = useState<GeoFilter>("all");

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return countries.filter((country) => {
      if (selectedContinent !== "All" && country.continent !== selectedContinent) return false;
      if (geoFilter === "landlocked" && !country.landlocked) return false;
      if (geoFilter === "island" && !country.island) return false;
      if (geoFilter === "coastal" && (country.landlocked || country.island)) return false;
      if (!normalizedQuery) return true;
      const haystack = `${country.name} ${country.capital ?? ""} ${country.region} ${country.languages.join(" ")}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [countries, selectedContinent, geoFilter, normalizedQuery]);

  const grouped = useMemo(() => {
    const map = new Map<string, DirectoryCountry[]>();
    for (const continent of continents) {
      map.set(continent, []);
    }
    for (const country of filtered) {
      const bucket = map.get(country.continent);
      if (bucket) bucket.push(country);
    }
    return [...map.entries()].filter(([, rows]) => rows.length > 0);
  }, [filtered, continents]);

  const isFiltered = Boolean(normalizedQuery) || selectedContinent !== "All" || geoFilter !== "all";

  return (
    <div className="space-y-10">
      <section aria-label="Filter countries" className="sheet space-y-4 p-5 sm:p-6">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div>
            <label htmlFor="country-directory-search" className="block text-sm font-semibold">
              Search 197 countries by name, capital, region, or language
            </label>
            <input
              id="country-directory-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. Kenya, Tokyo, Portuguese, Balkans…"
              className="mt-1.5 w-full rounded-md border border-rule bg-paper px-4 py-2.5 text-base text-ink placeholder:text-ink-soft/75 focus:border-teal focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Geography filter">
            {(
              [
                ["all", "All (197)"],
                ["landlocked", "Landlocked (45)"],
                ["island", "Islands (39)"],
                ["coastal", "Coastal"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={geoFilter === key}
                onClick={() => setGeoFilter(key)}
                className="segment text-sm"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Continent filter">
          <button
            type="button"
            aria-pressed={selectedContinent === "All"}
            onClick={() => setSelectedContinent("All")}
            className="segment text-sm"
          >
            All continents
          </button>
          {continents.map((continent) => (
            <button
              key={continent}
              type="button"
              aria-pressed={selectedContinent === continent}
              onClick={() => setSelectedContinent(continent)}
              className="segment text-sm"
            >
              {continent}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm muted">
          <p aria-live="polite">
            Showing <strong className="text-ink">{filtered.length}</strong> of {countries.length} countries
          </p>
          {isFiltered ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedContinent("All");
                setGeoFilter("all");
              }}
              className="inline-link text-sm font-semibold"
            >
              Reset filters
            </button>
          ) : (
            <nav aria-label="Jump to continent" className="flex flex-wrap gap-x-3 gap-y-1">
              {continents.map((continent) => (
                <a
                  key={continent}
                  href={`#continent-${continent.toLowerCase().replace(/\s+/g, "-")}`}
                  className="inline-link text-sm"
                >
                  {continent}
                </a>
              ))}
            </nav>
          )}
        </div>
      </section>

      {grouped.length === 0 ? (
        <div className="sheet p-6 text-center">
          <p className="font-display text-lg font-semibold">No countries match those filters.</p>
          <p className="mt-1 text-sm muted">Try clearing the search query or switching back to All continents.</p>
        </div>
      ) : (
        <div className="space-y-12">
          {grouped.map(([continent, rows]) => (
            <section
              key={continent}
              id={`continent-${continent.toLowerCase().replace(/\s+/g, "-")}`}
              aria-labelledby={`heading-${continent.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-2">
                <h2 id={`heading-${continent.toLowerCase().replace(/\s+/g, "-")}`} className="heading">
                  {continent}
                </h2>
                <span className="text-sm font-semibold muted">
                  {rows.length} {rows.length === 1 ? "country" : "countries"}
                </span>
              </div>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {rows.map((country) => (
                  <li key={country.code} className="sheet flex flex-col justify-between p-4">
                    <div>
                      <Link href={`/countries/${country.slug}`} className="inline-link font-display text-lg font-semibold">
                        <span aria-hidden="true" className="mr-2">
                          {country.flag}
                        </span>
                        {country.name}
                      </Link>
                      <p className="mt-1 text-sm muted">
                        {country.capital ? `${country.capital} · ` : ""}
                        {country.region}
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                      <span className="rounded bg-paper-deep px-2 py-0.5 font-medium text-ink-soft">
                        {country.neighborCount === 0
                          ? "0 borders"
                          : country.neighborCount === 1
                            ? "1 border"
                            : `${country.neighborCount} borders`}
                      </span>
                      {country.landlocked ? (
                        <span className="rounded bg-paper-deep px-2 py-0.5 font-medium text-ink-soft">Landlocked</span>
                      ) : country.island ? (
                        <span className="rounded bg-teal-wash px-2 py-0.5 font-medium text-teal">Island nation</span>
                      ) : (
                        <span className="rounded bg-paper-deep px-2 py-0.5 font-medium text-ink-soft">Coastal</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
