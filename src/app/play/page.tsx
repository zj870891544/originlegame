import type { Metadata } from "next";
import { DossierGame } from "@/components/game/DossierGame";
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
  title: "Passport Dossier: Free Daily Guess the Country Game",
  description:
    "Play Passport Dossier free right in your browser: guess today's mystery country from 8 progressive cultural clues in 3 tries, unlock 3 passport bonus stamps, and compare your global rank.",
  path: "/play",
});

const FAQ = [
  {
    question: "How do you play Passport Dossier?",
    answer:
      "Every day at midnight New York time, Passport Dossier reveals a fresh mystery traveler from one of 197 countries. Clue 1 (First hello) is free. You can guess immediately for 10,000 points or open up to 8 progressive cultural and map clues. You have 3 guesses, and each wrong guess shows border-to-border distance in km plus an 8-point compass direction.",
  },
  {
    question: "How is Passport Dossier scored?",
    answer:
      "Scores run up to 10,000 points. Solving on Clue 1 with zero misses earns 10,000. Each additional clue lowers the available points down to 3,000 on Clue 8 (Shape on the map), and each wrong guess keeps 70% of the remaining value. If all 3 guesses miss, your closest country still earns up to 1,000 close-miss points.",
  },
  {
    question: "What are the 3 Passport Bonus Stamps?",
    answer:
      "After finishing any Passport Dossier round, you unlock three rapid-fire bonus micro-rounds: Capital (or UN Sub-Region for countries without a single universal capital), Flag Match, and Land Neighbor Check. Each right answer earns a bonus stamp on your share card.",
  },
  {
    question: "Is Passport Dossier affiliated with originle.io?",
    answer:
      "No. Passport Dossier is an original, free cultural country guessing game created on originlegame.app, an independent companion site. It runs 100% in your browser with zero sign-up required.",
  },
  {
    question: "Can I play unlimited rounds or challenge friends?",
    answer:
      "Yes! Jump into Unlimited Mode to practice endlessly across all 197 countries with continent filters, or create your own custom 'Guess Where I'm From' challenge link to send to friends.",
  },
];

export default function PlayDailyPage() {
  const today = gameDateAt(new Date());

  return (
    <PageShell
      path="/play"
      crumbName="Play Passport Dossier"
      title="Passport Dossier — Daily Country Guessing Game"
      lead="Meet one mystery traveler each day through eight progressive cultural clues — greetings, dishes, festivals, landscapes, and map silhouette — and guess their country in three tries."
    >
      <div className="min-w-0 space-y-12">
        <DossierGame mode="daily" initialGameDate={today} showPlaylistBar />

        <section aria-labelledby="rules-heading" className="grid gap-8 lg:grid-cols-2">
          <div className="sheet prose-block p-5 sm:p-7">
            <h2 id="rules-heading" className="heading">
              How Passport Dossier works
            </h2>
            <ol>
              <li>
                <strong>Read Clue 1 for free:</strong> Every daily dossier opens with a greeting and cultural hint worth the full 10,000 points.
              </li>
              <li>
                <strong>Open more clues when needed:</strong> Unlock kitchen dishes, daily rhythms, landscapes, economy, festivals, compass hints, and finally the country&apos;s map silhouette.
              </li>
              <li>
                <strong>Use distance + compass arrows:</strong> Every wrong guess reveals border-to-border km and an 8-point compass direction so you can triangulate on your next try.
              </li>
              <li>
                <strong>Complete the 3-Minute Daily Playlist:</strong> Follow up with{" "}
                <Link href="/play/border-hop" className="inline-link">
                  Border Hop
                </Link>{" "}
                and{" "}
                <Link href="/play/grid" className="inline-link">
                  Geo Rarity Grid
                </Link>{" "}
                to stamp all three daily games.
              </li>
            </ol>
          </div>

          <div className="sheet prose-block p-5 sm:p-7">
            <h2 className="heading">Built for daily geography fans</h2>
            <p className="muted">
              Whether you are looking for an always-on daily geography game, an{" "}
              <Link href="/play/unlimited" className="inline-link">
                unlimited country guessing mode
              </Link>{" "}
              while Originle is on hiatus, or a quick brain-teaser with friends, every single one of our 197 country dossiers is handcrafted with original cultural clues and zero spoilers.
            </p>
            <p className="muted">
              Want to stump your group chat? Build a custom{" "}
              <Link href="/play/create" className="inline-link">
                &ldquo;Guess Where I&apos;m From&rdquo; challenge
              </Link>{" "}
              in 30 seconds — no account needed.
            </p>
          </div>
        </section>

        <PlaySuiteLinks currentPath="/play" />

        <section aria-labelledby="faq-heading" className="narrow">
          <h2 id="faq-heading" className="heading mb-4">
            Passport Dossier FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Passport Dossier — Daily Country Guessing Game",
          path: "/play",
          description:
            "Free daily browser geography game: guess the mystery country from 8 progressive cultural clues in 3 tries with border distance, compass direction, and 3 passport bonus rounds.",
        })}
      />
    </PageShell>
  );
}
