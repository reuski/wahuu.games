import { describe, expect, it } from "bun:test";
import * as C from "./constants";
import type { IGDBGame } from "./types";
import { findReleaseInfo, selectGameLink, transformGameData } from "./utils";

const official = { url: "https://example.com", type: C.WEBSITE_TYPE_OFFICIAL };
const steam = { url: "https://steampowered.example/7", type: C.WEBSITE_TYPE_STEAM };
const release = (date: number, platform = C.PLATFORM_PC, extra: Record<string, number> = {}) => ({
  date,
  platform,
  release_region: C.REGION_WORLDWIDE,
  status: C.RELEASE_STATUS_FULL,
  ...extra,
});

describe("utils", () => {
  it("selects the earliest preferred desktop 1.0 launch and groups same-date platforms", () => {
    const releases = [
      release(50, C.PLATFORM_PC, { release_region: 5 }),
      release(40, C.PLATFORM_PC, { status: 3 }),
      release(100),
      release(100, C.PLATFORM_PLAYSTATION_5),
      release(100, C.PLATFORM_XBOX_ONE, { status: 3 }),
      release(100),
      release(200),
    ];
    expect(findReleaseInfo(releases)).toEqual({
      date: 100,
      status: C.RELEASE_STATUS_FULL,
      platformIds: [C.PLATFORM_PC, C.PLATFORM_PLAYSTATION_5],
    });
  });

  it("prefers Steam links, falls back to official and handles empty links", () => {
    expect(selectGameLink([official, steam])).toBe(steam.url);
    expect(selectGameLink([official])).toBe(official.url);
    expect(selectGameLink([])).toBeUndefined();
  });

  it("transforms media, platform badges and link priority", () => {
    const game: IGDBGame = {
      id: 7,
      name: "Game",
      screenshots: [{ url: "t_thumb/b.jpg" }],
      release_dates: [release(100), release(100, C.PLATFORM_PLAYSTATION_5), release(100, C.PLATFORM_XBOX_SERIES)],
      websites: [official, steam],
      hypes: 42,
    };
    expect(transformGameData({ ...game, cover: { url: "t_thumb/a.jpg" } })).toMatchObject({
      coverUrl: "t_cover_big/a.jpg",
      screenshotUrl: "t_screenshot_med/b.jpg",
      releaseDate: 100,
      platforms: [
        { id: C.PLATFORM_PC, name: "PC", abbreviation: "PC" },
        { id: C.PLATFORM_CONSOLE, name: "PlayStation, Xbox", abbreviation: "Console" },
      ],
      link: steam.url,
      hypes: 42,
      isHyped: false,
    });
    const ps5 = transformGameData({ ...game, release_dates: [release(100, C.PLATFORM_PLAYSTATION_5)] });
    expect(ps5.platforms).toEqual([]);
    expect(transformGameData(game).coverUrl).toBe("t_cover_big/b.jpg");
  });
});
