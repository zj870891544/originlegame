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
  title: "Guess the Country by Silhouette — Worldle-Style Outline Game",
  description:
    "Identify any of 197 countries from its crisp primary-landmass map outline. Every wrong guess reveals border-to-border km distance and an 8-point compass arrow.",
  path: "/play/silhouette",
});

const FAQ = [
  {
    question: "How does Guess the Country by Silhouette work?",
    answer:
      "Each round opens immediately with the country's normalized primary-landmass outline SVG. Guess right on Clue 1 for the full 10,000 points, or unlock progressive geographic and cultural hints. Every miss gives border-to-border km and an 8-point compass direction.",
  },
  {
    question: "Why do overseas territories not distort the silhouettes?",
    answer:
      "All 197 outlines are built from Natural Earth 1:10m primary landmass polygons with cosine-latitude aspect correction and antimeridian unwrapping, so countries like France, the United States, and New Zealand stay crisp and recognizable.",
  },
  {
    question: "How is Silhouette mode different from Worldle?",
    answer:
      "Like Worldle, you start from a clean outline and get distance + compass direction feedback — plus you can optionally open progressive verbal map & cultural hints if you're stuck, play Unlimited rounds by continent, and earn 3 Passport Bonus Stamps afterward.",
  },
];

export default function PlaySilhouettePage() {
  const today = gameDateAt(new Date());

  return (
    <PageShell
      path="/play/silhouette"
      crumbName="Guess by silhouette"
      parents={[{ name: "Play", path: "/play" }]}
      title="Guess the Country by Silhouette"
      lead="Name the country from its crisp map shape alone. Wrong guesses show exact border-to-border km and an 8-point compass arrow — plus optional progressive clues if you get stuck."
    >
      <div className="min-w-0 space-y-12">
        <DossierGame
          mode="silhouette"
          initialGameDate={today}
          allowDailyUnlimitedToggle
          showPlaylistBar
        />

        <section aria-labelledby="sil-guide" className="sheet prose-block p-5 sm:p-7">
          <h2 id="sil-guide" className="heading">
            Master all 197 country outlines
          </h2>
          <p className="muted">
            Start with today&apos;s daily silhouette or switch to Unlimited Mode and filter by continent to drill tricky island chains, landlocked microstates, and Balkan borders. Every finish links directly to the country&apos;s geography cheat-sheet so you can study its neighbors and closest maritime peers.
          </p>
          <p className="muted">
            Stuck on a distance &amp; direction puzzle elsewhere? Try our free{" "}
            <Link href="/worldle-solver" className="inline-link">
              Worldle &amp; Distance Solver
            </Link>{" "}
            or jump into{" "}
            <Link href="/play/border-hop" className="inline-link">
              Border Hop
            </Link>
            .
          </p>
        </section>

        <PlaySuiteLinks currentPath="/play/silhouette" />

        <section aria-labelledby="sil-faq" className="narrow">
          <h2 id="sil-faq" className="heading mb-4">
            Silhouette Game FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Guess the Country by Silhouette — Map Outline Game",
          path: "/play/silhouette",
          description:
            "Free daily and unlimited country silhouette guessing game across 197 nations with km border distances, compass arrows, and bonus geography rounds.",
        })}
      />
    </PageShell>
  );
}
