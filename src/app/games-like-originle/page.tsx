import type { Metadata } from "next";
import { PatternHackerLink } from "@/components/puzzle/PatternHackerLink";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { itemListJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Games Like Originle: Best Daily Geography Puzzles (2026–2027)",
  description:
    "Play our free Passport Dossier, Border Hop, and Geo Rarity Grid right here, plus 10 classics (Worldle, Globle, Travle, GeoGuessr) and rising 2026–2027 geography games like Stampdle, Wherio, and WhereTaken.",
  path: "/games-like-originle",
});

interface Game {
  name: string;
  url: string;
  guess: string;
  why: string;
  group: "country" | "map" | "more";
}

interface RisingGame {
  name: string;
  url: string;
  hook: string;
  compare: string;
}

const ON_SITE_MODES = [
  {
    name: "Passport Dossier (Daily)",
    href: "/play",
    badge: "Daily mystery",
    text: "Eight progressive cultural, food, language, and silhouette clues — 3 guesses, exact Natural Earth km + compass arrows, and 3 bonus micro-rounds.",
  },
  {
    name: "Unlimited Country Guessing",
    href: "/play/unlimited",
    badge: "Unlimited rounds",
    text: "Keep playing back-to-back cultural dossiers with optional continent filters and streak tracking — built for fans searching for an Originle unlimited fix.",
  },
  {
    name: "Border Hop",
    href: "/play/border-hop",
    badge: "Daily & unlimited",
    text: "Connect two countries across the shortest land-border chain — fast Travle-style routing powered by our 197-country border graph.",
  },
  {
    name: "Geo Rarity Grid",
    href: "/play/grid",
    badge: "3×3 grid",
    text: "Fill a 3×3 geography grid intersecting continents, borders, languages, and letters — scored by how rare each pick is.",
  },
  {
    name: "Make a Friend Challenge",
    href: "/play/create",
    badge: "No sign-up",
    text: "Pick any of 197 countries, customize 5–8 clues, and share a link challenging friends to guess where you're from.",
  },
];

const GAMES: Game[] = [
  { name: "Worldle", url: "https://worldle.teuteuf.fr/", group: "country", guess: "A country from its silhouette, with distance and direction after each try.", why: "The closest cousin: the same distance feedback Originle gives after a miss." },
  { name: "Globle", url: "https://globle-game.com/", group: "country", guess: "A mystery country on a 3D globe; each guess is coloured by how close it is.", why: "Trains the instinct for which countries are neighbours, which pays off when an Originle miss says 0 km." },
  { name: "Countryle", url: "https://countryle.com/", group: "country", guess: "A country, with feedback on its continent, hemisphere, population and climate.", why: "Rewards the same habit as Originle's scale and weather clues: reasoning from facts about a place." },
  { name: "Tradle", url: "https://games.oec.world/en/tradle/", group: "country", guess: "A country from a chart of what it exports.", why: "Like Originle's 'something from home' clue: an economy in place of a dish." },
  { name: "Flagle", url: "https://www.flagle.io/", group: "country", guess: "A flag, revealed tile by tile as you guess.", why: "A quick follow-up, and the flag is often the first thing you check after an Originle reveal." },
  { name: "Travle", url: "https://travle.earth/", group: "map", guess: "The shortest route between two countries, one neighbour at a time.", why: "Practise land-border routes here; use Originle's own distance table when interpreting a close miss there." },
  { name: "Capitalle", url: "https://capitalle.app/", group: "map", guess: "A world capital, with distance and direction feedback.", why: "Same reasoning as an Originle miss, one level down from countries to cities." },
  { name: "Satle", url: "https://satle.ca/", group: "map", guess: "A city from satellite images that zoom out with each wrong answer.", why: "Landscape reading, like Originle's land and weather clues, from above." },
  { name: "GeoGuessr", url: "https://www.geoguessr.com/", group: "map", guess: "Your location from Street View, by dropping a pin.", why: "The classic for reading signs, roads and languages. The free tier is limited." },
  { name: "Krillion", url: "https://krillion.io/", group: "more", guess: "Seven trivia prompts a day, scored by how rare your answer is.", why: "Another daily game from the same creator. Answers and hints are on our sister site, Krillion Today." },
];

const RISING_GAMES: RisingGame[] = [
  {
    name: "Stampdle",
    url: "https://stampdle.com/",
    hook: "A daily text-based traveler guessing game inspired by Originle, awarding passport stamps as you deduce each country from short first-person notes.",
    compare: "Great if you enjoy written traveler stories; compared to Stampdle, our free Passport Dossier here adds unlimited play, border-to-border km + compass bearings, food/language/silhouette sub-modes, and shareable friend challenges.",
  },
  {
    name: "Wherio",
    url: "https://wherio.app/",
    hook: "Pins major world historical events onto a map, testing whether you can place both the culture and geography behind a moment in time.",
    compare: "Bridges history trivia and map intuition — a strong companion if you love Originle's cultural and historical references.",
  },
  {
    name: "EraGuessr",
    url: "https://eraguessr.ai/",
    hook: "Drops you into 360-degree AI-reconstructed historical street scenes and asks you to pinpoint both the location and the era.",
    compare: "Feels like a time-traveling spin on GeoGuessr for players who read architecture, clothing, and signage cues.",
  },
  {
    name: "GeoRiddler",
    url: "https://georiddler.com/",
    hook: "Serves cryptic geography riddles and wordplay clues that narrow down to one country per puzzle.",
    compare: "Closest to Originle's deductive clue-reading style, trading spoken video hints for tight written riddles.",
  },
  {
    name: "Letsdle (Halve & Borderline)",
    url: "https://letsdle.com/",
    hook: "A daily puzzle suite featuring Halve (slice the globe in half to box in the target) and Borderline (deduce countries by shared borders).",
    compare: "Quick multi-mode daily map drills that pair nicely with our Border Hop and Geo Rarity Grid.",
  },
  {
    name: "WhereTaken",
    url: "https://wheretaken.com/",
    hook: "From the Worldle team (Teuteuf): identify a country or US state from a single photograph of a landmark or landscape, followed by bonus geography rounds.",
    compare: "Pairs directly with Originle's landscape clues and shares the same multi-round bonus rhythm as our Passport Dossier.",
  },
  {
    name: "WhereToday?",
    url: "https://www.reddit.com/r/WhereTodayGame/",
    hook: "A community-driven daily photo and clue location game with active discussion threads and streak sharing on Reddit.",
    compare: "Worth bookmarking if you enjoy comparing deduction paths with other daily geography players.",
  },
  {
    name: "DailyGeo",
    url: "https://dailygeo.live/",
    hook: "A clean daily geography hub rotating fast country, flag, and map identification rounds in the browser.",
    compare: "Good quick warm-up before tackling longer deduction puzzles like Originle, Travle, or GeoGrid.",
  },
];

const VERSUS = [
  {
    id: "vs-worldle",
    title: "Originle vs Worldle",
    points: [
      "Both end in one mystery country a day, and both tell you how far a wrong guess was.",
      "Worldle starts from the country's silhouette and gives six guesses with a direction arrow. Originle starts from a person and gives three, and only shows the outline as its last clue.",
      "Worldle is a map puzzle; Originle is a listening puzzle, where language, food and stories do the work.",
    ],
  },
  {
    id: "vs-geoguessr",
    title: "Originle vs GeoGuessr",
    points: [
      "Both reward reading small details: signs and roads in GeoGuessr, words and traditions in Originle.",
      "GeoGuessr drops you into Street View and scores how close your pin lands. Originle asks for a country, and only scores closeness when all three guesses miss.",
      "Originle is free with one guest a day; GeoGuessr's free tier is limited.",
    ],
  },
];

const GROUPS: { key: Game["group"]; title: string; text: string }[] = [
  { key: "country", title: "Guess the country", text: "The nearest thing to Originle: one mystery country a day." },
  { key: "map", title: "Read the map", text: "Distances, borders and landscapes, for the geography side of Originle." },
  { key: "more", title: "Something different", text: "A daily game that isn't about geography at all." },
];

export default function GamesLikeOriginlePage() {
  const jsonLdItems = [
    ...ON_SITE_MODES.map((mode) => ({ name: mode.name, path: mode.href })),
    ...GAMES.map((game) => ({ name: game.name, path: game.url })),
    ...RISING_GAMES.map((game) => ({ name: game.name, path: game.url })),
  ];

  return (
    <PageShell
      path="/games-like-originle"
      crumbName="Games like Originle"
      title="Games like Originle"
      lead="Play our free daily and unlimited country games right here, then explore 10 classic geography puzzles and the rising 2026–2027 daily map games."
    >
      <div className="space-y-14">
        {/* ── #1 Play Right Here Showcase ── */}
        <section aria-labelledby="play-right-here" className="sheet border-teal/40 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-[58ch]">
              <p className="text-xs font-bold uppercase tracking-wider text-teal">
                #1 Play right here · Free · No sign-up
              </p>
              <h2 id="play-right-here" className="heading mt-1">
                Passport Dossier, Border Hop &amp; Geo Rarity Grid
              </h2>
              <p className="mt-2 muted">
                Missing daily Originle rounds or looking for an unlimited cultural country game? Play our original 197-country puzzle suite directly in this browser — with border-to-border km distances, compass arrows, bonus micro-rounds, and friend challenges.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/play" className="btn btn-primary">
                Play Today&apos;s Dossier
              </Link>
              <Link href="/play/unlimited" className="btn btn-ghost">
                Unlimited Mode
              </Link>
            </div>
          </div>

          <ul className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {ON_SITE_MODES.map((mode) => (
              <li key={mode.href} className="flex flex-col rounded-md border border-rule bg-paper p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-ink">
                    <Link href={mode.href} className="inline-link">
                      {mode.name}
                    </Link>
                  </h3>
                  <span className="shrink-0 rounded-full bg-teal-wash px-2 py-0.5 text-xs font-semibold text-teal">
                    {mode.badge}
                  </span>
                </div>
                <p className="mt-2 text-sm muted">{mode.text}</p>
                <p className="mt-auto pt-3 text-sm font-semibold">
                  <Link href={mode.href} className="inline-link">
                    Launch {mode.name.split(" (")[0]} →
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="pattern-hacker" className="sheet flex flex-wrap items-center justify-between gap-5 p-5 sm:p-7">
          <div>
            <h2 id="pattern-hacker" className="subheading">Pattern Hacker</h2>
            <p className="mt-2 max-w-[54ch] muted">
              Draw a path through nine dots, then use the colour clues to work out the hidden pattern.
            </p>
          </div>
          <PatternHackerLink placement="similar_games" className="btn btn-primary" />
        </section>

        {GROUPS.map((group) => (
          <section key={group.key} aria-labelledby={`group-${group.key}`}>
            <h2 id={`group-${group.key}`} className="heading">
              {group.title}
            </h2>
            <p className="mt-2 muted">{group.text}</p>
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {GAMES.filter((game) => game.group === group.key).map((game) => (
                <li key={game.name} className="sheet flex flex-col p-5">
                  <h3 className="subheading">{game.name}</h3>
                  <p className="mt-2">{game.guess}</p>
                  <p className="mt-2 text-[0.97rem] muted">{game.why}</p>
                  <p className="mt-auto pt-4">
                    <a href={game.url} className="inline-link" target="_blank" rel="noopener">
                      Play {game.name}
                    </a>
                    {game.name === "Krillion" ? (
                      <>
                        {" "}
                        <span className="muted">or</span>{" "}
                        <a href="https://krilliontoday.com/" className="inline-link" target="_blank" rel="noopener">
                          today&apos;s Krillion answers
                        </a>
                      </>
                    ) : null}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}

        {/* ── New & Rising 2026–2027 Daily Geography Games ── */}
        <section aria-labelledby="rising-2026">
          <h2 id="rising-2026" className="heading">
            New &amp; rising daily geography games (2026–2027)
          </h2>
          <p className="mt-2 max-w-[66ch] muted">
            Beyond the classics, a new wave of independent daily geography and cultural deduction games gained traction in late 2026 across r/dles and daily puzzle playlists. Here are the standout geography-focused picks worth adding to your morning rotation.
          </p>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {RISING_GAMES.map((game) => (
              <li key={game.name} className="sheet flex flex-col p-5">
                <h3 className="subheading">{game.name}</h3>
                <p className="mt-2">{game.hook}</p>
                <p className="mt-2 text-[0.97rem] muted">{game.compare}</p>
                <p className="mt-auto pt-4">
                  <a href={game.url} className="inline-link" target="_blank" rel="noopener">
                    Visit {game.name}
                  </a>
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="versus">
          <h2 id="versus" className="heading">
            How Originle compares
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {VERSUS.map((match) => (
              <div key={match.id} className="sheet p-5">
                <h3 id={match.id} className="subheading">
                  {match.title}
                </h3>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 muted">
                  {match.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="pick" className="prose-block narrow">
          <h2 id="pick" className="heading">
            Which one to play next
          </h2>
          <p>
            If you like Originle for cultural clues and deduction, start right here with our free{" "}
            <Link href="/play" className="inline-link">
              Passport Dossier
            </Link>{" "}
            (or{" "}
            <Link href="/play/unlimited" className="inline-link">
              Unlimited Mode
            </Link>
            ), then check out Countryle, Tradle, and Stampdle. If you play mainly for maps and borders, combine{" "}
            <Link href="/play/border-hop" className="inline-link">
              Border Hop
            </Link>{" "}
            and{" "}
            <Link href="/play/grid" className="inline-link">
              Geo Rarity Grid
            </Link>{" "}
            with Worldle, Globle, and Travle — and keep our{" "}
            <Link href="/solver" className="inline-link">
              Geography Game Solvers
            </Link>{" "}
            and{" "}
            <Link href="/lists" className="inline-link">
              GeoGrid Quiz Lists
            </Link>{" "}
            handy when you get stuck.
          </p>
          <p>
            Saw a game where people guess someone&apos;s country from a video? That&apos;s{" "}
            <Link href="/guess-where-im-from-game" className="inline-link">
              Originle
            </Link>
            . New to it? Read{" "}
            <Link href="/how-to-play" className="inline-link">
              how to play
            </Link>{" "}
            or jump to{" "}
            <Link href="/hints" className="inline-link">
              today&apos;s hints
            </Link>
            .
          </p>
        </section>
      </div>
      <JsonLd data={itemListJsonLd("Games like Originle", jsonLdItems)} />
    </PageShell>
  );
}
