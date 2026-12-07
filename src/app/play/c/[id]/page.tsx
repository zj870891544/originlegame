import type { Metadata } from "next";
import { ChallengePlayer } from "@/components/game/ChallengePlayer";
import { PlaySuiteLinks } from "@/components/game/PlaySuiteLinks";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { playGameJsonLd } from "@/lib/game/seo";
import { pageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return pageMetadata({
    title: "Friend Passport Challenge — Guess Where I'm From",
    description:
      "A friend challenged you to guess their mystery country from progressive cultural clues in 3 tries. Play free in your browser and send one back!",
    path: `/play/c/${encodeURIComponent(id)}`,
    noindex: true,
  });
}

const FAQ = [
  {
    question: "How do friend challenges work?",
    answer:
      "A friend picked one of 197 countries and wrote 5 to 8 clues from hardest to easiest. Clue 1 is free for 10,000 points; you can reveal more clues or guess anytime within 3 tries.",
  },
  {
    question: "How can I make my own challenge to send back?",
    answer:
      "Click 'Make your own challenge' to pick a country, edit auto-suggested cultural clues, sign a nickname, and get a shareable link in 30 seconds with zero sign-up.",
  },
];

export default async function PlayFriendChallengePage({ params }: Props) {
  const { id } = await params;

  return (
    <PageShell
      path={`/play/c/${encodeURIComponent(id)}`}
      crumbName="Friend challenge"
      parents={[
        { name: "Play", path: "/play" },
        { name: "Create", path: "/play/create" },
      ]}
      title="Friend Passport Challenge"
      lead="Someone sent you a custom 'Guess Where I'm From' mystery. Open clues one by one, use border distance and compass arrows on misses, and see how you compare with other friends."
    >
      <div className="min-w-0 space-y-12">
        <ChallengePlayer challengeId={id} />

        <section aria-labelledby="challenge-about" className="sheet prose-block p-5 sm:p-7">
          <h2 id="challenge-about" className="heading">
            Want to play today&apos;s global puzzle too?
          </h2>
          <p className="muted">
            Once you finish this friend challenge, jump into today&apos;s{" "}
            <Link href="/play" className="inline-link">
              Daily Passport Dossier
            </Link>
            , build a land-border route in{" "}
            <Link href="/play/border-hop" className="inline-link">
              Border Hop
            </Link>
            , or create your own custom puzzle at{" "}
            <Link href="/play/create" className="inline-link">
              Challenge Creator
            </Link>
            .
          </p>
        </section>

        <PlaySuiteLinks currentPath="/play/c" />

        <section aria-labelledby="challenge-faq" className="narrow">
          <h2 id="challenge-faq" className="heading mb-4">
            Friend Challenge FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Friend Passport Challenge — Guess Where I'm From",
          path: `/play/c/${encodeURIComponent(id)}`,
          description:
            "Interactive custom 'Guess Where I'm From' country guessing challenge created by a friend on originlegame.app.",
        })}
      />
    </PageShell>
  );
}
