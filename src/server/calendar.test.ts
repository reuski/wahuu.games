import { afterEach, describe, expect, it, setSystemTime } from "bun:test";
import { calendarCandidates, getCalendarWindow, type PopularityPrimitive, rankCalendar } from "./calendar";
import {
  GAME_STATUS_EARLY_ACCESS,
  PLATFORM_PC,
  PLATFORM_PLAYSTATION_5,
  REGION_WORLDWIDE,
  RELEASE_STATUS_FULL,
  RELEASED_WEIGHTS,
  UPCOMING_WEIGHTS,
} from "./constants";
import type { IGDBGame } from "./types";

const day = 86400;
const epoch = (date: string) => Date.parse(date) / 1000;
const window = {
  today: epoch("2026-05-28"),
  startDate: epoch("2026-05-21"),
  endDate: epoch("2026-06-11T23:59:59Z"),
  otherEnd: epoch("2026-06-04T23:59:59Z"),
};
const release = (offset: number, platform = PLATFORM_PC, status = RELEASE_STATUS_FULL) => ({
  date: window.today + offset * day,
  date_format: 0, // IGDB YYYYMMDD rows can omit the day component (d).
  platform,
  status,
  release_region: REGION_WORLDWIDE,
});
const game = (id: number, offset: number, extra: Partial<IGDBGame> = {}): IGDBGame => ({
  id,
  name: `Game ${id}`,
  cover: { url: "cover.jpg" },
  release_dates: [release(offset)],
  ...extra,
});
const signal = (id: number, type: number, value: number): PopularityPrimitive => ({
  game_id: id,
  popularity_type: type,
  value,
});
const calendar = (games: IGDBGame[], signals: PopularityPrimitive[] = []) =>
  rankCalendar(calendarCandidates(games, window), signals, window);

describe("PC calendar", () => {
  afterEach(() => setSystemTime());
  it("covers the rest of the UTC month or a full fortnight across year-end", () => {
    setSystemTime(new Date("2026-12-01T23:59:59Z"));
    expect(getCalendarWindow().endDate).toBe(epoch("2026-12-31T23:59:59Z"));
    setSystemTime(new Date("2026-12-31T23:59:59Z"));
    expect(getCalendarWindow().endDate).toBe(epoch("2027-01-14T23:59:59Z"));
  });

  it("requires a dated desktop 1.0 launch, not a console date, regional rerun or early-access listing", () => {
    const candidates = calendarCandidates(
      [
        game(1, 0, { release_dates: [release(0, PLATFORM_PLAYSTATION_5), release(2, PLATFORM_PC, 3)] }),
        game(2, 0, { game_status: GAME_STATUS_EARLY_ACCESS }),
        game(3, 0, { release_dates: [release(-30), release(2)] }),
        game(4, 0, {
          release_dates: [
            {
              date: window.today,
              status: RELEASE_STATUS_FULL,
              platform: PLATFORM_PC,
              release_region: REGION_WORLDWIDE,
            },
          ],
        }),
        game(5, 0, {
          release_dates: [
            release(-30, PLATFORM_PC, 3),
            release(-1, PLATFORM_PLAYSTATION_5),
            { ...release(2), release_region: 5 },
          ],
        }),
      ],
      window,
    );
    expect(candidates.map((g) => [g.id, g.calendarRelease?.date])).toEqual([[5, release(2).date]]);
  });

  it("uses only YYYYMMDD rows even when less precise dates have timestamps", () => {
    const coarse = [1, 2, 3, 4, 5, 6, 7].map((date_format) => ({ ...release(0), date_format }));
    const candidates = calendarCandidates(
      [game(1, 0, { release_dates: coarse }), game(2, 0, { release_dates: [...coarse, release(2)] })],
      window,
    );
    expect(candidates.map((g) => [g.id, g.calendarRelease?.date])).toEqual([[2, release(2).date]]);
  });

  it("scores anticipation separately from reviews and play, without redistributing missing weights", () => {
    for (const weights of [UPCOMING_WEIGHTS, RELEASED_WEIGHTS]) {
      expect(Object.values(weights).reduce((sum, w) => sum + w, 0)).toBeCloseTo(1);
    }
    const games = [game(1, 0, { hypes: 10 }), game(2, 1), game(3, -1), game(4, 2)];
    const result = calendar(games, [
      signal(1, 10, 0.02),
      signal(2, 5, 5000),
      signal(3, 5, 5000),
      signal(3, 6, 300),
      signal(3, 10, 1e6),
    ]);
    // Each positive value is its cohort's P90, worth 80% of its weight.
    expect(result.map((g) => g.id)).toEqual([1, 3, 2, 4]);
    expect(result[0]?.popScore).toBeCloseTo(0.8 * (0.34 + 0.34));
    expect(result[1]?.popScore).toBeCloseTo(0.8 * (0.3 + 0.24));
    expect(result[2]?.popScore).toBeUndefined();
    expect(result[3]?.isHyped).toBe(false);
  });

  it("can highlight a non-Steam launch on direct interest without promoting one isolated follow", () => {
    const picks = (hypes: number) => calendar([game(1, 0, { hypes })])[0]?.isHyped;
    expect(picks(100)).toBe(true);
    expect(picks(1)).toBe(false);
  });

  it("reserves four recent slots by released score even when none reaches the anticipation cutoff", () => {
    const upcoming = Array.from({ length: 8 }, (_, i) => game(i + 1, 1, { hypes: 100 }));
    const recent = Array.from({ length: 6 }, (_, i) => game(i + 20, -1));
    // Only IGDB playing is reported this week: even the leader earns less than its 0.18 weight.
    const signals = [1, 2, 3, 4, 5].map((players, i) => signal(i + 20, 3, players));
    const picks = calendar([...upcoming, ...recent], signals).filter((g) => g.isHyped);
    expect(picks.map((g) => g.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 24, 23, 22, 21]);
    // With fewer than four measured releases, don't fill the remaining slots with unscored titles.
    expect(calendar(recent, [signal(24, 6, 10)]).map((g) => g.id)).toEqual([24]);
  });

  it("interpolates the nonzero P90 and keeps outliers distinct and bounded", () => {
    const games = [game(1, 0), game(2, 0), game(3, 0)];
    const result = calendar(games, [signal(1, 10, 0.001), signal(2, 10, 0.011)]);
    expect(result.map((g) => g.id)).toEqual([2, 1, 3]);
    expect(result[0]?.popScore).toBeCloseTo((0.34 * 0.011) / (0.011 + 0.01 / 4));
    expect(result[1]?.popScore).toBeCloseTo((0.34 * 0.001) / (0.001 + 0.01 / 4));
    expect(result[1]?.isHyped).toBe(false);
  });

  it("selects by score before date, caps each group, breaks ties consistently and never duplicates picks", () => {
    const upcoming = Array.from({ length: 9 }, (_, i) => game(i + 1, i === 8 ? 14 : 0));
    const recent = Array.from({ length: 5 }, (_, i) => game(20 + i, i === 4 ? -7 : -1));
    const games = [...upcoming, ...recent, game(30, 7), game(31, 8), game(32, 15), game(33, -8)];
    const signals = games.flatMap((g) => [
      signal(g.id, 10, g.id === 9 ? 200 : g.id < 10 ? 100 : 0),
      signal(g.id, 5, g.id === 24 ? 200 : 100),
      signal(g.id, 6, 100),
    ]);
    const result = calendar(games, signals);
    expect(result.map((g) => g.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 9, 20, 21, 22, 24, 8, 30]);
    expect(result.filter((g) => g.isHyped)).toHaveLength(12);
    expect(calendar(games.toReversed(), signals.toReversed())).toEqual(result);
  });
});
