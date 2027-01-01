import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calendarCandidates, getCalendarWindow, type PopularityPrimitive, rankCalendar } from "./calendar.ts";
import * as C from "./constants.ts";
import type { IGDBGame } from "./types.ts";

const day = 86400;
const epoch = (date: string) => Date.parse(date) / 1000;
const window = {
  today: epoch("2026-05-28"),
  startDate: epoch("2026-05-21"),
  endDate: epoch("2026-06-11T23:59:59Z"),
  otherEnd: epoch("2026-06-04T23:59:59Z"),
};
const release = (offset: number, platform = C.PLATFORM_PC, status = C.RELEASE_STATUS_FULL) => ({
  date: window.today + offset * day,
  date_format: 0,
  platform,
  status,
  release_region: C.REGION_WORLDWIDE,
});
const game = (id: number, offset: number, extra: Partial<IGDBGame> = {}): IGDBGame => ({
  id,
  name: `Game ${id}`,
  cover: { url: "cover.jpg" },
  release_dates: [release(offset)],
  ...extra,
});
const signal = (game_id: number, popularity_type: number, value: number) => ({ game_id, popularity_type, value });
const calendar = (games: IGDBGame[], signals: PopularityPrimitive[] = []) =>
  rankCalendar(calendarCandidates(games, window), signals, window);
const assertCloseTo = (actual: number | undefined, expected: number) =>
  assert.ok(actual !== undefined && Math.abs(actual - expected) < 0.005, `${actual} is not close to ${expected}`);

describe("PC calendar", () => {
  it("uses UTC windows through month end or fourteen days across year-end", () => {
    assert.deepEqual(getCalendarWindow(new Date("2026-12-01T23:59:59Z")), {
      today: epoch("2026-12-01"),
      startDate: epoch("2026-11-24"),
      endDate: epoch("2026-12-31T23:59:59Z"),
      otherEnd: epoch("2026-12-08T23:59:59Z"),
    });
    assert.equal(getCalendarWindow(new Date("2026-12-31T23:59:59Z")).endDate, epoch("2027-01-14T23:59:59Z"));
  });

  it("requires a dated desktop 1.0 launch with media and eligible genre", () => {
    const coarse = [1, 2, 3, 4, 5, 6, 7].map((date_format) => ({ ...release(0), date_format }));
    const candidates = calendarCandidates(
      [
        game(1, 0, { release_dates: [release(0, C.PLATFORM_PLAYSTATION_5), release(2, C.PLATFORM_PC, 3)] }),
        game(2, 0, { game_status: C.GAME_STATUS_EARLY_ACCESS }),
        game(3, 0, { release_dates: [release(-30), release(2)] }),
        game(4, 0, { release_dates: coarse }),
        game(5, 0, { release_dates: [release(-30, C.PLATFORM_PC, 3), { ...release(2), release_region: 5 }] }),
        { id: 6, name: "Game 6", screenshots: [], release_dates: [release(0)] },
        game(7, 0, { genres: [{ id: 26, name: "Sports" }] }),
        game(8, 0, { release_dates: [...coarse, release(2)] }),
      ],
      window,
    );
    assert.deepEqual(
      candidates.map((g) => [g.id, g.calendarRelease?.date]),
      [
        [5, release(2).date],
        [8, release(2).date],
      ],
    );
  });

  it("isolates upcoming anticipation from released signals without redistributing weights", () => {
    for (const weights of [C.UPCOMING_WEIGHTS, C.RELEASED_WEIGHTS]) {
      assertCloseTo(
        Object.values(weights).reduce((sum, w) => sum + w, 0),
        1,
      );
    }
    const result = calendar(
      [game(1, 0, { hypes: 10 }), game(2, 1), game(3, -1), game(4, 2)],
      [signal(1, 10, 0.02), signal(2, 5, 5000), signal(3, 5, 5000), signal(3, 6, 300), signal(3, 10, 1e6)],
    );
    assert.deepEqual(
      result.map((g) => g.id),
      [1, 3, 2, 4],
    );
    assertCloseTo(result[0]?.popScore, 0.8 * (0.34 + 0.34));
    assertCloseTo(result[1]?.popScore, 0.8 * (0.3 + 0.24));
    assert.equal(result[2]?.popScore, undefined);
  });

  it("fills sparse groups with positive scores only", () => {
    const result = calendar([game(1, 0, { hypes: 1 }), game(2, 1), game(3, -1), game(4, -2, { rating_count: 1 })]);
    assertCloseTo(result[0]?.popScore, 0.34 / 3.5);
    assert.deepEqual(
      result.map((g) => [g.id, g.isHyped]),
      [
        [1, true],
        [4, true],
        [2, false],
      ],
    );
  });

  it("takes 12 upcoming and 6 recent, then orders the next week by UTC day and hype", () => {
    const upcoming = Array.from({ length: 13 }, (_, i) => game(i + 1, i === 12 ? 14 : 0));
    const recent = Array.from({ length: 7 }, (_, i) => game(20 + i, i === 6 ? -7 : -1));
    const later = game(34, 7, { release_dates: [{ ...release(7), date: window.otherEnd }], hypes: 2 });
    const games = [...upcoming, ...recent, later, game(30, 7), game(31, 8), game(32, 15), game(33, -8)];
    const signals = games.flatMap((g) => [
      signal(g.id, 10, g.id === 13 ? 200 : g.id < 14 ? 100 : 0),
      signal(g.id, 5, g.id === 26 ? 200 : 100),
      signal(g.id, 6, 100),
    ]);
    const result = calendar(games, signals);
    assert.deepEqual(
      result.map((g) => g.id),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 20, 21, 22, 23, 24, 26, 12, 34, 30],
    );
    assert.equal(result.filter((g) => g.isHyped).length, 18);
    assert.deepEqual(calendar(games.toReversed(), signals.toReversed()), result);
  });
});
