import type { Metadata } from "next";
import { ArchiveTable } from "@/components/puzzle/ArchiveTable";
import { Awaiting } from "@/components/puzzle/Awaiting";
import { GuideLinks } from "@/components/puzzle/GuideLinks";
import { PlayOfficial } from "@/components/puzzle/PlayOfficial";
import { PuzzleCard } from "@/components/puzzle/PuzzleGuide";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { getRecent, getToday } from "@/lib/puzzle/request";
import { originleGameJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";
import { SITE, officialUrl } from "@/lib/seo/site";
import { formatLongDate } from "@/lib/time/game-day";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    title: "Originle Game: Play Free Country Mystery, Hints & Archive",
    description:
      "Play Passport Dossier free right here — daily & unlimited 'guess where I'm from' country mysteries and friend challenges — alongside Originle hiatus updates, hints, and the 31-guest archive.",
    path: "/",
  });
}

const PLAYLIST_MODES = [
  {
    href: "/play",
    badge: "Step 1 · Daily",
    title: "Daily Cultural Mystery",
    text: "Eight progressive cultural & map clues, 3 tries, and 3 passport bonus stamps.",
  },
  {
    href: "/play/unlimited",
    badge: "Endless practice",
    title: "Unlimited Mode",
    text: "Keep guessing across all 197 countries with region filters and live streaks.",
  },
  {
    href: "/play/border-hop",
    badge: "Step 2 · Route",
    title: "Border Hop",
    text: "Connect two nations across the shortest chain of shared land borders.",
  },
  {
    href: "/play/grid",
    badge: "Step 3 · 3×3 Grid",
    title: "Geo Rarity Grid",
    text: "Match intersecting country traits and chase mythical rare picks.",
  },
  {
    href: "/play/create",
    badge: "No sign-up",
    title: "Challenge a friend",
    text: "Write 5–8 clues for any country and share a custom mystery link.",
  },
] as const;

const STEPS = [
  { title: "Meet the guest", text: "Each puzzle starts with a short video of a person introducing themself." },
  { title: "Open clues as you need them", text: "Eight video clues, each easier than the last. Every one you open lowers what a right answer is worth." },
  { title: "Guess the country", text: "You get three guesses. A wrong one costs 30% of your points and tells you how far away you were." },
  { title: "Compare your score", text: "Scores are out of 10,000. Missing all three still earns up to 1,000 for your closest guess." },
];

const FAQ = [
  {
    question: "What is the Originle game?",
    answer:
      "Originle is a free daily geography game at originle.io. In each puzzle, a real person shares their story in eight short video clues, and you guess the country they represent in up to three tries. Scores are out of 10,000.",
  },
  {
    question: "What is today's Originle answer?",
    answer:
      "The Today page shows whether this New York game day has a puzzle. When it does, the answer is folded away inside the answer envelope and the three hints are available separately.",
  },
  {
    question: "When does Originle reset?",
    answer:
      "Originle uses midnight in New York to start a new game day. On release days, this guide adds the guest once it can read the published puzzle.",
  },
  {
    question: "Is the answer the country where the guest lives?",
    answer:
      "Not always. Many guests are part of a diaspora, so the answer is the country they represent through their roots and culture. An American or Australian accent doesn't mean the answer is the US or Australia.",
  },
  {
    question: "Is there an Originle app?",
    answer:
      "Originle is played in the web browser at originle.io, on a phone or a computer, with nothing to download and no account. Your progress is saved in the browser you play in.",
  },
  {
    question: "What's the game where you guess where someone is from?",
    answer:
      "That's Originle: a real person talks about home in short videos and you guess the country they represent. It's often called a nationality game, but the answer is about roots and culture, not passports.",
    body: (
      <>
        That&apos;s Originle: a real person talks about home in short videos and you guess the country they represent. It&apos;s often
        called a nationality game, but the answer is about roots and culture, not passports.{" "}
        <Link href="/guess-where-im-from-game" className="inline-link">
          More on how it works
        </Link>
        .
      </>
    ),
  },
  {
    question: "Why is Originle on hiatus, and what can I play right now?",
    answer:
      "Originle paused daily releases on originle.io after puzzle #31 (November 4, 2026) with a hiatus notice saying it will return with more stories. All 31 past guests remain playable in the archive, and you can play our free daily & unlimited Passport Dossier, Border Hop, and Geo Rarity Grid right here without signing up.",
    body: (
      <>
        Originle paused daily releases on originle.io after puzzle #31 (November 4, 2026) with a hiatus notice saying it will return
        with more stories. All 31 past guests remain playable in the{" "}
        <Link href="/archive" className="inline-link">archive</Link>, and you can play our free daily &amp; unlimited{" "}
        <Link href="/play" className="inline-link">Passport Dossier</Link>,{" "}
        <Link href="/play/border-hop" className="inline-link">Border Hop</Link>, and{" "}
        <Link href="/play/grid" className="inline-link">Geo Rarity Grid</Link> right here without signing up.
      </>
    ),
  },
  {
    question: "Is this the official Originle site?",
    answer: `No. ${SITE.name} is an independent fan guide. The game itself is at originle.io, and every hint here is written by us from the day's published data.`,
  },
];

export default async function HomePage() {
  const [state, recent] = await Promise.all([getToday(), getRecent(8)]);
  const { today, puzzle, yesterday } = state;
  const summaries = recent.map((p) => ({ number: p.number, gameDate: p.gameDate, slug: p.slug, guestName: p.guestName, countryCode: p.countryCode, updatedAt: p.updatedAt }));
  return (
    <>
      <section className="shell grid gap-10 pb-6 pt-10 md:pt-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <p className="font-semibold text-teal">{formatLongDate(today)}</p>
          <h1 className="display mt-3 max-w-[13ch]">Originle game: meet a guest, guess their country</h1>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed muted md:text-xl">
            {SITE.identityDescription}
          </p>
          <p className="mt-3 max-w-[46ch] muted">
            Open spoiler-free hints, check a sourced daily answer, or find a past guest. The answer stays folded until you ask.
          </p>
          {puzzle ? (
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/play" className="btn btn-primary">
                Play Passport Dossier
              </Link>
              <Link href="/hints" className="btn btn-ghost">
                Get a hint
              </Link>
              <Link href="/today" className="btn btn-ghost">
                Today&apos;s answer
              </Link>
              <Link href="/archive" className="btn btn-ghost">
                Past answers
              </Link>
              <a href={officialUrl("/", "home_hero")} className="btn btn-ghost" rel="noopener" data-ga-event="official_link_click">
                Play at originle.io
              </a>
            </div>
          ) : (
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/play" className="btn btn-primary">
                Play Passport Dossier
              </Link>
              <Link href="/play/unlimited" className="btn btn-ghost">
                Unlimited Mode
              </Link>
              <Link href="/play/create" className="btn btn-ghost">
                Challenge a friend
              </Link>
              <Link href="/archive" className="btn btn-ghost">
                Past answers
              </Link>
            </div>
          )}
          {puzzle && yesterday ? (
            <p className="mt-6 text-[0.97rem] muted">
              Looking for yesterday?{" "}
              <Link href={`/archive/${yesterday.number}`} className="inline-link">
                Originle #{yesterday.number}, {yesterday.guestName}
              </Link>
            </p>
          ) : null}
        </div>
        <div>{puzzle ? <PuzzleCard puzzle={puzzle} /> : <Awaiting state={state} placement="home" />}</div>
      </section>

      <section className="shell mt-10" aria-labelledby="play-playlist">
        <div className="sheet p-5 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-[58ch]">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-teal">
                Play free right here · 3-Minute Daily Geo Playlist
              </p>
              <h2 id="play-playlist" className="heading mt-1.5">
                Play Passport Dossier &amp; our daily geography suite
              </h2>
              <p className="mt-2 muted">
                Originle on hiatus or already finished today&apos;s guest? Stamp three original daily geography games right in your browser — no sign-up required.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/play" className="btn btn-primary">
                Start Daily Cultural Mystery
              </Link>
              <Link href="/play/create" className="btn btn-ghost">
                Challenge a friend
              </Link>
            </div>
          </div>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {PLAYLIST_MODES.map((item) => (
              <li key={item.href} className="min-w-0">
                <Link
                  href={item.href}
                  className="group flex h-full flex-col justify-between rounded-md border border-rule bg-paper/75 p-4 no-underline transition-colors hover:border-teal hover:bg-teal-wash/40"
                >
                  <div>
                    <span className="text-xs font-bold uppercase tracking-[0.07em] text-teal">
                      {item.badge}
                    </span>
                    <span className="mt-1 block font-display text-lg font-semibold text-ink group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
                      {item.title}
                    </span>
                    <span className="mt-1.5 block text-sm muted">{item.text}</span>
                  </div>
                  <span className="mt-3 text-xs font-bold text-teal">Play now →</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="shell mt-10">
        <PlayOfficial number={puzzle?.number} campaign="home" />
      </section>

      <section className="shell mt-16" aria-labelledby="how">
        <h2 id="how" className="heading">
          How Originle works
        </h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-t-2 border-ink pt-4">
              <span className="font-display text-3xl font-bold text-teal">{index + 1}</span>
              <h3 className="subheading mt-2">{step.title}</h3>
              <p className="mt-2 text-[0.98rem] muted">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-[0.98rem]">
          The full rules and the exact points for every clue are in{" "}
          <Link href="/how-to-play" className="inline-link">
            how to play Originle
          </Link>
          .
        </p>
      </section>

      <section className="shell mt-16" aria-labelledby="guides">
        <h2 id="guides" className="heading">
          Find what you need
        </h2>
        <div className="mt-6">
          <GuideLinks />
        </div>
      </section>

      {summaries.length ? (
        <section className="shell mt-16" aria-labelledby="recent">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="recent" className="heading">
              Recent Originle answers
            </h2>
            <Link href="/archive" className="inline-link">
              The full archive
            </Link>
          </div>
          <div className="mt-6">
            <ArchiveTable puzzles={summaries} today={today} caption="The most recent Originle puzzles" />
          </div>
        </section>
      ) : null}

      <section className="shell mt-16 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]" aria-labelledby="about-game">
        <div>
          <h2 id="about-game" className="heading">
            A geography game about people
          </h2>
        </div>
        <div className="prose-block text-[1.03rem]">
          <p>
            Most daily geography games give you a silhouette, a flag or a satellite photo. Originle gives you a person. Each guest talks
            about their language, a dish from home, the weather, a tradition, and how big their country feels, one short video at a time.
          </p>
          <p>
            That makes it a game of listening. Early clues are cheap but vague; the last one shows the country&apos;s outline and is worth
            less than a third of the first. Wrong guesses cost even more, so the skill is knowing when you&apos;ve heard enough.
          </p>
          <p>
            The game is free at{" "}
            <a href={officialUrl("/", "home_text")} className="inline-link" rel="noopener" data-ga-event="official_link_click">
              originle.io
            </a>{" "}
            and needs no account. This site is a companion: hints for when you&apos;re stuck, the answer for when you&apos;re done, and an
            archive of everyone you&apos;ve met.
          </p>
        </div>
      </section>

      <section className="shell mt-16 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-10" aria-labelledby="faq">
        <div>
          <h2 id="faq" className="heading lg:sticky lg:top-24">
            Originle questions
          </h2>
        </div>
        <div>
          <Faq items={FAQ} />
        </div>
      </section>
      <JsonLd data={originleGameJsonLd()} />
    </>
  );
}
