import type { Metadata } from "next";
import { ChallengeBuilder } from "@/components/game/ChallengeBuilder";
import { PlaySuiteLinks } from "@/components/game/PlaySuiteLinks";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { playGameJsonLd } from "@/lib/game/seo";
import { pageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Create a 'Guess Where I'm From' Challenge — Free Friend Quiz",
  description:
    "Build a custom 5-to-8 clue 'Guess Where I'm From' puzzle in 30 seconds with zero sign-up. Auto-filled cultural clue suggestions for 197 countries, spoiler protection, and live friend stats.",
  path: "/play/create",
});

const FAQ = [
  {
    question: "Do I need an account to create a friend challenge?",
    answer:
      "No account, email, or login is required. Pick any of 197 countries, customize 5 to 8 clues, add a nickname, and immediately copy your shareable link.",
  },
  {
    question: "How does spoiler protection work when writing clues?",
    answer:
      "As you edit your clues, the builder checks automatically whether any clue accidentally names the secret country or its capital — and also strips links, email addresses, and phone numbers so every challenge stays safe to share.",
  },
  {
    question: "Can I see how many friends solved my challenge?",
    answer:
      "Yes! Every saved short challenge link tracks total friend plays, solve percentage, and average score out of 10,000 so you can see how well your group chat knows your roots.",
  },
];

export default function PlayCreateChallengePage() {
  return (
    <PageShell
      path="/play/create"
      crumbName="Create challenge"
      parents={[{ name: "Play", path: "/play" }]}
      title="Create a 'Guess Where I'm From' Challenge"
      lead="Pick any of 197 countries, customize 5–8 cultural or personal clues, and get an instant shareable link to test your friends, family, or group chat."
    >
      <div className="min-w-0 space-y-12">
        <ChallengeBuilder />

        <section aria-labelledby="create-tips" className="sheet prose-block p-5 sm:p-7">
          <h2 id="create-tips" className="heading">
            Tips for making an unforgettable friend puzzle
          </h2>
          <ul>
            <li>
              <strong>Start personal on Clues 1–2:</strong> A neighborhood greeting, childhood snack, or local idiom makes early solves feel magical.
            </li>
            <li>
              <strong>Save obvious geography for Clues 6–8:</strong> Put famous landmarks, borders, or map shape at the end so friends have to decide whether to spend points for another clue.
            </li>
            <li>
              <strong>Watch the spoiler guard:</strong> Our live check warns you right away if a clue mentions the country name or capital.
            </li>
          </ul>
          <p className="muted">
            Want inspiration first? Play today&apos;s{" "}
            <Link href="/play" className="inline-link">
              Daily Passport Dossier
            </Link>{" "}
            or read our guide to{" "}
            <Link href="/guess-where-im-from-game" className="inline-link">
              &ldquo;Guess Where I&apos;m From&rdquo; geography games
            </Link>
            .
          </p>
        </section>

        <PlaySuiteLinks currentPath="/play/create" />

        <section aria-labelledby="create-faq" className="narrow">
          <h2 id="create-faq" className="heading mb-4">
            Friend Challenge Creator FAQ
          </h2>
          <Faq items={FAQ} />
        </section>
      </div>

      <JsonLd
        data={playGameJsonLd({
          name: "Create a 'Guess Where I'm From' Country Challenge",
          path: "/play/create",
          description:
            "Free zero-login creator to make custom 5-to-8 clue cultural country guessing challenges and share them with friends.",
        })}
      />
    </PageShell>
  );
}
