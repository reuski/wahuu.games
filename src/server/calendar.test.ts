import { describe, expect, it } from "bun:test";
import { calendarCandidates, getCalendarWindow, type PopularityPrimitive, rankCalendar } from "./calendar";
import * as C from "./constants";
import type { IGDBGame } from "./types";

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

describe("PC calendar", () => {
  it("uses UTC windows through month end or fourteen days across year-end", () => {
    expect(getCalendarWindow(new Date("2026-12-01T23:59:59Z"))).toEqual({
      today: epoch("2026-12-01"),
      startDate: epoch("2026-11-24"),
      endDate: epoch("2026-12-31T23:59:59Z"),
      otherEnd: epoch("2026-12-08T23:59:59Z"),
    });
    expect(getCalendarWindow(new Date("2026-12-31T23:59:59Z")).endDate).toBe(epoch("2027-01-14T23:59:59Z"));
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
    expect(candidates.map((g) => [g.id, g.calendarRelease?.date])).toEqual([
      [5, release(2).date],
      [8, release(2).date],
    ]);
  });

  it("isolates upcoming anticipation from released signals without redistributing weights", () => {
    for (const weights of [C.UPCOMING_WEIGHTS, C.RELEASED_WEIGHTS]) {
      expect(Object.values(weights).reduce((sum, w) => sum + w, 0)).toBeCloseTo(1);
    }
    const result = calendar(
      [game(1, 0, { hypes: 10 }), game(2, 1), game(3, -1), game(4, 2)],
      [signal(1, 10, 0.02), signal(2, 5, 5000), signal(3, 5, 5000), signal(3, 6, 300), signal(3, 10, 1e6)],
    );
    expect(result.map((g) => g.id)).toEqual([1, 3, 2, 4]);
    expect(result[0]?.popScore).toBeCloseTo(0.8 * (0.34 + 0.34));
    expect(result[1]?.popScore).toBeCloseTo(0.8 * (0.3 + 0.24));
    expect(result[2]?.popScore).toBeUndefined();
  });

  it("fills sparse groups with positive scores only", () => {
    const result = calendar([game(1, 0, { hypes: 1 }), game(2, 1), game(3, -1), game(4, -2, { rating_count: 1 })]);
    expect(result[0]?.popScore).toBeCloseTo(0.34 / 3.5);
    expect(result.map((g) => [g.id, g.isHyped])).toEqual([
      [1, true],
      [4, true],
      [2, false],
    ]);
  });

  it("takes 8 upcoming and 4 recent, then orders the next week by UTC day and hype", () => {
    const upcoming = Array.from({ length: 9 }, (_, i) => game(i + 1, i === 8 ? 14 : 0));
    const recent = Array.from({ length: 5 }, (_, i) => game(20 + i, i === 4 ? -7 : -1));
    const later = game(34, 7, { release_dates: [{ ...release(7), date: window.otherEnd }], hypes: 2 });
    const games = [...upcoming, ...recent, later, game(30, 7), game(31, 8), game(32, 15), game(33, -8)];
    const signals = games.flatMap((g) => [
      signal(g.id, 10, g.id === 9 ? 200 : g.id < 10 ? 100 : 0),
      signal(g.id, 5, g.id === 24 ? 200 : 100),
      signal(g.id, 6, 100),
    ]);
    const result = calendar(games, signals);
    expect(result.map((g) => g.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 9, 20, 21, 22, 24, 8, 34, 30]);
    expect(result.filter((g) => g.isHyped)).toHaveLength(12);
    expect(calendar(games.toReversed(), signals.toReversed())).toEqual(result);
  });
});
