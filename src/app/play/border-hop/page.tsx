import type { Metadata } from "next";
import { BorderHopGame } from "@/components/game/BorderHopGame";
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
  title: "Border Hop: Free Daily & Unlimited Shortest Border Path Game",
  description:
    "Connect two countries across the fewest land borders in Border Hop. Daily Travle-style border chain puzzle plus unlimited routes, optimal path reveal, and live global rank.",
  path: "/play/border-hop",
});

const FAQ = [
  {
    question: "How do you play Border Hop?",
    answer:
      "You are given a starting country and a destination country on the same landmass. Name intermediate countries that share land borders (0 km neighbors) to build an unbroken chain from Start to Finish in as few guesses as possible.",
  },
  {
    question: "Do I have to guess countries strictly in order from Start to Finish?",
    answer:
      "No! You can build your border chain from either end or drop a key bridge country in the middle. The game tracks live connected components from both Start and Finish and wins the instant they join.",
  },
  {
    question: "How is Border Hop scored?",
    answer:
      "Connecting the two countries in Par (the minimum possible number of intermediate borders) earns 10,000 points. Each extra guess beyond Par subtracts 1,500 points down to a minimum of 3,000 for any completed chain.",
  },
  {
    question: "Which border graph does Border Hop use?",
    answer:
      "Border Hop uses the Natural Earth 1:10m zero-distance land-border neighbor graph across all 197 countries. Islands with no land borders are excluded from route endpoints.",
  },
];

export default function PlayBorderHopPage() {
  const today = gameDateAt(new Date());

  return (
    <PageShell
      path="/play/border-hop"
      crumbName="Border Hop"
      parents={[{ name: "Play", path: "/play" }]}
      title="Border Hop — Shortest Land-Border Path Game"
      lead="Travel from one country to another using only land borders. Match par in the daily route to score 10,000 points — or play unlimited overland journeys."
    >
      <div className="min-w-0 space-y-12">
        <BorderHopGame initialGameDate={today} />

        <section aria-labelledby="bh-guide" className="sheet prose-block p-5 sm:p-7">
          <h2 id="bh-guide" className="heading">
            Step 2 of the 3-Minute Daily Playlist
          </h2>
          <p className="muted">
            Border Hop tests your mental atlas of shared borders — from European crossroads like Austria and Germany to West African corridors and Andean spines. Every daily pair is guaranteed solvable in 3 to 6 intermediate hops.
          </p>
          <p className="muted">
            Want to test routes between any two countries on Earth? Open our free{" "}
            <Link href="/travle-solver" className="inline-link">
              Shortest Border Route Finder
            </Link>{" "}
            or move on to Step 3 in{" "}
            <Link href="/play/grid" className="inline-link">
              Geo Rarity Grid
            </Link>
            .
          </p>
        </section>

        <PlaySuiteLinks currentPath="/play/border-hop" />

        <section aria-labelledby="bh-faq" className="narrow">
          <h2 id="bh-faq" className="heading mb-4">
            Border Hop FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Border Hop — Daily Shortest Land-Border Path Game",
          path: "/play/border-hop",
          description:
            "Free daily and unlimited Travle-style land-border chain geography game. Connect two countries across the fewest borders and compare your score globally.",
        })}
      />
    </PageShell>
  );
}
