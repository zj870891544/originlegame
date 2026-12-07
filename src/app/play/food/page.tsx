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
  title: "Guess the Country by Food — Daily & Unlimited Culinary Game",
  description:
    "Can you name the country from its national dishes and street food alone? Play today's daily Food Dossier or unlimited culinary rounds across 197 countries.",
  path: "/play/food",
});

const FAQ = [
  {
    question: "How does Guess the Country by Food work?",
    answer:
      "Every round opens with two dedicated culinary clues — first a standalone Signature Plate clue, followed by On the Table kitchen traditions — before revealing broader cultural, festival, and map clues if you need extra help.",
  },
  {
    question: "Does Food mode have a separate daily country from the main game?",
    answer:
      "Yes! Food Dossier runs its own independent 197-country daily cycle resetting at midnight New York time, plus an Unlimited toggle so you can play endless culinary rounds anytime.",
  },
  {
    question: "What happens if my first guess is wrong?",
    answer:
      "You get three guesses total. Every miss shows border-to-border distance in km and a compass arrow pointing toward the answer, helping you narrow down neighboring culinary traditions.",
  },
];

export default function PlayFoodPage() {
  const today = gameDateAt(new Date());

  return (
    <PageShell
      path="/play/food"
      crumbName="Guess by food"
      parents={[{ name: "Play", path: "/play" }]}
      title="Guess the Country by Food"
      lead="Identify the country from signature street food, slow-simmered comfort dishes, and traditional table rituals. Play today's daily dish or switch to Unlimited."
    >
      <div className="min-w-0 space-y-12">
        <DossierGame
          mode="food"
          initialGameDate={today}
          allowDailyUnlimitedToggle
          showPlaylistBar
        />

        <section aria-labelledby="food-guide" className="sheet prose-block p-5 sm:p-7">
          <h2 id="food-guide" className="heading">
            Tasting clues from 197 world kitchens
          </h2>
          <p className="muted">
            Food is one of the fastest ways to place a culture on the map. Clues highlight iconic ingredients, cooking techniques, spice blends, and festive dishes — from steamed cornmeal cou-cou in the Caribbean to saffron plov in the Caucasus — without ever spoiling the country or capital name.
          </p>
          <p className="muted">
            Love cultural clues? Try{" "}
            <Link href="/play/language" className="inline-link">
              Guess by Language &amp; Greeting
            </Link>{" "}
            or test your map instincts in{" "}
            <Link href="/play/silhouette" className="inline-link">
              Guess by Silhouette
            </Link>
            .
          </p>
        </section>

        <PlaySuiteLinks currentPath="/play/food" />

        <section aria-labelledby="food-faq" className="narrow">
          <h2 id="food-faq" className="heading mb-4">
            Food Dossier FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Guess the Country by Food — Daily Culinary Geography Game",
          path: "/play/food",
          description:
            "Free daily and unlimited food geography game: identify any of 197 countries from signature dishes, street food, and progressive cultural clues.",
          genre: ["Food trivia", "Geography", "Daily puzzle"],
        })}
      />
    </PageShell>
  );
}
