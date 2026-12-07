import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COUNTRY_ROWS } from "@/data/countries";
import { COUNTRY_GEO } from "@/data/country-geo";
import { countryByCode } from "@/lib/countries";
import {
  buildBonusRounds,
  buildDossierShareText,
  buildPlayableClues,
  createDossierState,
  currentPotentialScore,
  getHeatInfo,
  giveUpDossier,
  nextCluePointCost,
  revealNextClue,
  submitDossierGuess,
} from "@/lib/game/dossier-engine";
import {
  getDailyPuzzleNumber,
  pickDailyCountryCode,
  pickRandomCountryCode,
} from "@/lib/game/rng";
import type { DossiersMap } from "@/lib/game/types";
import { closeMissPoints, cluePoints, solvedPoints } from "@/lib/official/scoring";
import { LAUNCH_DATE, addDays } from "@/lib/time/game-day";

const REPO_ROOT = resolve(import.meta.dirname, "..");
const DOSSIERS: DossiersMap = JSON.parse(
  readFileSync(resolve(REPO_ROOT, "public/data/dossiers.json"), "utf-8"),
) as DossiersMap;

describe("deterministic daily RNG", () => {
  it("returns identical daily countries for the same date and mode", () => {
    expect(pickDailyCountryCode("daily", "2026-11-15")).toBe(
      pickDailyCountryCode("daily", "2026-11-15"),
    );
    expect(pickDailyCountryCode("food", "2026-11-15")).toBe(
      pickDailyCountryCode("food", "2026-11-15"),
    );
    expect(getDailyPuzzleNumber(LAUNCH_DATE)).toBe(1);
    expect(getDailyPuzzleNumber(addDays(LAUNCH_DATE, 9))).toBe(10);
  });

  it("cycles cleanly through all 197 countries once per epoch with zero consecutive repeats", () => {
    for (const mode of ["daily", "food", "language", "silhouette"] as const) {
      const epoch0 = new Set<string>();
      let prev = "";
      for (let day = 0; day < 400; day += 1) {
        const date = addDays(LAUNCH_DATE, day);
        const code = pickDailyCountryCode(mode, date);
        expect(countryByCode(code)).toBeDefined();
        expect(code, `consecutive repeat for ${mode} on ${date}`).not.toBe(prev);
        prev = code;
        if (day < 197) epoch0.add(code);
      }
      expect(epoch0.size, `${mode} should visit all 197 countries in 197 days`).toBe(197);
    }
  });

  it("respects continent filter and exclusions in unlimited country picker", () => {
    const excluded = new Set(["FR", "DE", "IT"]);
    for (let i = 0; i < 25; i += 1) {
      const code = pickRandomCountryCode({
        continent: "Europe",
        excludeCodes: excluded,
        seed: `eu-test-${i}`,
      });
      const country = countryByCode(code)!;
      expect(country.continent).toBe("Europe");
      expect(excluded.has(code)).toBe(false);
    }
  });
});

describe("Passport Dossier engine & scoring math", () => {
  it("matches the official 10,000-pt clue curve and 30% miss penalty", () => {
    let state = createDossierState({
      mode: "daily",
      targetCode: "JP",
      gameDate: "2026-11-01",
      puzzleNumber: 28,
    });
    expect(state.revealedCount).toBe(1);
    expect(state.potentialScore).toBe(10_000);
    expect(nextCluePointCost(1, 0, 8)).toBe(250);

    // Open clues 2..8 and verify exact curve
    for (let clue = 2; clue <= 8; clue += 1) {
      state = revealNextClue(state);
      expect(state.revealedCount).toBe(clue);
      expect(state.potentialScore).toBe(cluePoints(clue, 8));
    }
    expect(state.potentialScore).toBe(3_000);
    // Revealing beyond 8 is a no-op
    expect(revealNextClue(state).revealedCount).toBe(8);

    // Solve on clue 3 with 1 wrong guess -> 9,250 * 0.7 = 6,480
    let round = createDossierState({ mode: "daily", targetCode: "FR" });
    round = revealNextClue(round); // clue 2
    round = revealNextClue(round); // clue 3
    round = submitDossierGuess(round, "DE"); // 0 km border neighbor miss!
    expect(round.status).toBe("playing");
    expect(round.guesses).toHaveLength(1);
    expect(round.guesses[0].distanceKm).toBe(0);
    expect(round.guesses[0].heat.tier).toBe("neighbor");
    expect(round.guesses[0].direction).not.toBeNull();
    expect(round.potentialScore).toBe(solvedPoints(3, 1, 8));

    // Duplicate guess is ignored
    expect(submitDossierGuess(round, "DE")).toBe(round);

    // Correct second guess wins with exact score
    round = submitDossierGuess(round, "FR");
    expect(round.status).toBe("won");
    expect(round.solvedOnClue).toBe(3);
    expect(round.score).toBe(solvedPoints(3, 1, 8));
    expect(currentPotentialScore(3, 1, 8)).toBe(solvedPoints(3, 1, 8));
  });

  it("awards close-miss points after 3 wrong guesses and on give-up", () => {
    let state = createDossierState({ mode: "daily", targetCode: "PT" });
    state = submitDossierGuess(state, "JP");
    state = submitDossierGuess(state, "FR");
    state = submitDossierGuess(state, "ES"); // 0 km neighbor!

    expect(state.status).toBe("lost");
    expect(state.closestKm).toBe(0);
    expect(state.score).toBe(closeMissPoints(0));
    expect(state.score).toBe(1_000);

    // Giving up before any guess scores 0
    const earlyGiveUp = giveUpDossier(createDossierState({ mode: "daily", targetCode: "PT" }));
    expect(earlyGiveUp.status).toBe("gave-up");
    expect(earlyGiveUp.score).toBe(0);

    // Giving up after a miss scores close-miss points
    const afterMiss = submitDossierGuess(
      createDossierState({ mode: "daily", targetCode: "PT" }),
      "ES",
    );
    const lateGiveUp = giveUpDossier(afterMiss);
    expect(lateGiveUp.status).toBe("gave-up");
    expect(lateGiveUp.score).toBe(1_000);

    expect(getHeatInfo(0).tier).toBe("neighbor");
    expect(getHeatInfo(400).tier).toBe("scorching");
    expect(getHeatInfo(1200).tier).toBe("hot");
    expect(getHeatInfo(2500).tier).toBe("warm");
    expect(getHeatInfo(5000).tier).toBe("cool");
    expect(getHeatInfo(9000).tier).toBe("cold");
  });

  it("orders clues cleanly across daily, food, language, and silhouette modes", () => {
    const jp = DOSSIERS.JP;
    const dailyClues = buildPlayableClues(jp, "daily");
    expect(dailyClues).toHaveLength(8);
    expect(dailyClues[0].category).toBe("greeting");
    expect(dailyClues[7].category).toBe("outline");
    expect(dailyClues[7].showSilhouette).toBe(true);

    const foodClues = buildPlayableClues(jp, "food");
    expect(foodClues).toHaveLength(8);
    expect(foodClues[0].text).toBe(jp.foodClue);
    expect(foodClues[1].category).toBe("kitchen");

    const langClues = buildPlayableClues(jp, "language");
    expect(langClues).toHaveLength(8);
    expect(langClues[0].text).toBe(jp.languageClue);
    expect(langClues[1].category).toBe("greeting");

    const silClues = buildPlayableClues(jp, "silhouette");
    expect(silClues).toHaveLength(8);
    expect(silClues[0].showSilhouette).toBe(true);
    expect(silClues[1].category).toBe("outline");
    expect(silClues[1].showSilhouette).toBe(false);
  });
});

describe("3-round Passport Bonus Micro-Rounds", () => {
  it("handles standard countries, capital===null countries (IL/PS), and islands (JP/IS) cleanly across all 197 nations", () => {
    for (const country of COUNTRY_ROWS) {
      const rounds = buildBonusRounds(country.code, "2026-11-05");
      expect(rounds).toHaveLength(3);

      // Round 1: Capital vs Region fallback
      if (country.capital) {
        expect(rounds[0].kind).toBe("capital");
      } else {
        expect(rounds[0].kind).toBe("region");
      }
      expect(rounds[1].kind).toBe("flag");
      expect(rounds[2].kind).toBe("neighbor");

      for (const round of rounds) {
        expect(round.options).toHaveLength(4);
        const correctOpts = round.options.filter((o) => o.isCorrect);
        expect(correctOpts, `${country.code} ${round.kind}`).toHaveLength(1);
        const labels = new Set(round.options.map((o) => o.label));
        expect(labels.size, `${country.code} ${round.kind} duplicate options`).toBe(4);
      }

      // Verify Round 3 neighbor correctness
      const neighbors = COUNTRY_GEO[country.code].neighbors;
      const r3Correct = rounds[2].options.find((o) => o.isCorrect)!;
      if (neighbors.length === 0) {
        expect(r3Correct.label).toBe("Island / No land borders");
      } else {
        expect(neighbors).toContain(r3Correct.countryCode);
      }
    }

    // Explicit spot checks for IL, PS, JP
    expect(buildBonusRounds("IL")[0].kind).toBe("region");
    expect(buildBonusRounds("PS")[0].kind).toBe("region");
    expect(buildBonusRounds("JP")[2].options.find((o) => o.isCorrect)?.label).toBe(
      "Island / No land borders",
    );
  });
});

describe("spoiler-free share card generator", () => {
  it("never leaks target country name, capital, or guessed countries", () => {
    let state = createDossierState({
      mode: "daily",
      targetCode: "BR",
      gameDate: "2026-11-05",
      puzzleNumber: 32,
    });
    state = revealNextClue(state);
    state = submitDossierGuess(state, "AR");
    state = submitDossierGuess(state, "BR");

    const text = buildDossierShareText({
      state,
      bonusStamps: 3,
      topPercent: 12,
      totalPlays: 240,
    });

    expect(text).toContain("Passport Dossier #32");
    expect(text).toContain("https://originlegame.app/play");
    expect(text).toContain("Top 12% today (240 players)");
    expect(text).toContain("Bonus Stamps: ⭐⭐⭐ (3/3)");
    expect(text.toLowerCase()).not.toContain("brazil");
    expect(text.toLowerCase()).not.toContain("brasilia");
    expect(text.toLowerCase()).not.toContain("brasília");
    expect(text.toLowerCase()).not.toContain("argentina");
  });
});
