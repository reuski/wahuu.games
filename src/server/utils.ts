import {
  GAME_STATUS_BETA,
  GAME_STATUS_EARLY_ACCESS,
  GAME_STATUS_MAP,
  GAME_STATUS_RELEASED,
  PLATFORM_PC,
  PREFERRED_RELEASE_REGION_IDS,
  RELEASE_STATUS_BETA,
  RELEASE_STATUS_EARLY_ACCESS,
  RELEASE_STATUS_FULL,
  VISIBLE_RELEASE_STATUS_IDS,
  WEBSITE_TYPE_OFFICIAL,
  WEBSITE_TYPE_STEAM,
} from "./constants";
import type { Game, GameStatusInfo, IGDBGame, RelativeTimeResult } from "./types";

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getStartOfDay(offsetDays = 0): number {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  date.setUTCHours(0, 0, 0, 0);
  return Math.floor(date.getTime() / 1000);
}

export function getDateFromNow(days: number): number {
  return Math.floor((Date.now() + days * 24 * 60 * 60 * 1000) / 1000);
}

export function getEndOfDay(offsetDays = 0): number {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  date.setUTCHours(23, 59, 59, 999);
  return Math.floor(date.getTime() / 1000);
}

export function getEndOfMonth(): number {
  const now = new Date();
  return Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59) / 1000);
}

export function getRelativeTime(date: string | Date | number): RelativeTimeResult {
  const targetDate = new Date(date);
  const now = new Date();
  const diffMs = targetDate.getTime() - now.getTime();
  const isFuture = diffMs > 0;

  const startOfToday = new Date(getStartOfDay() * 1000);
  const startOfTomorrow = new Date(getStartOfDay(1) * 1000);
  const startOfYesterday = new Date(getStartOfDay(-1) * 1000);

  let relativeTime = "";

  if (targetDate >= startOfToday && targetDate < startOfTomorrow) {
    relativeTime = "Today";
  } else if (targetDate >= startOfTomorrow && targetDate < new Date(getStartOfDay(2) * 1000)) {
    relativeTime = "Tomorrow";
  } else if (targetDate >= startOfYesterday && targetDate < startOfToday) {
    relativeTime = "Yesterday";
  } else if (isFuture) {
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    relativeTime = `In ${diffDays} day${diffDays === 1 ? "" : "s"}`;
  } else {
    const diffDays = Math.floor(-diffMs / (1000 * 60 * 60 * 24));
    relativeTime = `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
  }

  const fullDate = targetDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return { relativeTime, fullDate };
}

export function findReleaseInfo(releaseDates?: IGDBGame["release_dates"]): {
  date?: number;
  status?: number;
} {
  if (!releaseDates?.length) return {};

  const fullPcReleases = releaseDates.filter(
    (d) => VISIBLE_RELEASE_STATUS_IDS.includes(d.status) && d.platform === PLATFORM_PC,
  );

  if (!fullPcReleases.length) return {};

  const preferredRegionalReleases = fullPcReleases.filter((d) =>
    PREFERRED_RELEASE_REGION_IDS.includes(d.release_region),
  );
  const qualifying = preferredRegionalReleases.length ? preferredRegionalReleases : fullPcReleases;

  const now = getStartOfDay();
  const upcoming = qualifying.filter((d) => d.date >= now).sort((a, b) => a.date - b.date);

  if (upcoming.length) {
    const first = upcoming[0];
    if (first) return { date: first.date, status: first.status };
  }

  const latest = qualifying.sort((a, b) => b.date - a.date)[0];
  if (latest) return { date: latest.date, status: latest.status };

  return {};
}

export function isUpcoming(game: IGDBGame): boolean {
  const { date: releaseDate } = findReleaseInfo(game.release_dates);
  return !!(releaseDate && releaseDate >= getStartOfDay());
}

export function selectGameLink(websites: { url: string; type: number }[]): string | undefined {
  if (!websites?.length) return undefined;

  const steam = websites.find((w) => w.type === WEBSITE_TYPE_STEAM);
  if (steam) return steam.url;

  const official = websites.find((w) => w.type === WEBSITE_TYPE_OFFICIAL);
  return official?.url;
}

export function generateCoverUrl(game: {
  cover?: { url: string };
  screenshots?: { url: string }[];
  name: string;
  id: number;
}): string | null {
  if (game.cover?.url) {
    return game.cover.url.replace("t_thumb", "t_cover_big");
  }

  if (game.screenshots?.[0]?.url) {
    return game.screenshots[0].url.replace("t_thumb", "t_cover_big");
  }

  return null;
}

export function generateScreenshotUrl(screenshots?: { url: string }[]): string | null {
  if (screenshots?.[0]?.url) {
    return screenshots[0].url.replace("t_thumb", "t_screenshot_med");
  }
  return null;
}

export function getGameStatusInfo(status?: number | null): GameStatusInfo | null {
  if (status === undefined || status === null || status === GAME_STATUS_RELEASED) return null;
  return GAME_STATUS_MAP[status] || null;
}

export function resolveGameStatus(gameStatus?: number | null, releaseStatus?: number): number | undefined {
  if (releaseStatus === RELEASE_STATUS_FULL) return undefined;
  if (gameStatus != null && gameStatus !== GAME_STATUS_RELEASED) return gameStatus;

  if (releaseStatus === RELEASE_STATUS_EARLY_ACCESS) return GAME_STATUS_EARLY_ACCESS;
  if (releaseStatus === RELEASE_STATUS_BETA) return GAME_STATUS_BETA;

  return undefined;
}

export function transformGameData(game: IGDBGame, isHyped: boolean = false): Game {
  const { date: releaseDate, status: releaseStatus } = findReleaseInfo(game.release_dates);

  const result: Game = {
    id: game.id,
    name: game.name,
    coverUrl: generateCoverUrl(game),
    screenshotUrl: generateScreenshotUrl(game.screenshots),
    releaseDate: releaseDate ?? 0,
    genre: game.genres || [],
    gameModes: game.game_modes || [],
    perspectives: game.player_perspectives || [],
    isHyped,
  };

  if (game.summary != null) result.summary = game.summary;
  if (game.hypes != null) result.hypes = game.hypes;
  if (game.popScore != null) result.popScore = game.popScore;

  const link = selectGameLink(game.websites || []);
  if (link != null) result.link = link;

  const gameStatus = resolveGameStatus(game.game_status, releaseStatus);
  if (gameStatus != null) result.gameStatus = gameStatus;

  return result;
}
