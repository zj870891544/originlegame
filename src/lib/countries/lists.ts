import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO, type CountryGeo } from "@/data/country-geo";
import type { Country } from "@/lib/countries";

export type CountryListCategory = "geography" | "borders" | "language" | "alphabet" | "size";

export type CountryListSort = "name" | "area-desc" | "area-asc" | "borders-desc";

export interface CountryListFaq {
  question: string;
  answer: string;
}

export interface CountryListDefinition {
  slug: string;
  title: string;
  shortTitle: string;
  h1: string;
  description: string;
  category: CountryListCategory;
  intro: string;
  sort: CountryListSort;
  faq: CountryListFaq[];
  match: (country: Country, geo: CountryGeo) => boolean;
}

export interface CountryListStats {
  count: number;
  landlockedCount: number;
  islandCount: number;
  continents: string[];
  avgNeighbors: number;
}

export interface ResolvedCountryList {
  list: CountryListDefinition;
  countries: Country[];
  stats: CountryListStats;
  relatedLists: CountryListDefinition[];
}

export const LIST_CATEGORIES: readonly {
  key: CountryListCategory;
  label: string;
  description: string;
}[] = [
  {
    key: "geography",
    label: "Landlocked & Islands",
    description: "Every landlocked country and island nation by continent — core GeoGrid rows and Originle landscape clues.",
  },
  {
    key: "borders",
    label: "Borders & Neighbors",
    description: "From doubly landlocked rarities and European microstates to border heavyweights for Travle and Globle.",
  },
  {
    key: "language",
    label: "Official Languages",
    description: "Countries sharing a major official language — essential for GeoGrid intersections and cultural clues.",
  },
  {
    key: "size",
    label: "Size & Area",
    description: "The largest and smallest sovereign countries by land area, globally and by continent.",
  },
  {
    key: "alphabet",
    label: "Alphabet A–Z",
    description: "Starting-letter country lists with landlocked, island, and border breakdowns for GeoGrid and letter trivia.",
  },
];

const BY_CODE = new Map(COUNTRY_ROWS.map((country) => [country.code, country]));

function geoOf(code: string): CountryGeo {
  return COUNTRY_GEO[code];
}

export function firstAsciiLetter(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .charAt(0)
    .toUpperCase();
}

export function isDoublyLandlocked(country: Country, geo: CountryGeo): boolean {
  if (!country.landlocked || geo.neighbors.length === 0) return false;
  return geo.neighbors.every((neighborCode) => BY_CODE.get(neighborCode)?.landlocked === true);
}

// Precompute deterministic top-N sets so `list.match(country, geo)` is exact and consistent everywhere.
const TOP_20_BORDER_CODES = new Set(
  [...COUNTRY_ROWS]
    .sort((a, b) => geoOf(b.code).neighbors.length - geoOf(a.code).neighbors.length || a.name.localeCompare(b.name, "en"))
    .slice(0, 20)
    .map((country) => country.code),
);

const TOP_25_LARGEST_CODES = new Set(
  [...COUNTRY_ROWS]
    .sort((a, b) => geoOf(b.code).areaKm2 - geoOf(a.code).areaKm2 || a.name.localeCompare(b.name, "en"))
    .slice(0, 25)
    .map((country) => country.code),
);

const SMALLEST_25_CODES = new Set(
  [...COUNTRY_ROWS]
    .sort((a, b) => geoOf(a.code).areaKm2 - geoOf(b.code).areaKm2 || a.name.localeCompare(b.name, "en"))
    .slice(0, 25)
    .map((country) => country.code),
);

const TOP_15_EUROPE_CODES = new Set(
  COUNTRY_ROWS.filter((country) => country.continent === "Europe")
    .sort((a, b) => geoOf(b.code).areaKm2 - geoOf(a.code).areaKm2 || a.name.localeCompare(b.name, "en"))
    .slice(0, 15)
    .map((country) => country.code),
);

const TOP_15_AFRICA_CODES = new Set(
  COUNTRY_ROWS.filter((country) => country.continent === "Africa")
    .sort((a, b) => geoOf(b.code).areaKm2 - geoOf(a.code).areaKm2 || a.name.localeCompare(b.name, "en"))
    .slice(0, 15)
    .map((country) => country.code),
);

const TOP_15_ASIA_CODES = new Set(
  COUNTRY_ROWS.filter((country) => country.continent === "Asia")
    .sort((a, b) => geoOf(b.code).areaKm2 - geoOf(a.code).areaKm2 || a.name.localeCompare(b.name, "en"))
    .slice(0, 15)
    .map((country) => country.code),
);

function buildAlphabetList(letter: string): CountryListDefinition {
  const lower = letter.toLowerCase();
  const matched = COUNTRY_ROWS.filter((country) => firstAsciiLetter(country.name) === letter).sort((a, b) =>
    a.name.localeCompare(b.name, "en"),
  );
  const count = matched.length;
  const landlocked = matched.filter((country) => country.landlocked);
  const islands = matched.filter((country) => country.island);
  const mostBorders = [...matched].sort(
    (a, b) => geoOf(b.code).neighbors.length - geoOf(a.code).neighbors.length || a.name.localeCompare(b.name, "en"),
  )[0];
  const mostBordersCount = mostBorders ? geoOf(mostBorders.code).neighbors.length : 0;

  const landlockedText =
    landlocked.length > 0
      ? `${landlocked.length} ${landlocked.length === 1 ? "is" : "are"} landlocked (${landlocked
          .slice(0, 5)
          .map((c) => c.name)
          .join(", ")}${landlocked.length > 5 ? ", and more" : ""})`
      : `none of the ${count} countries starting with ${letter} are landlocked`;

  const islandText =
    islands.length > 0
      ? `${islands.length} ${islands.length === 1 ? "is an" : "are"} island ${islands.length === 1 ? "nation" : "nations"} (${islands
          .slice(0, 5)
          .map((c) => c.name)
          .join(", ")}${islands.length > 5 ? ", and more" : ""})`
      : `none are zero-border island nations`;

  return {
    slug: `countries-starting-with-${lower}`,
    title: `Countries Starting with ${letter} (${count}) — GeoGrid & Quiz List`,
    shortTitle: `Starts with ${letter}`,
    h1: `Countries starting with ${letter}`,
    description: `All ${count} countries starting with the letter ${letter}, with landlocked, island, capital, and border counts for GeoGrid, Countryle, and Originle — plus a timed recall quiz.`,
    category: "alphabet",
    intro: `There are ${count} countries starting with the letter ${letter} in our 197-country world game catalog. Among them, ${landlockedText}, and ${islandText}. Toggle Quiz Yourself below to test how many "${letter}" countries you can name from memory.`,
    sort: "name",
    match: (country) => firstAsciiLetter(country.name) === letter,
    faq: [
      {
        question: `How many countries start with the letter ${letter}?`,
        answer: `There are ${count} sovereign countries starting with ${letter} in standard daily geography games: ${matched
          .slice(0, 8)
          .map((c) => c.name)
          .join(", ")}${count > 8 ? `, plus ${count - 8} more listed above` : ""}.`,
      },
      {
        question: `Which countries starting with ${letter} are landlocked or island nations?`,
        answer:
          landlocked.length > 0 || islands.length > 0
            ? `${
                landlocked.length > 0
                  ? `Landlocked "${letter}" countries (${landlocked.length}): ${landlocked.map((c) => c.name).join(", ")}.`
                  : `There are no landlocked countries starting with ${letter}.`
              } ${
                islands.length > 0
                  ? `Island nations starting with ${letter} (${islands.length}): ${islands.map((c) => c.name).join(", ")}.`
                  : `There are no island nations with zero land borders starting with ${letter}.`
              }`
            : `Every country starting with ${letter} has both a coastline and at least one land border.`,
      },
      {
        question: `Which country starting with ${letter} has the most land borders?`,
        answer: mostBorders
          ? mostBordersCount > 0
            ? `${mostBorders.name} leads all "${letter}" countries with ${mostBordersCount} land ${mostBordersCount === 1 ? "border" : "borders"}.`
            : `None of the countries starting with ${letter} have land borders.`
          : `Check the border count column in the table above.`,
      },
    ],
  };
}

const MULTI_COUNTRY_LETTERS = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K",
  "L", "M", "N", "P", "R", "S", "T", "U", "V", "Z",
] as const;

const CORE_LISTS: CountryListDefinition[] = [
  // ── 1. Landlocked & Islands (11 lists) ──
  {
    slug: "landlocked-countries",
    title: "All 45 Landlocked Countries — List & Timed Quiz",
    shortTitle: "Landlocked countries",
    h1: "All 45 landlocked countries",
    description:
      "Complete list of all 45 landlocked countries in the world across Africa, Europe, Asia, and South America, with border counts, capitals, and an interactive recall quiz.",
    category: "geography",
    intro:
      "A landlocked country has no direct coastline on the open ocean. There are 45 landlocked sovereign states in our 197-country catalog — spanning Africa (16), Europe (15), Asia (12), and South America (2), with zero in North America or Oceania. Use the Quiz Yourself toggle to drill all 45 for GeoGrid and Originle.",
    sort: "name",
    match: (country) => country.landlocked,
    faq: [
      {
        question: "How many landlocked countries are there in the world?",
        answer:
          "There are 45 landlocked countries in the 197-country daily geography catalog (including Kosovo and Vatican City): 16 in Africa, 15 in Europe, 12 in Asia, and 2 in South America.",
      },
      {
        question: "Which continents have no landlocked countries?",
        answer:
          "North America and Oceania have no landlocked countries. Every country in North America touches either the Atlantic, Pacific, or Caribbean, and Oceanian nations are island or continental-island states.",
      },
      {
        question: "What is the largest landlocked country by area?",
        answer:
          "Kazakhstan is the largest landlocked country in the world by surface area at roughly 2.71 million km², even though it borders the enclosed Caspian Sea.",
      },
    ],
  },
  {
    slug: "landlocked-countries-in-europe",
    title: "Landlocked Countries in Europe (15) — List & Quiz",
    shortTitle: "Landlocked in Europe",
    h1: "Landlocked countries in Europe",
    description:
      "All 15 landlocked countries in Europe — from Austria, Switzerland, and Czechia to Vatican City and Liechtenstein — with borders and a timed quiz.",
    category: "geography",
    intro:
      "Fifteen European countries have no open ocean coastline, ranging from Central European crossroads like Austria, Czechia, and Hungary to Alpine microstates like Andorra, Liechtenstein, San Marino, and Vatican City. This is one of the most frequent cells in GeoGrid.",
    sort: "name",
    match: (country) => country.landlocked && country.continent === "Europe",
    faq: [
      {
        question: "How many landlocked countries are in Europe?",
        answer:
          "There are 15 landlocked countries in Europe in standard geography games: Andorra, Austria, Belarus, Czechia, Hungary, Kosovo, Liechtenstein, Luxembourg, Moldova, North Macedonia, San Marino, Serbia, Slovakia, Switzerland, and Vatican City.",
      },
      {
        question: "Which landlocked European country is doubly landlocked?",
        answer:
          "Liechtenstein is Europe's only doubly landlocked country — you must cross at least two borders (through Switzerland or Austria) to reach the open sea.",
      },
      {
        question: "Which landlocked European country has the most borders?",
        answer:
          "Austria and Serbia tie for the most land borders among landlocked European countries with 8 neighbors each, followed closely by Hungary with 7.",
      },
    ],
  },
  {
    slug: "landlocked-countries-in-africa",
    title: "Landlocked Countries in Africa (16) — List & Quiz",
    shortTitle: "Landlocked in Africa",
    h1: "Landlocked countries in Africa",
    description:
      "All 16 landlocked countries in Africa — including Ethiopia, Botswana, Malawi, Mali, Uganda, and Zambia — with border counts and an interactive recall quiz.",
    category: "geography",
    intro:
      "Africa holds more landlocked nations than any other continent, with 16 countries spread across the Sahel, East Africa, and Southern Africa. Many — including Malawi, Uganda, and Burundi — sit on Great Lakes yet still lack ocean access.",
    sort: "name",
    match: (country) => country.landlocked && country.continent === "Africa",
    faq: [
      {
        question: "How many landlocked countries are in Africa?",
        answer:
          "Africa has 16 landlocked countries: Botswana, Burkina Faso, Burundi, Central African Republic, Chad, Eswatini, Ethiopia, Lesotho, Malawi, Mali, Niger, Rwanda, South Sudan, Uganda, Zambia, and Zimbabwe.",
      },
      {
        question: "Is Lesotho completely surrounded by one country?",
        answer:
          "Yes. Lesotho is an enclave completely surrounded by South Africa, making it one of the rare countries in the world with only a single land border.",
      },
      {
        question: "Is Malawi landlocked despite Lake Malawi?",
        answer:
          "Yes. Lake Malawi is a freshwater inland lake with no open-ocean coastline, so Malawi is landlocked and borders Mozambique, Tanzania, and Zambia.",
      },
    ],
  },
  {
    slug: "landlocked-countries-in-asia",
    title: "Landlocked Countries in Asia (12) — List & Quiz",
    shortTitle: "Landlocked in Asia",
    h1: "Landlocked countries in Asia",
    description:
      "All 12 landlocked countries in Asia — from Kazakhstan, Mongolia, and Nepal to Laos, Bhutan, and Uzbekistan — with an interactive GeoGrid quiz.",
    category: "geography",
    intro:
      "Twelve Asian countries are landlocked, concentrated across Central Asia, the Himalayas, the Caucasus, and mainland Southeast Asia. Even Caspian Sea states like Kazakhstan, Azerbaijan, and Turkmenistan count as landlocked because the Caspian is an enclosed basin.",
    sort: "name",
    match: (country) => country.landlocked && country.continent === "Asia",
    faq: [
      {
        question: "How many landlocked countries are in Asia?",
        answer:
          "There are 12 landlocked countries in Asia: Afghanistan, Armenia, Azerbaijan, Bhutan, Kazakhstan, Kyrgyzstan, Laos, Mongolia, Nepal, Tajikistan, Turkmenistan, and Uzbekistan.",
      },
      {
        question: "Which is the only landlocked country in Southeast Asia?",
        answer:
          "Laos is the only landlocked country in Southeast Asia, bordered by Cambodia, China, Myanmar, Thailand, and Vietnam.",
      },
      {
        question: "Which Asian country is doubly landlocked?",
        answer:
          "Uzbekistan is Asia's only doubly landlocked country (and one of only two in the world alongside Liechtenstein). All five of its neighbors — Afghanistan, Kazakhstan, Kyrgyzstan, Tajikistan, and Turkmenistan — are also landlocked.",
      },
    ],
  },
  {
    slug: "landlocked-countries-in-south-america",
    title: "Landlocked Countries in South America (2) — Bolivia & Paraguay",
    shortTitle: "Landlocked in South America",
    h1: "Landlocked countries in South America",
    description:
      "The 2 landlocked countries in South America — Bolivia and Paraguay — with their land neighbors, borders, and GeoGrid trivia.",
    category: "geography",
    intro:
      "Only two countries in all of the Americas are landlocked, and both sit in the heart of South America: Bolivia and Paraguay. Together they are classic high-rarity answers whenever GeoGrid pairs South America with Landlocked.",
    sort: "name",
    match: (country) => country.landlocked && country.continent === "South America",
    faq: [
      {
        question: "Which countries in South America are landlocked?",
        answer:
          "Bolivia and Paraguay are the only two landlocked countries in South America (and in the entire Western Hemisphere).",
      },
      {
        question: "Do Bolivia and Paraguay border each other?",
        answer:
          "Yes. Bolivia and Paraguay share a border across the Gran Chaco region, alongside bordering Argentina and Brazil (while Bolivia also borders Chile and Peru).",
      },
    ],
  },
  {
    slug: "island-nations",
    title: "Island Nations of the World (39) — Complete List & Quiz",
    shortTitle: "Island nations",
    h1: "Island nations with no land borders",
    description:
      "All 39 island nations with zero land borders across Oceania, the Caribbean, Asia, Africa, and Europe — plus a timed GeoGrid recall quiz.",
    category: "geography",
    intro:
      "These 39 sovereign island states sit entirely on one or more islands with zero land borders — meaning no wrong guess ever reads 0 km in Originle or Globle. Countries that share an island with another state (like Ireland, the United Kingdom, Haiti, Indonesia, or Papua New Guinea) are coastal countries with land borders rather than zero-border island nations.",
    sort: "name",
    match: (country) => country.island,
    faq: [
      {
        question: "How many zero-border island nations are in this list?",
        answer:
          "There are 39 sovereign island nations with zero land borders in our 197-country catalog: 12 in Oceania, 11 in North America (the Caribbean), 7 in Asia, 6 in Africa, and 3 in Europe.",
      },
      {
        question: "Why aren't the United Kingdom, Ireland, or Indonesia on the zero-border island list?",
        answer:
          "Although they occupy islands, the UK and Ireland share a land border on the island of Ireland, and Indonesia shares land borders with Malaysia, Papua New Guinea, and Timor-Leste. In border-based games like Travle and Originle, those countries have 0 km land neighbors.",
      },
      {
        question: "Is Australia counted as an island nation?",
        answer:
          "Australia has zero land borders (so it appears on our Countries with No Land Borders list), but geographers classify mainland Australia as a continent rather than an island nation.",
      },
    ],
  },
  {
    slug: "island-nations-in-europe",
    title: "Island Nations in Europe (3) — Cyprus, Iceland & Malta",
    shortTitle: "Islands in Europe",
    h1: "Island nations in Europe",
    description:
      "The 3 zero-border island nations in Europe — Cyprus, Iceland, and Malta — with closest border-to-border distances and GeoGrid clues.",
    category: "geography",
    intro:
      "Europe has three sovereign island nations with no land borders: Iceland in the North Atlantic, plus Malta and Cyprus in the Mediterranean. Because the UK and Ireland share a land border, these three are Europe's only zero-border states.",
    sort: "name",
    match: (country) => country.island && country.continent === "Europe",
    faq: [
      {
        question: "Which European countries are zero-border island nations?",
        answer:
          "Cyprus, Iceland, and Malta are the three zero-border island nations grouped under Europe in our catalog.",
      },
      {
        question: "What is the closest country to Iceland, Malta, and Cyprus?",
        answer:
          "Using Natural Earth boundaries, Malta sits less than 100 km south of Italy, Cyprus sits under 100 km from Türkiye and Syria, and Iceland's nearest sovereign neighbor in the 197-country list is the United Kingdom.",
      },
    ],
  },
  {
    slug: "island-nations-in-asia",
    title: "Island Nations in Asia (7) — Complete List & Quiz",
    shortTitle: "Islands in Asia",
    h1: "Island nations in Asia",
    description:
      "All 7 zero-border island nations in Asia — Bahrain, Japan, Maldives, Philippines, Singapore, Sri Lanka, and Taiwan — with a timed recall quiz.",
    category: "geography",
    intro:
      "Seven Asian countries occupy islands or archipelagos with no land borders: Bahrain in the Persian Gulf, Sri Lanka and the Maldives in the Indian Ocean, Singapore and the Philippines in Southeast Asia, and Japan and Taiwan in East Asia.",
    sort: "name",
    match: (country) => country.island && country.continent === "Asia",
    faq: [
      {
        question: "Which Asian countries are zero-border island nations?",
        answer:
          "The 7 zero-border island nations in Asia are Bahrain, Japan, Maldives, Philippines, Singapore, Sri Lanka, and Taiwan.",
      },
      {
        question: "Why isn't Indonesia or Brunei included here?",
        answer:
          "Indonesia shares land borders with Malaysia, Papua New Guinea, and Timor-Leste, while Brunei shares a land border with Malaysia on Borneo.",
      },
    ],
  },
  {
    slug: "island-nations-in-oceania",
    title: "Island Nations in Oceania (12) — Complete List & Quiz",
    shortTitle: "Islands in Oceania",
    h1: "Island nations in Oceania",
    description:
      "All 12 island nations in Oceania — from Fiji, New Zealand, and Samoa to Kiribati, Palau, and Tuvalu — with capitals and a recall quiz.",
    category: "geography",
    intro:
      "Oceania is the world's most maritime continent, home to 12 zero-border island nations spanning Polynesia, Melanesia, Micronesia, and New Zealand. Memorizing the smaller Pacific states (Nauru, Palau, Tuvalu, Vanuatu, Kiribati) is a huge rarity edge in GeoGrid.",
    sort: "name",
    match: (country) => country.island && country.continent === "Oceania",
    faq: [
      {
        question: "How many island nations are in Oceania?",
        answer:
          "There are 12 zero-border island nations in Oceania: Fiji, Kiribati, Marshall Islands, Micronesia, Nauru, New Zealand, Palau, Samoa, Solomon Islands, Tonga, Tuvalu, and Vanuatu. Australia (continental landmass) and Papua New Guinea (which borders Indonesia) make up the rest of Oceania's 14 countries.",
      },
      {
        question: "Which island nation in Oceania is the smallest?",
        answer:
          "Tuvalu (23 km²) and Nauru (29 km²) are the two smallest island nations in Oceania — and among the four smallest countries on Earth.",
      },
    ],
  },
  {
    slug: "island-nations-in-north-america",
    title: "Island Nations in North America & the Caribbean (11) — Quiz",
    shortTitle: "Islands in North America",
    h1: "Island nations in North America",
    description:
      "All 11 zero-border island nations in North America and the Caribbean — from Cuba and Jamaica to Barbados, Grenada, and Trinidad & Tobago.",
    category: "geography",
    intro:
      "North America's 11 zero-border island nations are all Caribbean states — from Cuba, Jamaica, and the Bahamas to the Lesser Antilles chain of Barbados, Dominica, Grenada, and Trinidad & Tobago. Note that Haiti and the Dominican Republic share Hispaniola, giving each 1 land border.",
    sort: "name",
    match: (country) => country.island && country.continent === "North America",
    faq: [
      {
        question: "How many zero-border island nations are in North America?",
        answer:
          "There are 11 zero-border island nations in North America, all in the Caribbean: Antigua & Barbuda, Bahamas, Barbados, Cuba, Dominica, Grenada, Jamaica, St. Kitts & Nevis, St. Lucia, St. Vincent & Grenadines, and Trinidad & Tobago.",
      },
      {
        question: "Why aren't Haiti and the Dominican Republic on this list?",
        answer:
          "Haiti and the Dominican Republic share a land border on the island of Hispaniola, so each has 1 land neighbor rather than zero.",
      },
    ],
  },
  {
    slug: "island-nations-in-africa",
    title: "Island Nations in Africa (6) — Complete List & Quiz",
    shortTitle: "Islands in Africa",
    h1: "Island nations in Africa",
    description:
      "All 6 island nations in Africa — Cape Verde, Comoros, Madagascar, Mauritius, São Tomé & Príncipe, and Seychelles — with languages and a recall quiz.",
    category: "geography",
    intro:
      "Six sovereign African states are zero-border island nations: Madagascar, Mauritius, Seychelles, and Comoros in the Indian Ocean, plus Cape Verde and São Tomé & Príncipe in the Atlantic. They are favorite low-rarity picks for Africa × Island or Portuguese/French GeoGrid rows.",
    sort: "name",
    match: (country) => country.island && country.continent === "Africa",
    faq: [
      {
        question: "What are the 6 island nations in Africa?",
        answer:
          "Africa's 6 zero-border island nations are Cape Verde, Comoros, Madagascar, Mauritius, São Tomé & Príncipe, and Seychelles.",
      },
      {
        question: "Which African island nations speak Portuguese?",
        answer:
          "Cape Verde and São Tomé & Príncipe are Africa's two Portuguese-speaking island nations, both located in the Atlantic Ocean.",
      },
    ],
  },

  // ── 2. Borders & Neighbors (7 lists) ──
  {
    slug: "countries-with-one-border",
    title: "Countries with Only 1 Land Border (17) — List & Quiz",
    shortTitle: "1 land border",
    h1: "Countries with only 1 land border",
    description:
      "All 17 countries that share a land border with just one neighbor — from Canada, Portugal, and South Korea to Lesotho, San Marino, and Monaco.",
    category: "borders",
    intro:
      "Seventeen countries touch exactly one other sovereign state by land. The group includes peninsulas (Portugal, South Korea, Qatar, Denmark), shared-island states (Ireland, United Kingdom, Haiti, Dominican Republic, Papua New Guinea, Brunei, Timor-Leste), enclaves (Lesotho, San Marino, Vatican City, Gambia, Monaco), and continental neighbor Canada.",
    sort: "name",
    match: (_country, geo) => geo.neighbors.length === 1,
    faq: [
      {
        question: "How many countries border only one other country?",
        answer:
          "Seventeen countries in our Natural Earth 197-country border matrix have exactly 1 land neighbor: Brunei, Canada, Denmark, Dominican Republic, Gambia, Haiti, Ireland, Lesotho, Monaco, Papua New Guinea, Portugal, Qatar, San Marino, South Korea, Timor-Leste, United Kingdom, and Vatican City.",
      },
      {
        question: "Which countries are enclaves completely surrounded by a single neighbor?",
        answer:
          "Lesotho (surrounded by South Africa), San Marino (surrounded by Italy), and Vatican City (surrounded by Italy) are landlocked enclaves with just 1 land border.",
      },
    ],
  },
  {
    slug: "countries-with-two-borders",
    title: "Countries with Exactly 2 Land Borders (30) — List & Quiz",
    shortTitle: "2 land borders",
    h1: "Countries with exactly 2 land borders",
    description:
      "All 30 countries that border exactly two neighbors — including the United States, Netherlands, Sweden, Nepal, Mongolia, and Liechtenstein.",
    category: "borders",
    intro:
      "Thirty countries share a land border with exactly two sovereign neighbors. Some are giant nations sitting between two neighbors (the United States, Mongolia), while others are classic buffer states or microstates tucked between two giants (Nepal, Bhutan, Andorra, Liechtenstein, Moldova, Uruguay).",
    sort: "name",
    match: (_country, geo) => geo.neighbors.length === 2,
    faq: [
      {
        question: "How many countries have exactly 2 land borders?",
        answer:
          "Thirty countries have exactly 2 land borders in our Natural Earth border graph, spanning Europe, Asia, Africa, and the Americas.",
      },
      {
        question: "Which landlocked countries have only 2 neighbors?",
        answer:
          "Andorra (France & Spain), Bhutan (China & India), Eswatini (Mozambique & South Africa), Liechtenstein (Austria & Switzerland), Moldova (Romania & Ukraine), Mongolia (China & Russia), and Nepal (China & India) are landlocked states with exactly 2 neighbors.",
      },
    ],
  },
  {
    slug: "countries-with-most-borders",
    title: "Top 20 Countries with the Most Land Borders — Ranked Quiz",
    shortTitle: "Most land borders",
    h1: "Top 20 countries with the most land borders",
    description:
      "Ranked list of the 20 countries with the most land neighbors — led by China and Russia (14), Brazil and France (10), and DR Congo and Germany (9).",
    category: "borders",
    intro:
      "In Travle and Border Hop, high-border hub countries are the shortcuts that connect entire continents. China and Russia lead the world with 14 land neighbors each, followed by Brazil and France (10, counting French Guiana's borders with Brazil and Suriname), and DR Congo and Germany (9). Nineteen countries have 7 or more borders, with ties at 6 broken alphabetically.",
    sort: "borders-desc",
    match: (country) => TOP_20_BORDER_CODES.has(country.code),
    faq: [
      {
        question: "Which countries have the most land borders in the world?",
        answer:
          "China and Russia tie for first place with 14 land neighbors each in our 197-country Natural Earth border matrix.",
      },
      {
        question: "Why does France have 10 land borders in Natural Earth?",
        answer:
          "Metropolitan France borders 8 countries in Europe (Andorra, Belgium, Germany, Italy, Luxembourg, Monaco, Spain, Switzerland), and its overseas department French Guiana borders Brazil and Suriname in South America — bringing the total to 10.",
      },
      {
        question: "Which African country has the most borders?",
        answer:
          "The Democratic Republic of the Congo (DR Congo) leads Africa with 9 land borders, followed by Tanzania and Zambia with 8 each.",
      },
    ],
  },
  {
    slug: "countries-with-no-land-borders",
    title: "Countries with No Land Borders (40) — Complete List & Quiz",
    shortTitle: "No land borders",
    h1: "Countries with no land borders",
    description:
      "All 40 sovereign countries with zero land borders — all 39 island nations plus continental Australia — with an interactive recall quiz.",
    category: "borders",
    intro:
      "Forty countries in the 197-country catalog share zero land borders with any other sovereign nation: all 39 zero-border island nations plus continental Australia. In Originle and Globle, these countries never trigger a 0 km adjacent-neighbor hint from another country.",
    sort: "name",
    match: (_country, geo) => geo.neighbors.length === 0,
    faq: [
      {
        question: "How many countries have no land borders?",
        answer:
          "Exactly 40 countries in our 197-country Natural Earth catalog have zero land borders: the 39 zero-border island nations plus Australia.",
      },
      {
        question: "Can countries with no land borders appear in Travle or Border Hop?",
        answer:
          "Because standard Travle and Border Hop follow land borders, zero-border states cannot connect to mainland routes without special ferry rules.",
      },
    ],
  },
  {
    slug: "doubly-landlocked-countries",
    title: "Doubly Landlocked Countries (2) — Liechtenstein & Uzbekistan",
    shortTitle: "Doubly landlocked",
    h1: "Doubly landlocked countries",
    description:
      "Only 2 countries on Earth are doubly landlocked: Liechtenstein and Uzbekistan. Learn their borders, distances, and why this trivia gem wins GeoGrid.",
    category: "borders",
    intro:
      "A doubly landlocked country is a landlocked state surrounded exclusively by other landlocked states — meaning you must cross at least two international borders to reach an open ocean. Only two countries on Earth qualify: Liechtenstein in Europe and Uzbekistan in Central Asia.",
    sort: "name",
    match: (country, geo) => isDoublyLandlocked(country, geo),
    faq: [
      {
        question: "Which two countries are doubly landlocked?",
        answer:
          "Liechtenstein (bordered only by landlocked Austria and Switzerland) and Uzbekistan (bordered only by landlocked Afghanistan, Kazakhstan, Kyrgyzstan, Tajikistan, and Turkmenistan) are the only two doubly landlocked countries in the world.",
      },
      {
        question: "Are there any triply landlocked countries?",
        answer:
          "No. There are currently no triply landlocked sovereign countries anywhere on Earth.",
      },
    ],
  },
  {
    slug: "european-microstates",
    title: "The 6 European Microstates — List, Borders & Quiz",
    shortTitle: "European microstates",
    h1: "European microstates",
    description:
      "All 6 European microstates under 500 km² — Vatican City, Monaco, San Marino, Liechtenstein, Malta, and Andorra — with borders and a quick quiz.",
    category: "borders",
    intro:
      "Europe's six classic microstates each cover less than 500 km²: Vatican City (1 km²), Monaco (19 km²), San Marino (60 km²), Liechtenstein (137 km²), Malta (326 km²), and Andorra (451 km²). Four are landlocked, one is a Mediterranean island nation (Malta), and one sits on the French Riviera (Monaco).",
    sort: "area-asc",
    match: (country, geo) => country.continent === "Europe" && geo.areaKm2 <= 500,
    faq: [
      {
        question: "What are the 6 European microstates?",
        answer:
          "Sorted from smallest to largest by area, Europe's six microstates are Vatican City, Monaco, San Marino, Liechtenstein, Malta, and Andorra.",
      },
      {
        question: "Which European microstates are not landlocked?",
        answer:
          "Malta (an island nation in the Mediterranean) and Monaco (on the Mediterranean coast bordered by France) are the only two coastal European microstates.",
      },
    ],
  },
  {
    slug: "countries-with-five-or-more-borders",
    title: "Countries with 5 or More Land Borders (61) — GeoGrid List",
    shortTitle: "5+ land borders",
    h1: "Countries with 5 or more land borders",
    description:
      "All 61 countries bordering 5 or more neighbors — essential for GeoGrid '5+ Borders' rows, Travle hub planning, and Border Hop.",
    category: "borders",
    intro:
      "Sixty-one sovereign countries share land borders with at least five neighbors, forming the backbone of mainland Eurasia, Africa, and South America. Use this list to nail GeoGrid's '5+ Borders' cells and spot multi-way Travle hubs.",
    sort: "borders-desc",
    match: (_country, geo) => geo.neighbors.length >= 5,
    faq: [
      {
        question: "How many countries have 5 or more land borders?",
        answer:
          "There are 61 countries with 5 or more land borders in our Natural Earth 197-country dataset, led by China and Russia with 14 each.",
      },
      {
        question: "Are there any countries in North America or Oceania with 5+ borders?",
        answer:
          "No. Every country with 5 or more land borders lies in Africa, Asia, Europe, or South America. In North America, Guatemala has the most land borders at 4.",
      },
    ],
  },

  // ── 3. Official Languages (10 lists) ──
  {
    slug: "english-speaking-countries",
    title: "English-Speaking Countries (58) — Official Language Quiz",
    shortTitle: "English-speaking",
    h1: "English-speaking countries",
    description:
      "All 58 countries with English as an official language across all 6 inhabited continents — great for GeoGrid language cells and recall practice.",
    category: "language",
    intro:
      "English is an official language in 58 countries across every inhabited continent — from island microstates in the Caribbean and Oceania to major African, Asian, European, and North American nations. For GeoGrid rarity, look toward lesser-guessed matches like Belize, Guyana, Eswatini, Malta, or Vanuatu.",
    sort: "name",
    match: (country) => country.languages.includes("English"),
    faq: [
      {
        question: "How many countries list English as an official language?",
        answer:
          "Fifty-eight countries in our 197-country catalog list English among their official languages, spanning all six inhabited continents.",
      },
      {
        question: "Which South American country has English as an official language?",
        answer:
          "Guyana is the only sovereign country in South America where English is an official language.",
      },
    ],
  },
  {
    slug: "french-speaking-countries",
    title: "French-Speaking Countries (30) — Official Language Quiz",
    shortTitle: "French-speaking",
    h1: "French-speaking countries",
    description:
      "All 30 countries with French as an official language — from France, Belgium, and Canada to West & Central Africa, Haiti, and Vanuatu.",
    category: "language",
    intro:
      "Thirty sovereign countries list French as an official language, with the largest cluster in West and Central Africa alongside European states (France, Belgium, Switzerland, Luxembourg, Monaco), Canada, Haiti, and Pacific nation Vanuatu.",
    sort: "name",
    match: (country) => country.languages.includes("French"),
    faq: [
      {
        question: "How many countries have French as an official language?",
        answer:
          "Thirty countries in our 197-country dataset list French as an official language, including 21 in Africa, 5 in Europe, 2 in North America (Canada and Haiti), 1 in Asia (Lebanon), and 1 in Oceania (Vanuatu).",
      },
      {
        question: "Which island nations have French as an official language?",
        answer:
          "Comoros, Madagascar, Seychelles, and Vanuatu are zero-border island nations with French as an official language (Haiti also speaks French on the island of Hispaniola).",
      },
    ],
  },
  {
    slug: "spanish-speaking-countries",
    title: "Spanish-Speaking Countries (21) — Official Language Quiz",
    shortTitle: "Spanish-speaking",
    h1: "Spanish-speaking countries",
    description:
      "All 21 countries where Spanish is an official language — across South America, Central America, the Caribbean, Spain, and Equatorial Guinea.",
    category: "language",
    intro:
      "Twenty-one countries list Spanish as an official language. Most sit in Latin America and the Caribbean, plus Spain in Europe — and GeoGrid's ultimate rarity pick: Equatorial Guinea, the only Spanish-speaking country in Africa.",
    sort: "name",
    match: (country) => country.languages.includes("Spanish"),
    faq: [
      {
        question: "Which country in Africa has Spanish as an official language?",
        answer:
          "Equatorial Guinea is the only sovereign country in Africa where Spanish is an official language.",
      },
      {
        question: "Which Spanish-speaking countries are landlocked?",
        answer:
          "Bolivia and Paraguay are the only two landlocked Spanish-speaking countries in the world.",
      },
    ],
  },
  {
    slug: "arabic-speaking-countries",
    title: "Arabic-Speaking Countries (25) — Official Language Quiz",
    shortTitle: "Arabic-speaking",
    h1: "Arabic-speaking countries",
    description:
      "All 25 countries with Arabic as an official language across North Africa, East Africa, and Western Asia — with borders and a timed quiz.",
    category: "language",
    intro:
      "Arabic is an official language in 25 countries stretching from Mauritania and Morocco on the Atlantic to Oman and Iraq on the Persian Gulf, plus Sahel and Horn of Africa states like Chad, Djibouti, Eritrea, Somalia, and Comoros.",
    sort: "name",
    match: (country) => country.languages.includes("Arabic"),
    faq: [
      {
        question: "How many countries list Arabic as an official language?",
        answer:
          "Twenty-five countries in our 197-country catalog list Arabic as an official language across Africa and Western Asia.",
      },
      {
        question: "Which Arabic-speaking country is landlocked?",
        answer:
          "Chad is the only landlocked country with Arabic as an official language.",
      },
      {
        question: "Which Arabic-speaking countries are island nations?",
        answer:
          "Bahrain (in Asia) and Comoros (in Africa) are the two zero-border island nations where Arabic is an official language.",
      },
    ],
  },
  {
    slug: "portuguese-speaking-countries",
    title: "Portuguese-Speaking Countries (8) — Lusophone List & Quiz",
    shortTitle: "Portuguese-speaking",
    h1: "Portuguese-speaking countries",
    description:
      "All 8 countries with Portuguese as an official language — Brazil, Portugal, Angola, Mozambique, Cape Verde, Guinea-Bissau, São Tomé & Príncipe, and Timor-Leste.",
    category: "language",
    intro:
      "Eight sovereign countries across four continents list Portuguese as an official language: Portugal in Europe, Brazil in South America, Timor-Leste in Southeast Asia, and five nations in Africa (Angola, Cape Verde, Guinea-Bissau, Mozambique, and São Tomé & Príncipe).",
    sort: "name",
    match: (country) => country.languages.includes("Portuguese"),
    faq: [
      {
        question: "Which Asian country has Portuguese as an official language?",
        answer:
          "Timor-Leste (East Timor) in Southeast Asia is the only sovereign Asian country with Portuguese as an official language.",
      },
      {
        question: "Are any Portuguese-speaking countries landlocked?",
        answer:
          "No. All eight Portuguese-speaking countries have ocean coastlines, and two (Cape Verde and São Tomé & Príncipe) are island nations.",
      },
    ],
  },
  {
    slug: "german-speaking-countries",
    title: "German-Speaking Countries (6) — Official Language Quiz",
    shortTitle: "German-speaking",
    h1: "German-speaking countries",
    description:
      "All 6 countries where German is an official language — Austria, Belgium, Germany, Liechtenstein, Luxembourg, and Switzerland.",
    category: "language",
    intro:
      "Six European countries recognize German as an official language: Germany, Austria, Switzerland, Liechtenstein, Luxembourg, and Belgium. Four of the six are landlocked, making this compact set easy to master for GeoGrid.",
    sort: "name",
    match: (country) => country.languages.includes("German"),
    faq: [
      {
        question: "What are the 6 German-speaking countries?",
        answer:
          "Austria, Belgium, Germany, Liechtenstein, Luxembourg, and Switzerland all list German as an official language.",
      },
      {
        question: "Which German-speaking countries have a coastline?",
        answer:
          "Only Germany and Belgium have coastlines; Austria, Liechtenstein, Luxembourg, and Switzerland are landlocked.",
      },
    ],
  },
  {
    slug: "russian-speaking-countries",
    title: "Russian-Speaking Countries (8) — Official Language Quiz",
    shortTitle: "Russian-speaking",
    h1: "Russian-speaking countries",
    description:
      "All 8 countries listing Russian as an official language — Russia, Belarus, Kazakhstan, Kyrgyzstan, Armenia, Tajikistan, Turkmenistan, and Uzbekistan.",
    category: "language",
    intro:
      "Eight countries in our catalog list Russian among their official or statutory languages, spanning Eastern Europe, the Caucasus, and Central Asia. Seven of the eight are landlocked, with Russia the sole coastal member.",
    sort: "name",
    match: (country) => country.languages.includes("Russian"),
    faq: [
      {
        question: "Which countries list Russian in the language dataset?",
        answer:
          "Armenia, Belarus, Kazakhstan, Kyrgyzstan, Russia, Tajikistan, Turkmenistan, and Uzbekistan list Russian in our countries dataset.",
      },
      {
        question: "How many of these Russian-speaking countries are landlocked?",
        answer:
          "Seven of the eight are landlocked — every one except Russia.",
      },
    ],
  },
  {
    slug: "italian-speaking-countries",
    title: "Italian-Speaking Countries (4) — Italy, Switzerland & Microstates",
    shortTitle: "Italian-speaking",
    h1: "Italian-speaking countries",
    description:
      "All 4 countries where Italian is an official language: Italy, San Marino, Switzerland, and Vatican City.",
    category: "language",
    intro:
      "Italian is an official language in four European countries: Italy, Switzerland, and the two enclaves surrounded by Italy — San Marino and Vatican City. Three of the four are landlocked.",
    sort: "name",
    match: (country) => country.languages.includes("Italian"),
    faq: [
      {
        question: "Which 4 countries have Italian as an official language?",
        answer:
          "Italy, San Marino, Switzerland, and Vatican City all have Italian as an official language.",
      },
    ],
  },
  {
    slug: "dutch-speaking-countries",
    title: "Dutch-Speaking Countries (3) — Netherlands, Belgium & Suriname",
    shortTitle: "Dutch-speaking",
    h1: "Dutch-speaking countries",
    description:
      "All 3 sovereign countries with Dutch as an official language — Belgium, Netherlands, and Suriname in South America.",
    category: "language",
    intro:
      "Only three sovereign countries list Dutch as an official language: the Netherlands and Belgium in Western Europe, plus Suriname on the northern coast of South America (a great GeoGrid rarity answer!).",
    sort: "name",
    match: (country) => country.languages.includes("Dutch"),
    faq: [
      {
        question: "Which South American country speaks Dutch?",
        answer:
          "Suriname is the only sovereign country outside Europe with Dutch as an official language.",
      },
    ],
  },
  {
    slug: "chinese-speaking-countries",
    title: "Chinese-Speaking Countries (3) — China, Singapore & Taiwan",
    shortTitle: "Chinese-speaking",
    h1: "Chinese-speaking countries",
    description:
      "All 3 countries listing Chinese as an official language — China, Singapore, and Taiwan — with borders and GeoGrid traits.",
    category: "language",
    intro:
      "Three entries in our 197-country catalog list Chinese as an official language: China (with 14 land borders) plus two zero-border Asian island nations, Singapore and Taiwan.",
    sort: "name",
    match: (country) => country.languages.includes("Chinese"),
    faq: [
      {
        question: "Which countries have Chinese as an official language?",
        answer:
          "China, Singapore, and Taiwan list Chinese as an official language in our 197-country catalog.",
      },
    ],
  },

  // ── 4. Size & Area (5 lists) ──
  {
    slug: "largest-countries-by-area",
    title: "Top 25 Largest Countries by Area — Ranked List & Quiz",
    shortTitle: "Largest 25 countries",
    h1: "25 largest countries by area",
    description:
      "The 25 largest sovereign countries on Earth ranked by spherical land area from Natural Earth — from Russia, Canada, and the US to Peru and Chad.",
    category: "size",
    intro:
      "These 25 giant nations cover the majority of Earth's land surface, ranked using spherical polygon area from Natural Earth 1:10m boundaries. Knowing the cutoff around 1.14 million km² (Colombia, Niger, South Africa, Angola, Mali, Chad) is super useful for Countryle and GeoGrid area checks.",
    sort: "area-desc",
    match: (country) => TOP_25_LARGEST_CODES.has(country.code),
    faq: [
      {
        question: "What are the 5 largest countries in the world by area?",
        answer:
          "In Natural Earth's primary landmass area measurements, the top 5 largest countries are Russia, Canada, the United States, China, and Brazil, followed closely by Australia and India.",
      },
      {
        question: "Which landlocked countries make the Top 25 largest?",
        answer:
          "Five landlocked nations rank among the 25 biggest countries on Earth: Kazakhstan, Mongolia, Chad, Mali, and Niger.",
      },
    ],
  },
  {
    slug: "smallest-countries-by-area",
    title: "25 Smallest Countries by Area — Microstates & Islands Quiz",
    shortTitle: "Smallest 25 countries",
    h1: "25 smallest countries by area",
    description:
      "The 25 smallest countries on Earth ranked by area — from Vatican City, Monaco, and Tuvalu to Singapore, Bahrain, and Seychelles.",
    category: "size",
    intro:
      "Earth's 25 smallest sovereign nations are dominated by European microstates, Pacific atoll nations, and Caribbean islands. Every single one is under 1,050 km², making them notorious silhouette and zoom-level challenges in Worldle and Originle.",
    sort: "area-asc",
    match: (country) => SMALLEST_25_CODES.has(country.code),
    faq: [
      {
        question: "What are the 5 smallest countries in the world?",
        answer:
          "By Natural Earth primary polygon area, the 5 smallest countries are Vatican City (1 km²), Monaco (19 km²), Tuvalu (23 km²), Nauru (29 km²), and San Marino (60 km²).",
      },
      {
        question: "Are most of the smallest countries islands?",
        answer:
          "Yes. Twenty of the 25 smallest countries are zero-border island nations, mostly in the Caribbean and Oceania, while the other five are European microstates.",
      },
    ],
  },
  {
    slug: "largest-countries-in-europe",
    title: "15 Largest Countries in Europe by Area — Ranked Quiz",
    shortTitle: "Largest in Europe",
    h1: "15 largest countries in Europe",
    description:
      "The 15 largest countries in Europe ranked by land area — from Russia, France, and Ukraine to Spain, Sweden, Norway, and Germany.",
    category: "size",
    intro:
      "Europe's 15 largest countries span from transcontinental Russia and France (including overseas departments in Natural Earth's primary feature) to Ukraine, Spain, the Nordic giants, and Central Europe's largest states.",
    sort: "area-desc",
    match: (country) => TOP_15_EUROPE_CODES.has(country.code),
    faq: [
      {
        question: "Why does France rank above Ukraine in Natural Earth area?",
        answer:
          "Natural Earth's primary country polygon for France includes its overseas departments (such as French Guiana), bringing its total spherical area to roughly 635,737 km², compared to 570,180 km² for Ukraine.",
      },
      {
        question: "Which Nordic countries rank in Europe's top 15 by area?",
        answer:
          "Sweden, Norway, and Finland all rank inside Europe's top 10 largest countries by area.",
      },
    ],
  },
  {
    slug: "largest-countries-in-africa",
    title: "15 Largest Countries in Africa by Area — Ranked Quiz",
    shortTitle: "Largest in Africa",
    h1: "15 largest countries in Africa",
    description:
      "The 15 largest countries in Africa ranked by land area — from DR Congo and Algeria to Sudan, Libya, Chad, and South Africa.",
    category: "size",
    intro:
      "Africa's 15 biggest countries each exceed 820,000 km², led by DR Congo and Algeria at over 2.3 million km² apiece. Four — Chad, Mali, Niger, and Ethiopia — are massive landlocked nations.",
    sort: "area-desc",
    match: (country) => TOP_15_AFRICA_CODES.has(country.code),
    faq: [
      {
        question: "What are the largest countries in Africa?",
        answer:
          "DR Congo and Algeria top the Natural Earth area table in Africa at over 2.3 million km² each, followed by Sudan, Libya, Chad, Mali, Angola, South Africa, and Niger.",
      },
      {
        question: "How many of Africa's 15 largest countries are landlocked?",
        answer:
          "Four of Africa's 15 largest countries are landlocked: Chad, Mali, Niger, and Ethiopia.",
      },
    ],
  },
  {
    slug: "largest-countries-in-asia",
    title: "15 Largest Countries in Asia by Area — Ranked Quiz",
    shortTitle: "Largest in Asia",
    h1: "15 largest countries in Asia",
    description:
      "The 15 largest countries in Asia ranked by land area — from China, India, and Kazakhstan to Saudi Arabia, Indonesia, Iran, and Mongolia.",
    category: "size",
    intro:
      "Asia's 15 largest countries (excluding Russia, grouped under Europe in UN M49) range from China and India down to Thailand and Turkmenistan, covering giant steppes, deserts, peninsulas, and archipelagos.",
    sort: "area-desc",
    match: (country) => TOP_15_ASIA_CODES.has(country.code),
    faq: [
      {
        question: "What are the top 5 largest countries in Asia?",
        answer:
          "In UN M49 continent grouping (where Russia is listed under Europe), Asia's 5 largest countries are China, India, Kazakhstan, Saudi Arabia, and Indonesia.",
      },
    ],
  },

  // ── 5. Alphabet A–Z (21 multi-country letters + 1 O/Q/Y exclusives list = 22 lists) ──
  ...MULTI_COUNTRY_LETTERS.map((letter) => buildAlphabetList(letter)),
  {
    slug: "countries-starting-with-o-q-y",
    title: "Countries Starting with O, Q, or Y — Oman, Qatar & Yemen",
    shortTitle: "Starts with O, Q, or Y",
    h1: "Countries starting with O, Q, or Y",
    description:
      "The only three single-country starting letters in the alphabet: Oman (O), Qatar (Q), and Yemen (Y) — plus why W and X have zero sovereign countries.",
    category: "alphabet",
    intro:
      "In the entire 197-country world alphabet, only three letters have a single sovereign country: O (Oman), Q (Qatar), and Y (Yemen) — and remarkably, all three sit on the Arabian Peninsula in Western Asia! Two letters — W and X — have zero sovereign countries.",
    sort: "name",
    match: (country) => {
      const first = firstAsciiLetter(country.name);
      return first === "O" || first === "Q" || first === "Y";
    },
    faq: [
      {
        question: "What are the only countries starting with O, Q, and Y?",
        answer:
          "Oman is the only country starting with O, Qatar is the only country starting with Q, and Yemen is the only country starting with Y. All three are Arabic-speaking countries on the Arabian Peninsula.",
      },
      {
        question: "Which letters of the alphabet have no countries?",
        answer:
          "W and X are the only two letters of the English alphabet with zero sovereign countries in the 197-country catalog.",
      },
    ],
  },
];

export const COUNTRY_LISTS: readonly CountryListDefinition[] = CORE_LISTS;

export const ALL_LIST_SLUGS: readonly string[] = COUNTRY_LISTS.map((list) => list.slug);

const LIST_BY_SLUG = new Map(COUNTRY_LISTS.map((list) => [list.slug, list]));

function sortListCountries(countries: Country[], sort: CountryListSort): Country[] {
  const copy = [...countries];
  if (sort === "area-desc") {
    return copy.sort((a, b) => geoOf(b.code).areaKm2 - geoOf(a.code).areaKm2 || a.name.localeCompare(b.name, "en"));
  }
  if (sort === "area-asc") {
    return copy.sort((a, b) => geoOf(a.code).areaKm2 - geoOf(b.code).areaKm2 || a.name.localeCompare(b.name, "en"));
  }
  if (sort === "borders-desc") {
    return copy.sort(
      (a, b) => geoOf(b.code).neighbors.length - geoOf(a.code).neighbors.length || a.name.localeCompare(b.name, "en"),
    );
  }
  return copy.sort((a, b) => a.name.localeCompare(b.name, "en"));
}

const MATCHED_BY_SLUG = new Map<string, Country[]>(
  COUNTRY_LISTS.map((list) => [
    list.slug,
    sortListCountries(
      COUNTRY_ROWS.filter((country) => list.match(country, geoOf(country.code))),
      list.sort,
    ),
  ]),
);

export function getListCount(slug: string): number {
  return MATCHED_BY_SLUG.get(slug)?.length ?? 0;
}

export function getCountryList(slug: string): ResolvedCountryList | null {
  const list = LIST_BY_SLUG.get(slug.trim().toLowerCase());
  if (!list) return null;
  const countries = MATCHED_BY_SLUG.get(list.slug) ?? [];

  const landlockedCount = countries.filter((country) => country.landlocked).length;
  const islandCount = countries.filter((country) => country.island).length;
  const continents = [...new Set(countries.map((country) => country.continent))].sort();
  const totalNeighbors = countries.reduce((sum, country) => sum + geoOf(country.code).neighbors.length, 0);
  const avgNeighbors = countries.length > 0 ? Math.round((totalNeighbors / countries.length) * 10) / 10 : 0;

  // Deterministic related lists: same category first (up to 4), then complementary categories (up to 6 total).
  const sameCategory = COUNTRY_LISTS.filter((other) => other.slug !== list.slug && other.category === list.category);
  const otherCategories = COUNTRY_LISTS.filter(
    (other) => other.slug !== list.slug && other.category !== list.category && other.category !== "alphabet",
  );
  const relatedLists = [...sameCategory.slice(0, 4), ...otherCategories.slice(0, 6 - Math.min(4, sameCategory.length))];

  return {
    list,
    countries,
    stats: {
      count: countries.length,
      landlockedCount,
      islandCount,
      continents,
      avgNeighbors,
    },
    relatedLists,
  };
}

const CATEGORY_PRIORITY: Record<CountryListCategory, number> = {
  borders: 0,
  geography: 1,
  language: 2,
  size: 3,
  alphabet: 4,
};

/** Returns all curated lists that contain this country, ordered with the most distinctive lists first. */
export function getListsForCountry(country: Country, geo: CountryGeo): CountryListDefinition[] {
  return COUNTRY_LISTS.filter((list) => list.match(country, geo)).sort((a, b) => {
    const aCount = getListCount(a.slug);
    const bCount = getListCount(b.slug);
    const catDiff = CATEGORY_PRIORITY[a.category] - CATEGORY_PRIORITY[b.category];
    if (catDiff !== 0) return catDiff;
    return aCount - bCount || a.slug.localeCompare(b.slug);
  });
}
