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
  title: "Unlimited Country Guessing Game — Originle-Style Practice",
  description:
    "Play unlimited rounds of our free cultural country guessing game across all 197 countries. Filter by continent, build a live win streak, and sharpen your geography skills.",
  path: "/play/unlimited",
});

const FAQ = [
  {
    question: "How many countries are in Unlimited Mode?",
    answer:
      "All 197 sovereign countries and territories supported by the site — each with its own original 8-clue cultural dossier, map silhouette, and 3 bonus rounds.",
  },
  {
    question: "Can I filter Unlimited rounds by continent?",
    answer:
      "Yes. Use the Region selector above the dossier card to practice Africa, Asia, Europe, North America, Oceania, South America, or all 197 countries at once.",
  },
  {
    question: "Is this an official Originle unlimited mode?",
    answer:
      "No. Originle at originle.io is a separate daily video game. This Unlimited Mode is an independent, original text-and-silhouette geography game built on originlegame.app so you can keep guessing anytime.",
  },
];

export default function PlayUnlimitedPage() {
  const today = gameDateAt(new Date());

  return (
    <PageShell
      path="/play/unlimited"
      crumbName="Unlimited mode"
      parents={[{ name: "Play", path: "/play" }]}
      title="Unlimited Country Guessing Game"
      lead="No waiting for midnight. Play endless cultural country dossiers across all 197 nations, filter by continent, and build your longest uninterrupted win streak."
    >
      <div className="min-w-0 space-y-12">
        <DossierGame mode="unlimited" initialGameDate={today} showPlaylistBar />

        <section aria-labelledby="unlimited-tips" className="sheet prose-block p-5 sm:p-7">
          <h2 id="unlimited-tips" className="heading">
            How to build a 20+ win streak in Unlimited Mode
          </h2>
          <ul>
            <li>
              <strong>Start regional, then go global:</strong> Filter to Europe or South America first to learn greetings, dishes, and border distances before unlocking all 197 nations.
            </li>
            <li>
              <strong>Triangulate with two guesses:</strong> When a first guess misses by 1,200 km northeast, open one extra clue before firing guess #2 — a wrong guess costs 30% of your points, whereas opening Clue 2 costs only 250 pts.
            </li>
            <li>
              <strong>Study after every reveal:</strong> Click the country cheat-sheet link on every passport stamp to review neighbors and closest non-border countries.
            </li>
          </ul>
          <p className="muted">
            Prefer one shared puzzle per day? Switch to today&apos;s{" "}
            <Link href="/play" className="inline-link">
              Daily Passport Dossier
            </Link>{" "}
            or try{" "}
            <Link href="/play/border-hop" className="inline-link">
              Border Hop
            </Link>
            .
          </p>
        </section>

        <PlaySuiteLinks currentPath="/play/unlimited" />

        <section aria-labelledby="unlimited-faq" className="narrow">
          <h2 id="unlimited-faq" className="heading mb-4">
            Unlimited Mode FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Unlimited Country Guessing Game — Passport Dossier",
          path: "/play/unlimited",
          description:
            "Endless browser country guessing game across 197 countries with continent filters, progressive cultural clues, distance feedback, and streak tracking.",
        })}
      />
    </PageShell>
  );
}
