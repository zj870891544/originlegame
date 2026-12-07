import type { Metadata } from "next";
import { RarityGridGame } from "@/components/game/RarityGridGame";
import { PlaySuiteLinks } from "@/components/game/PlaySuiteLinks";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { playGameJsonLd } from "@/lib/game/seo";
import { pageMetadata } from "@/lib/seo/metadata";
import { gameDateAt } from "@/lib/time/game-day";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Geo Rarity Grid: Daily & Unlimited 3×3 Country Trivia Matrix",
  description:
    "Fill all 9 squares of today's 3×3 Geo Rarity Grid with unique countries matching each row and column trait. Pick rarer answers to earn Mythical & Epic stamps.",
  path: "/play/grid",
});

const FAQ = [
  {
    question: "How do you play Geo Rarity Grid?",
    answer:
      "Click any empty square in the 3×3 matrix and pick a country that satisfies BOTH its row criterion and its column criterion (for example, Europe × Landlocked). You have 12 tries to fill all 9 squares, and each country may only be used once.",
  },
  {
    question: "How do Rarity Tiers (Mythical, Epic, Rare) work?",
    answer:
      "On the Daily Grid, your picks are compared against real anonymized picks from today's players: Mythical (<2%), Epic (<8%), Rare (<20%), Uncommon (<40%), and Common (40%+). Rarer valid answers earn a higher score out of 10,000!",
  },
  {
    question: "Is every generated 3×3 Geo Rarity Grid guaranteed solvable?",
    answer:
      "Yes! Every Daily and Unlimited grid is verified before rendering so that ALL 9 squares have at least 3 valid countries AND a complete 9-distinct-country solution exists.",
  },
  {
    question: "What if I want to study tricky combinations like landlocked or 1-border countries?",
    answer:
      "Check our Geography Lists or use the GeoGrid Trait Solver to explore all 197 countries by continent, coastline, language, border count, and area.",
  },
];

export default function PlayGridPage() {
  const today = gameDateAt(new Date());

  return (
    <PageShell
      path="/play/grid"
      crumbName="Geo Rarity Grid"
      parents={[{ name: "Play", path: "/play" }]}
      title="Geo Rarity Grid — 3×3 Country Rarity Puzzle"
      lead="Match nine unique countries to intersecting geography traits — continents, languages, border counts, area, and coastline. Think off the beaten path to score Mythical rarity stamps."
    >
      <div className="min-w-0 space-y-12">
        <RarityGridGame initialGameDate={today} />

        <section aria-labelledby="grid-guide" className="sheet prose-block p-5 sm:p-7">
          <h2 id="grid-guide" className="heading">
            Step 3 of the 3-Minute Daily Playlist
          </h2>
          <p className="muted">
            Anyone can drop France or Brazil into an easy square — the real art of Geo Rarity Grid is spotting a lesser-guessed valid nation like Andorra, Suriname, or Eswatini that drops your rarity percentage under 2% for a Mythical stamp.
          </p>
          <p className="muted">
            Sharpen your GeoGrid vocabulary with our{" "}
            <Link href="/lists" className="inline-link">
              50+ geography quiz lists
            </Link>{" "}
            or filter all 197 countries in the{" "}
            <Link href="/geogrid-solver" className="inline-link">
              GeoGrid &amp; Countryle Trait Solver
            </Link>
            .
          </p>
        </section>

        <PlaySuiteLinks currentPath="/play/grid" />

        <section aria-labelledby="grid-faq" className="narrow">
          <h2 id="grid-faq" className="heading mb-4">
            Geo Rarity Grid FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Geo Rarity Grid — Daily 3×3 Country Rarity Puzzle",
          path: "/play/grid",
          description:
            "Free daily and unlimited 3x3 GeoGrid-style country trivia puzzle with live global rarity percentages, Mythical/Epic/Rare tiers, and guaranteed solvable boards.",
        })}
      />
    </PageShell>
  );
}
