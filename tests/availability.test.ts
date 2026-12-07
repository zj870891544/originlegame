import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { PENDING_PUZZLE_MARKER } from "@/lib/edge/cache-signals";
import { servePage, type PageCacheStore } from "@/lib/edge/page-cache";
import { HIATUS_CONFIRMED_ON, isConfirmedHiatus } from "@/lib/puzzle/availability";
import type { TodayState } from "@/lib/puzzle/load";

const HIATUS_STATE: TodayState = {
  today: "2026-12-07",
  puzzle: null,
  yesterday: null,
  latestReleased: { number: 31, gameDate: "2026-11-04" },
  ok: true,
};

const ROLLOVER_GAP_STATE: TodayState = {
  today: "2026-12-07",
  puzzle: null,
  yesterday: null,
  latestReleased: { number: 32, gameDate: "2026-12-06" },
  ok: true,
};

const DB_ERROR_STATE: TodayState = {
  today: "2026-12-07",
  puzzle: null,
  yesterday: null,
  latestReleased: null,
  ok: false,
};

describe("hiatus availability and Awaiting cache/CTA contract", () => {
  it("identifies confirmed hiatus only when #31 on 2026-11-04 is still the latest record", () => {
    expect(isConfirmedHiatus(HIATUS_STATE)).toBe(true);
    expect(isConfirmedHiatus({ ...HIATUS_STATE, today: HIATUS_CONFIRMED_ON })).toBe(true);
    expect(isConfirmedHiatus({ ...HIATUS_STATE, today: "2026-11-04" })).toBe(false);
    expect(isConfirmedHiatus(ROLLOVER_GAP_STATE)).toBe(false);
    expect(isConfirmedHiatus(DB_ERROR_STATE)).toBe(false);
  });

  it("gates PENDING_PUZZLE_ATTRIBUTES on !hiatus and exposes the /play hiatus funnel in Awaiting.tsx", () => {
    const source = readFileSync(resolve(import.meta.dirname, "../src/components/puzzle/Awaiting.tsx"), "utf8");

    expect(source).toContain("{...(hiatus ? {} : PENDING_PUZZLE_ATTRIBUTES)}");
    expect(source).not.toContain("{...PENDING_PUZZLE_ATTRIBUTES}");
    expect(source).toContain('href="/play"');
    expect(source).toContain('data-ga-event="hiatus_play_click"');
    expect(source).toContain("Play today&apos;s free mystery");
    expect(source).toContain('href="/play/unlimited"');
    expect(source).toContain("Unlimited mode");
    expect(source).toContain('href="/archive"');
    expect(source).toContain("Replay past puzzles");
    expect(source).toContain("<PatternHackerLink");
  });

  it("edge-caches hiatus responses lacking the pending marker while bypassing unconfirmed pending responses", async () => {
    const entries = new Map<string, Response>();
    const deferred: Promise<unknown>[] = [];
    const store: PageCacheStore = {
      async match(key) {
        return entries.get(key)?.clone();
      },
      async put(key, response) {
        entries.set(key, response.clone());
      },
    };
    const options = { host: "originlegame.app", version: "test", now: new Date("2026-12-07T15:00:00.000Z") };

    const hiatusHtml = '<div class="sheet" role="status"><p>Originle is on hiatus</p><a href="/play">Play today&#x27;s free mystery</a></div>';
    const hiatusRender = vi.fn(async () => new Response(hiatusHtml, { headers: { "content-type": "text/html" } }));
    const first = await servePage(new Request("https://originlegame.app/"), hiatusRender, store, (w) => deferred.push(w), options);
    expect(first.headers.get("x-og-cache")).toBe("miss");
    await Promise.all(deferred.splice(0));
    expect(entries.size).toBe(1);

    const second = await servePage(new Request("https://originlegame.app/"), hiatusRender, store, (w) => deferred.push(w), options);
    expect(second.headers.get("x-og-cache")).toBe("hit");
    expect(hiatusRender).toHaveBeenCalledTimes(1);

    const gapHtml = `<div class="sheet" role="status" ${PENDING_PUZZLE_MARKER}=""><p>Today's Originle puzzle is unavailable</p></div>`;
    const gapRender = vi.fn(async () => new Response(gapHtml, { headers: { "content-type": "text/html" } }));
    await servePage(new Request("https://originlegame.app/today"), gapRender, store, (w) => deferred.push(w), options);
    await Promise.all(deferred.splice(0));
    expect(entries.size).toBe(1);
  });
});
