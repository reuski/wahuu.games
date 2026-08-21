import { describe, expect, it } from "bun:test";
import {
  GAME_STATUS_BETA,
  GAME_STATUS_EARLY_ACCESS,
  GAME_STATUS_MAP,
  GAME_STATUS_RELEASED,
  PLATFORM_CONSOLE,
  PLATFORM_PC,
  PLATFORM_PLAYSTATION_5,
  PLATFORM_XBOX_SERIES,
  REGION_EUROPE,
  REGION_NORTH_AMERICA,
  REGION_WORLDWIDE,
  RELEASE_STATUS_BETA,
  RELEASE_STATUS_EARLY_ACCESS,
  RELEASE_STATUS_RELEASED,
  WEBSITE_TYPE_OFFICIAL,
  WEBSITE_TYPE_STEAM,
} from "./constants";
import type { IGDBGame } from "./types";
import {
  findReleaseInfo,
  generateCoverUrl,
  getDateFromNow,
  getEndOfDay,
  getGameStatusInfo,
  getRelativeTime,
  getStartOfDay,
  isUpcoming,
  resolveGameStatus,
  selectGameLink,
  sleep,
  transformGameData,
} from "./utils";

describe("utils", () => {
  describe("sleep", () => {
    it("waits at least the specified milliseconds", async () => {
      const start = Date.now();
      await sleep(10);
      const end = Date.now();
      expect(end - start).toBeGreaterThanOrEqual(10);
    });
  });

  describe("getStartOfDay", () => {
    it("returns a Unix timestamp for the start of today (UTC)", () => {
      const timestamp = getStartOfDay();
      const date = new Date(timestamp * 1000);
      expect(date.getUTCHours()).toBe(0);
      expect(date.getUTCMinutes()).toBe(0);
      expect(date.getUTCSeconds()).toBe(0);
      expect(date.getUTCMilliseconds()).toBe(0);
    });

    it("applies offsetDays correctly", () => {
      const today = getStartOfDay();
      const tomorrow = getStartOfDay(1);
      expect(tomorrow - today).toBe(24 * 60 * 60);
    });
  });

  describe("getDateFromNow", () => {
    it("returns a Unix timestamp days from now", () => {
      const now = Math.floor(Date.now() / 1000);
      const fiveDays = getDateFromNow(5);
      expect(fiveDays - now).toBe(5 * 24 * 60 * 60);
    });
  });

  describe("getEndOfDay", () => {
    it("returns the end of a UTC day", () => {
      const timestamp = getEndOfDay();
      const date = new Date(timestamp * 1000);
      expect(date.getUTCHours()).toBe(23);
      expect(date.getUTCMinutes()).toBe(59);
      expect(date.getUTCSeconds()).toBe(59);
    });
  });

  describe("getRelativeTime", () => {
    it('returns "Today" for today', () => {
      const today = new Date();
      const result = getRelativeTime(today);
      expect(result.relativeTime).toBe("Today");
    });

    it('returns "Tomorrow" for tomorrow', () => {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const result = getRelativeTime(tomorrow);
      expect(result.relativeTime).toBe("Tomorrow");
    });

    it('returns "Yesterday" for yesterday', () => {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const result = getRelativeTime(yesterday);
      expect(result.relativeTime).toBe("Yesterday");
    });

    it('returns "In X days" for future dates', () => {
      const future = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
      const result = getRelativeTime(future);
      expect(result.relativeTime).toBe("In 5 days");
    });

    it('returns "X days ago" for past dates', () => {
      const past = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      const result = getRelativeTime(past);
      expect(result.relativeTime).toBe("3 days ago");
    });
  });

  describe("findReleaseInfo", () => {
    it("returns empty object for empty release_dates", () => {
      expect(findReleaseInfo()).toEqual({});
    });

    it("prefers worldwide PC release", () => {
      const releaseDates = [
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: 1234567890,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      expect(findReleaseInfo(releaseDates)).toEqual({
        date: 1234567890,
        status: RELEASE_STATUS_RELEASED,
        platformIds: [PLATFORM_PC],
      });
    });

    it("falls back to European PC release", () => {
      const releaseDates = [
        {
          platform: PLATFORM_PC,
          release_region: REGION_EUROPE,
          date: 1234567890,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      expect(findReleaseInfo(releaseDates)).toEqual({
        date: 1234567890,
        status: RELEASE_STATUS_RELEASED,
        platformIds: [PLATFORM_PC],
      });
    });

    it("accepts North American PC releases", () => {
      const releaseDates = [
        {
          platform: PLATFORM_PC,
          release_region: REGION_NORTH_AMERICA,
          date: 1234567890,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      expect(findReleaseInfo(releaseDates)).toEqual({
        date: 1234567890,
        status: RELEASE_STATUS_RELEASED,
        platformIds: [PLATFORM_PC],
      });
    });

    it("excludes console-only releases", () => {
      const releaseDates = [
        {
          platform: PLATFORM_PLAYSTATION_5,
          release_region: REGION_WORLDWIDE,
          date: 1234567890,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      expect(findReleaseInfo(releaseDates)).toEqual({});
    });

    it("groups same-date platform releases", () => {
      const releaseDates = [
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: 1234567890,
          status: RELEASE_STATUS_RELEASED,
        },
        {
          platform: PLATFORM_PLAYSTATION_5,
          release_region: REGION_WORLDWIDE,
          date: 1234567890,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      expect(findReleaseInfo(releaseDates)).toEqual({
        date: 1234567890,
        status: RELEASE_STATUS_RELEASED,
        platformIds: [PLATFORM_PC, PLATFORM_PLAYSTATION_5],
      });
    });

    it("prefers PC full releases over earlier console dates", () => {
      const now = Math.floor(Date.now() / 1000);
      const consoleDate = now + 86400;
      const pcDate = now + 2 * 86400;
      const releaseDates = [
        {
          platform: PLATFORM_PLAYSTATION_5,
          release_region: REGION_WORLDWIDE,
          date: consoleDate,
          status: RELEASE_STATUS_RELEASED,
        },
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: pcDate,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      expect(findReleaseInfo(releaseDates)).toEqual({
        date: pcDate,
        status: RELEASE_STATUS_RELEASED,
        platformIds: [PLATFORM_PC],
      });
    });

    it("ignores early access and beta release dates", () => {
      const releaseDates = [
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: 1234567890,
          status: RELEASE_STATUS_EARLY_ACCESS,
        },
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: 1234567891,
          status: RELEASE_STATUS_BETA,
        },
      ];
      expect(findReleaseInfo(releaseDates)).toEqual({});
    });

    it("returns upcoming release if available", () => {
      const now = Math.floor(Date.now() / 1000);
      const past = now - 86400;
      const future = now + 86400;
      const releaseDates = [
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: past,
          status: RELEASE_STATUS_RELEASED,
        },
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: future,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      const result = findReleaseInfo(releaseDates);
      expect(result.date).toBe(future);
      expect(result.platformIds).toEqual([PLATFORM_PC]);
    });

    it("returns most recent past release if no upcoming", () => {
      const now = Math.floor(Date.now() / 1000);
      const past1 = now - 2 * 86400;
      const past2 = now - 86400;
      const releaseDates = [
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: past1,
          status: RELEASE_STATUS_RELEASED,
        },
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: past2,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      const result = findReleaseInfo(releaseDates);
      expect(result.date).toBe(past2);
      expect(result.platformIds).toEqual([PLATFORM_PC]);
    });

    it("uses the requested release window", () => {
      const windowRelease = 1234567890;
      const laterRelease = 1234567890 + 90 * 86400;
      const releaseDates = [
        {
          platform: PLATFORM_PC,
          release_region: REGION_WORLDWIDE,
          date: windowRelease,
          status: RELEASE_STATUS_RELEASED,
        },
        {
          platform: PLATFORM_PLAYSTATION_5,
          release_region: REGION_WORLDWIDE,
          date: laterRelease,
          status: RELEASE_STATUS_RELEASED,
        },
      ];
      const result = findReleaseInfo(releaseDates, {
        startDate: windowRelease - 1,
        endDate: windowRelease + 1,
      });
      expect(result).toEqual({
        date: windowRelease,
        status: RELEASE_STATUS_RELEASED,
        platformIds: [PLATFORM_PC],
      });
    });
  });

  describe("isUpcoming", () => {
    it("returns true for future release dates", () => {
      const game: IGDBGame = {
        id: 1,
        name: "Test Game",
        release_dates: [
          {
            platform: PLATFORM_PC,
            release_region: REGION_WORLDWIDE,
            date: Math.floor(Date.now() / 1000) + 86400,
            status: RELEASE_STATUS_RELEASED,
          },
        ],
      };
      expect(isUpcoming(game)).toBe(true);
    });

    it("returns false for past release dates", () => {
      const game: IGDBGame = {
        id: 1,
        name: "Test Game",
        release_dates: [
          {
            platform: PLATFORM_PC,
            release_region: REGION_WORLDWIDE,
            date: Math.floor(Date.now() / 1000) - 86400,
            status: RELEASE_STATUS_RELEASED,
          },
        ],
      };
      expect(isUpcoming(game)).toBe(false);
    });

    it("keeps today's releases upcoming for the full day", () => {
      const game: IGDBGame = {
        id: 1,
        name: "Today Game",
        release_dates: [
          {
            platform: PLATFORM_PC,
            release_region: REGION_WORLDWIDE,
            date: getStartOfDay(),
            status: RELEASE_STATUS_RELEASED,
          },
        ],
      };
      expect(isUpcoming(game)).toBe(true);
    });
  });

  describe("selectGameLink", () => {
    it("returns Steam URL if present", () => {
      const websites = [
        { url: "https://example.com", type: WEBSITE_TYPE_OFFICIAL },
        {
          url: "https://store.steampowered.com/app/123",
          type: WEBSITE_TYPE_STEAM,
        },
      ];
      expect(selectGameLink(websites)).toBe("https://store.steampowered.com/app/123");
    });

    it("returns official URL if Steam not present", () => {
      const websites = [{ url: "https://example.com", type: WEBSITE_TYPE_OFFICIAL }];
      expect(selectGameLink(websites)).toBe("https://example.com");
    });

    it("returns undefined for empty list", () => {
      expect(selectGameLink([])).toBeUndefined();
    });
  });

  describe("generateCoverUrl", () => {
    it("returns cover URL with size replacement", () => {
      const game = {
        id: 1,
        name: "Test",
        cover: { url: "//images.igdb.com/igdb/image/upload/t_thumb/abc.jpg" },
      };
      expect(generateCoverUrl(game)).toBe("//images.igdb.com/igdb/image/upload/t_cover_big/abc.jpg");
    });

    it("falls back to first screenshot if no cover", () => {
      const game = {
        id: 1,
        name: "Test",
        screenshots: [{ url: "//images.igdb.com/igdb/image/upload/t_thumb/def.jpg" }],
      };
      expect(generateCoverUrl(game)).toBe("//images.igdb.com/igdb/image/upload/t_cover_big/def.jpg");
    });

    it("returns null if no cover or screenshots", () => {
      const game = { id: 1, name: "Test" };
      expect(generateCoverUrl(game)).toBeNull();
    });
  });

  describe("getGameStatusInfo", () => {
    it("returns null for released status", () => {
      expect(getGameStatusInfo(GAME_STATUS_RELEASED)).toBeNull();
    });

    it("returns mapped info for known status", () => {
      const status = GAME_STATUS_BETA;
      expect(getGameStatusInfo(status)).toBe(GAME_STATUS_MAP[status] ?? null);
    });

    it("returns null for unknown status", () => {
      expect(getGameStatusInfo(999)).toBeNull();
    });
  });

  describe("resolveGameStatus", () => {
    it("does not surface prerelease game status for full releases", () => {
      expect(resolveGameStatus(GAME_STATUS_BETA, RELEASE_STATUS_RELEASED)).toBeUndefined();
    });

    it("returns early‑access from release status", () => {
      expect(resolveGameStatus(GAME_STATUS_RELEASED, RELEASE_STATUS_EARLY_ACCESS)).toBe(GAME_STATUS_EARLY_ACCESS);
    });

    it("returns beta from release status", () => {
      expect(resolveGameStatus(GAME_STATUS_RELEASED, RELEASE_STATUS_BETA)).toBe(GAME_STATUS_BETA);
    });

    it("returns undefined otherwise", () => {
      expect(resolveGameStatus(GAME_STATUS_RELEASED, RELEASE_STATUS_RELEASED)).toBeUndefined();
    });
  });

  describe("transformGameData", () => {
    it("transforms an IGDB game into the expected shape", () => {
      const game: IGDBGame = {
        id: 123,
        name: "Test Game",
        cover: { url: "//images.igdb.com/igdb/image/upload/t_thumb/abc.jpg" },
        screenshots: [{ url: "//images.igdb.com/igdb/image/upload/t_thumb/def.jpg" }],
        platforms: [{ id: PLATFORM_PC, name: "PC", abbreviation: "PC" }],
        release_dates: [
          {
            platform: PLATFORM_PC,
            release_region: REGION_WORLDWIDE,
            date: 1234567890,
            status: RELEASE_STATUS_RELEASED,
          },
        ],
        summary: "A test game",
        genres: [
          { id: 1, name: "Action" },
          { id: 2, name: "Adventure" },
        ],
        game_modes: [{ id: 3, name: "Single player" }],
        player_perspectives: [{ id: 4, name: "First person" }],
        websites: [
          {
            url: "https://store.steampowered.com/app/123",
            type: WEBSITE_TYPE_STEAM,
          },
        ],
        hypes: 42,
        game_status: GAME_STATUS_RELEASED,
        popScore: 75,
      };

      const result = transformGameData(game, true);
      expect(result.id).toBe(123);
      expect(result.name).toBe("Test Game");
      expect(result.coverUrl).toBe("//images.igdb.com/igdb/image/upload/t_cover_big/abc.jpg");
      expect(result.screenshotUrl).toBe("//images.igdb.com/igdb/image/upload/t_screenshot_med/def.jpg");
      expect(result.releaseDate).toBe(1234567890);
      expect(result.platforms).toEqual([{ id: PLATFORM_PC, name: "PC", abbreviation: "PC" }]);
      expect(result.summary).toBe("A test game");
      expect(result.genre).toEqual([
        { id: 1, name: "Action" },
        { id: 2, name: "Adventure" },
      ]);
      expect(result.gameModes).toEqual([{ id: 3, name: "Single player" }]);
      expect(result.perspectives).toEqual([{ id: 4, name: "First person" }]);
      expect(result.link).toBe("https://store.steampowered.com/app/123");
      expect(result.hypes).toBe(42);
      expect(result.isHyped).toBe(true);
      expect(result.gameStatus).toBeUndefined();
      expect(result.popScore).toBe(75);
    });

    it("only exposes popScore for hyped games", () => {
      const game: IGDBGame = {
        id: 123,
        name: "Unhyped Game",
        cover: { url: "//images.igdb.com/igdb/image/upload/t_thumb/abc.jpg" },
        release_dates: [
          {
            platform: PLATFORM_PC,
            release_region: REGION_WORLDWIDE,
            date: 1234567890,
            status: RELEASE_STATUS_RELEASED,
          },
        ],
        popScore: 42,
      };

      const result = transformGameData(game);
      expect(result.popScore).toBeUndefined();
      expect(result.isHyped).toBe(false);
    });

    it("yields no platform badges for console-only games", () => {
      const game: IGDBGame = {
        id: 456,
        name: "Console Exclusive Game",
        cover: { url: "//images.igdb.com/igdb/image/upload/t_thumb/abc.jpg" },
        platforms: [{ id: PLATFORM_PLAYSTATION_5, name: "PlayStation 5", abbreviation: "PS5" }],
        release_dates: [
          {
            platform: PLATFORM_PLAYSTATION_5,
            release_region: REGION_WORLDWIDE,
            date: 1234567890,
            status: RELEASE_STATUS_RELEASED,
          },
        ],
      };

      const result = transformGameData(game);
      expect(result.platforms).toEqual([]);
    });

    it("uses consolidated platform badges for multi-platform releases", () => {
      const game: IGDBGame = {
        id: 789,
        name: "Multi-platform Game",
        cover: { url: "//images.igdb.com/igdb/image/upload/t_thumb/abc.jpg" },
        platforms: [
          { id: PLATFORM_PC, name: "PC", abbreviation: "PC" },
          { id: PLATFORM_PLAYSTATION_5, name: "PlayStation 5", abbreviation: "PS5" },
          { id: PLATFORM_XBOX_SERIES, name: "Xbox Series X|S", abbreviation: "XSX" },
        ],
        release_dates: [
          {
            platform: PLATFORM_PC,
            release_region: REGION_WORLDWIDE,
            date: 1234567890,
            status: RELEASE_STATUS_RELEASED,
          },
          {
            platform: PLATFORM_PLAYSTATION_5,
            release_region: REGION_WORLDWIDE,
            date: 1234567890,
            status: RELEASE_STATUS_RELEASED,
          },
          {
            platform: PLATFORM_XBOX_SERIES,
            release_region: REGION_WORLDWIDE,
            date: 1234567890,
            status: RELEASE_STATUS_RELEASED,
          },
        ],
      };

      const result = transformGameData(game);
      expect(result.platforms).toEqual([
        { id: PLATFORM_PC, name: "PC", abbreviation: "PC" },
        { id: PLATFORM_CONSOLE, name: "PlayStation, Xbox", abbreviation: "Console" },
      ]);
    });
  });
});
