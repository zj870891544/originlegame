import { describe, expect, it } from "vitest";
import { COUNTRY_GEO } from "@/data/country-geo";
import {
  buildBorderHopShareText,
  evaluateBorderHop,
  getBorderHopPairPool,
  pickDailyBorderHopPair,
  shortestBorderPath,
  type BorderHopPair,
} from "@/lib/game/border-hop";
import {
  decodeChallengeHash,
  encodeChallengeHash,
  findCountryLeak,
  validateChallengeDraft,
} from "@/lib/game/challenge-codec";
import {
  buildRarityGridShareText,
  checkGridCellAnswer,
  computeCellRarity,
  getDailyRarityGrid,
  rarityTierFromPercent,
  scoreRarityGrid,
} from "@/lib/game/rarity-grid";
import {
  getDailyCompletion,
  getDailyPlaylistStatus,
  saveDailyCompletion,
} from "@/lib/game/storage";
import { addDays } from "@/lib/time/game-day";

describe("Border Hop BFS engine & daily pairs", () => {
  it("finds shortest land-border paths and returns null for islands", () => {
    const ptToDe = shortestBorderPath("PT", "DE");
    expect(ptToDe).toEqual(["PT", "ES", "FR", "DE"]);

    const jpToFr = shortestBorderPath("JP", "FR");
    expect(jpToFr).toBeNull();
  });

  it("generates valid 3..6-hop daily pairs across 45 consecutive days without repeating endpoints", () => {
    expect(getBorderHopPairPool().length).toBeGreaterThan(500);

    let prev: BorderHopPair | null = null;
    for (let i = 0; i < 45; i += 1) {
      const date = addDays("2026-10-10", i);
      const pair = pickDailyBorderHopPair(date);
      expect(pair.par).toBeGreaterThanOrEqual(3);
      expect(pair.par).toBeLessThanOrEqual(6);
      expect(pair.optimalPath[0]).toBe(pair.startCode);
      expect(pair.optimalPath[pair.optimalPath.length - 1]).toBe(pair.endCode);

      // Every consecutive hop must truly share a land border in COUNTRY_GEO
      for (let step = 0; step < pair.optimalPath.length - 1; step += 1) {
        const a = pair.optimalPath[step];
        const b = pair.optimalPath[step + 1];
        expect(COUNTRY_GEO[a].neighbors).toContain(b);
      }

      if (prev) {
        expect(pair.startCode).not.toBe(prev.startCode);
        expect(pair.endCode).not.toBe(prev.endCode);
      }
      prev = pair;
    }
  });

  it("evaluates out-of-order border hops, scoring par vs extra hops, and builds spoiler-free share cards", () => {
    // PT -> ES -> FR -> DE -> PL (par = 3: ES, FR, DE)
    const pair: BorderHopPair = {
      startCode: "PT",
      endCode: "PL",
      optimalPath: ["PT", "ES", "FR", "DE", "PL"],
      par: 3,
      maxGuesses: 7,
    };

    // Guess from finish side first (DE), then ES, then bridge with FR!
    const mid = evaluateBorderHop(pair, ["DE", "ES"]);
    expect(mid.solved).toBe(false);
    expect(mid.status).toBe("playing");
    expect(mid.hopsRemaining).toBe(1);
    expect(mid.connectedToEnd.has("DE")).toBe(true);
    expect(mid.connectedFromStart.has("ES")).toBe(true);

    const wonPar = evaluateBorderHop(pair, ["DE", "ES", "FR"]);
    expect(wonPar.solved).toBe(true);
    expect(wonPar.status).toBe("won");
    expect(wonPar.score).toBe(10_000);
    expect(wonPar.winningPath).toEqual(["PT", "ES", "FR", "DE", "PL"]);

    // Detour country IT + 1 extra hop reduces score from 10,000 -> 8,500
    const wonExtra = evaluateBorderHop(pair, ["IT", "ES", "FR", "DE"]);
    expect(wonExtra.solved).toBe(true);
    expect(wonExtra.score).toBe(8_500);

    const share = buildBorderHopShareText({
      evaluation: wonExtra,
      gameDate: "2026-11-05",
      topPercent: 18,
      totalPlays: 50,
    });
    expect(share).toContain("Portugal");
    expect(share).toContain("Poland");
    expect(share).toContain("https://originlegame.app/play/border-hop");
    // Must not spoil intermediate hops
    expect(share).not.toContain("Spain");
    expect(share).not.toContain("France");
    expect(share).not.toContain("Germany");
    expect(share).not.toContain("Italy");
  });
});

describe("Geo Rarity Grid generator & rarity tiers", () => {
  it("guarantees >=3 valid distinct countries for ALL 9 cells across 45 consecutive days", () => {
    for (let i = 0; i < 45; i += 1) {
      const date = addDays("2026-10-15", i);
      const board = getDailyRarityGrid(date);
      expect(board.rows).toHaveLength(3);
      expect(board.cols).toHaveLength(3);
      expect(board.cells).toHaveLength(9);

      const allIds = new Set([...board.rows.map((r) => r.id), ...board.cols.map((c) => c.id)]);
      expect(allIds.size).toBe(6);

      const rowGroups = new Set(board.rows.map((r) => r.group));
      for (const col of board.cols) {
        expect(rowGroups.has(col.group), `conflicting group ${col.group} on ${date}`).toBe(false);
      }

      for (const cell of board.cells) {
        expect(
          cell.validCodes.length,
          `cell ${cell.index} (${cell.rowCriterion.id} x ${cell.colCriterion.id}) on ${date}`,
        ).toBeGreaterThanOrEqual(3);
        // Every valid code must truly pass checkGridCellAnswer
        expect(checkGridCellAnswer(cell, cell.validCodes[0]).valid).toBe(true);
      }
    }
  });

  it("computes Mythical/Epic/Rare/Uncommon/Common tiers and falls back cleanly when total picks < 5", () => {
    expect(rarityTierFromPercent(1.5).tier).toBe("mythical");
    expect(rarityTierFromPercent(5.0).tier).toBe("epic");
    expect(rarityTierFromPercent(15.0).tier).toBe("rare");
    expect(rarityTierFromPercent(30.0).tier).toBe("uncommon");
    expect(rarityTierFromPercent(55.0).tier).toBe("common");

    const lowVolume = {
      gameDate: "2026-11-05",
      cellTotals: { "0": 4 },
      picks: { "0": { AD: 1, AT: 3 } },
    };
    const fallback = computeCellRarity(0, "AD", lowVolume);
    expect(fallback.isLive).toBe(false);
    expect(fallback.percent).toBeNull();
    expect(fallback.tier).toBeNull();

    const liveData = {
      gameDate: "2026-11-05",
      cellTotals: { "0": 100 },
      picks: { "0": { AD: 1, AT: 50 } },
    };
    const mythical = computeCellRarity(0, "AD", liveData);
    expect(mythical.isLive).toBe(true);
    expect(mythical.percent).toBe(1);
    expect(mythical.tier).toBe("mythical");

    const common = computeCellRarity(0, "AT", liveData);
    expect(common.tier).toBe("common");
    expect(common.percent).toBe(50);

    const board = getDailyRarityGrid("2026-11-05");
    const answers = { 0: board.cells[0].validCodes[0] };
    const scored = scoreRarityGrid({ board, answers, rarity: liveData });
    expect(scored.filledCount).toBe(1);
    expect(scored.score).toBeGreaterThan(0);

    const share = buildRarityGridShareText({
      board,
      answers,
      rarity: liveData,
      score: scored.score,
      gameDate: "2026-11-05",
    });
    expect(share).toContain("https://originlegame.app/play/grid");
    expect(share).toContain("1/9 cells");
  });
});

describe("UGC challenge codec & spoiler/PII validation", () => {
  const validClues = [
    { label: "Greeting", text: "Friends call out Olá and trade warm hugs by the ocean." },
    { label: "Kitchen", text: "Slow-simmered black-bean feijoada anchors every Saturday table." },
    { label: "Rhythm", text: "Late-night samba percussion echoes down leafy neighborhood alleys." },
    { label: "Nature", text: "Towering emerald rainforest canopies shelter the widest river basin on Earth." },
    { label: "Sport", text: "Yellow jerseys fill street corners whenever world football matches kick off." },
  ];

  it("encodes and decodes UTF-8 base64url stateless fallback challenges cleanly", () => {
    const token = encodeChallengeHash({
      countryCode: "BR",
      creatorName: "Mateus — São Paulo",
      clues: validClues,
    });
    const decoded = decodeChallengeHash(`#c=${token}`);
    expect(decoded).not.toBeNull();
    expect(decoded?.countryCode).toBe("BR");
    expect(decoded?.creatorName).toBe("Mateus — São Paulo");
    expect(decoded?.clues).toHaveLength(5);
    expect(decoded?.source).toBe("hash");

    expect(decodeChallengeHash("#c=not_valid_json!!!")).toBeNull();
  });

  it("blocks country/capital leaks, URLs, emails, phone numbers, and invalid clue counts", () => {
    const ok = validateChallengeDraft({
      countryCode: "BR",
      creatorName: "Ana",
      clues: validClues,
    });
    expect(ok.valid).toBe(true);

    // Country leak
    const countryLeak = validateChallengeDraft({
      countryCode: "BR",
      creatorName: "Ana",
      clues: [{ label: "Oops", text: "I grew up in northern Brazil near the coast." }, ...validClues.slice(1)],
    });
    expect(countryLeak.valid).toBe(false);
    expect(countryLeak.clueErrors[0]).toContain("Brazil");

    // Capital leak (diacritic-stripped!)
    expect(findCountryLeak("BR", "We drove past Brasilia last summer.")).toBe("Brasília");

    // Maldives false-positive guard ("male" lowercase in English text is allowed)
    expect(findCountryLeak("MV", "Both male and female artisans weave palm mats.")).toBeNull();
    expect(findCountryLeak("MV", "Boats dock in Malé harbor every morning.")).toBe("Malé");

    // PII / URL / email / phone checks
    const urlCheck = validateChallengeDraft({
      countryCode: "BR",
      creatorName: "Ana",
      clues: [{ label: "Site", text: "Check my blog at https://example.com for hints." }, ...validClues.slice(1)],
    });
    expect(urlCheck.valid).toBe(false);
    expect(urlCheck.clueErrors[0]).toContain("url");

    const emailCheck = validateChallengeDraft({
      countryCode: "BR",
      creatorName: "ana@example.com",
      clues: validClues,
    });
    expect(emailCheck.valid).toBe(false);

    const phoneCheck = validateChallengeDraft({
      countryCode: "BR",
      creatorName: "Ana",
      clues: [{ label: "Call", text: "Reach me at +1 (555) 234-5678 anytime." }, ...validClues.slice(1)],
    });
    expect(phoneCheck.valid).toBe(false);
    expect(phoneCheck.clueErrors[0]).toContain("phone");

    // Too few clues
    const tooFew = validateChallengeDraft({
      countryCode: "BR",
      creatorName: "Ana",
      clues: validClues.slice(0, 4),
    });
    expect(tooFew.valid).toBe(false);
  });
});

describe("Daily Playlist & localStorage persistence", () => {
  it("tracks playlist progress and consecutive daily streaks safely", () => {
    const store = new Map<string, string>();
    const fakeWindow = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
      dispatchEvent: () => true,
    };
    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      value: fakeWindow,
      configurable: true,
      writable: true,
    });

    try {
      saveDailyCompletion("daily", {
        gameDate: "2026-11-04",
        score: 8_500,
        solved: true,
        cluesUsed: 4,
      });
      saveDailyCompletion("daily", {
        gameDate: "2026-11-05",
        score: 9_250,
        solved: true,
        cluesUsed: 3,
      });
      saveDailyCompletion("border-hop", {
        gameDate: "2026-11-05",
        score: 10_000,
        solved: true,
        hops: 4,
        par: 4,
      });

      const saved = getDailyCompletion("daily", "2026-11-05");
      expect(saved?.score).toBe(9_250);

      const playlist = getDailyPlaylistStatus("2026-11-05", "border-hop");
      expect(playlist.completedCount).toBe(2);
      expect(playlist.allCompleted).toBe(false);
      expect(playlist.dailyStreak).toBe(2);
      expect(playlist.nextStep?.id).toBe("grid");

      saveDailyCompletion("grid", {
        gameDate: "2026-11-05",
        score: 8_800,
        solved: true,
        cellsFilled: 9,
      });
      const finishedPlaylist = getDailyPlaylistStatus("2026-11-05", "grid");
      expect(finishedPlaylist.completedCount).toBe(3);
      expect(finishedPlaylist.allCompleted).toBe(true);
      expect(finishedPlaylist.nextStep).toBeNull();
    } finally {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });
});
