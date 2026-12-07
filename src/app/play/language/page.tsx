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
  title: "Guess the Country by Language & Greeting — Daily Trivia",
  description:
    "Recognize a country from its writing script, language family, and everyday greeting. Play daily or unlimited rounds across all 197 countries with instant compass feedback.",
  path: "/play/language",
});

const FAQ = [
  {
    question: "How does Guess the Country by Language work?",
    answer:
      "Clue 1 describes the country's official tongue, writing script, or distinctive dialect traits, and Clue 2 gives you an authentic local greeting. If multiple nations share a language, opening Clue 3 through Clue 8 narrows down local customs, food, and geography.",
  },
  {
    question: "How do I tell apart countries that share Spanish, French, English, or Arabic?",
    answer:
      "Look for local slang, regional loanwords, indigenous co-official languages, and greeting cadences in Clues 1 and 2 — then use a smart first guess to get exact km distance and a compass arrow.",
  },
  {
    question: "Can I browse countries by official language to study?",
    answer:
      "Yes! Visit our curated Geography Lists to review English-, French-, Spanish-, Arabic-, and Portuguese-speaking countries anytime.",
  },
];

export default function PlayLanguagePage() {
  const today = gameDateAt(new Date());

  return (
    <PageShell
      path="/play/language"
      crumbName="Guess by language"
      parents={[{ name: "Play", path: "/play" }]}
      title="Guess the Country by Language & Greeting"
      lead="Spot the country from its alphabet, language family, and neighborhood hello. Play today's daily linguistics dossier or jump into unlimited rounds."
    >
      <div className="min-w-0 space-y-12">
        <DossierGame
          mode="language"
          initialGameDate={today}
          allowDailyUnlimitedToggle
          showPlaylistBar
        />

        <section aria-labelledby="lang-guide" className="sheet prose-block p-5 sm:p-7">
          <h2 id="lang-guide" className="heading">
            Scripts, dialects, and everyday greetings
          </h2>
          <p className="muted">
            From standalone Indo-European branches and unique alphabets to regional creoles and bilingual crossroads, Language Dossier challenges you to connect how people speak with where they live.
          </p>
          <p className="muted">
            Want to brush up on global language families? Explore our{" "}
            <Link href="/lists" className="inline-link">
              curated geography &amp; language lists
            </Link>{" "}
            or jump into{" "}
            <Link href="/play/grid" className="inline-link">
              Geo Rarity Grid
            </Link>
            .
          </p>
        </section>

        <PlaySuiteLinks currentPath="/play/language" />

        <section aria-labelledby="lang-faq" className="narrow">
          <h2 id="lang-faq" className="heading mb-4">
            Language Dossier FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Guess the Country by Language & Greeting",
          path: "/play/language",
          description:
            "Free daily and unlimited language geography game: identify countries from writing scripts, dialects, greetings, and progressive cultural clues.",
          genre: ["Language trivia", "Geography", "Daily puzzle"],
        })}
      />
    </PageShell>
  );
}
