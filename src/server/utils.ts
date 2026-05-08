import {
  DESKTOP_PLATFORM_IDS,
  GAME_STATUS_BETA,
  GAME_STATUS_EARLY_ACCESS,
  GAME_STATUS_MAP,
  GAME_STATUS_RELEASED,
  PLATFORM_CONSOLE,
  PLATFORM_GROUPS,
  PLATFORM_PC,
  PLATFORM_PLAYSTATION_4,
  PLATFORM_PLAYSTATION_5,
  PLATFORM_SWITCH,
  PLATFORM_XBOX_ONE,
  PLATFORM_XBOX_SERIES,
  PREFERRED_RELEASE_REGION_IDS,
  RELEASE_STATUS_BETA,
  RELEASE_STATUS_EARLY_ACCESS,
  RELEASE_STATUS_FULL,
  VISIBLE_RELEASE_STATUS_IDS,
  WEBSITE_TYPE_OFFICIAL,
  WEBSITE_TYPE_STEAM,
} from "./constants";
import type { Game, GameStatusInfo, IGDBGame, RelativeTimeResult, ReleaseInfo } from "./types";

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

interface ReleaseInfoOptions {
  startDate?: number;
  endDate?: number;
}

function isInReleaseWindow(releaseDate: number, options: ReleaseInfoOptions): boolean {
  if (options.startDate != null && releaseDate < options.startDate) return false;
  if (options.endDate != null && releaseDate > options.endDate) return false;
  return true;
}

function getUniquePlatformIds(releases: NonNullable<IGDBGame["release_dates"]>): number[] {
  return [...new Set(releases.map((release) => release.platform))];
}

function buildReleaseInfo(
  selectedRelease: NonNullable<IGDBGame["release_dates"]>[number],
  releases: NonNullable<IGDBGame["release_dates"]>,
): ReleaseInfo {
  const sameDateReleases = releases.filter(
    (release) => release.date === selectedRelease.date && release.status === selectedRelease.status,
  );

  return {
    date: selectedRelease.date,
    status: selectedRelease.status,
    platformIds: getUniquePlatformIds(sameDateReleases),
  };
}

export function findReleaseInfo(
  releaseDates?: IGDBGame["release_dates"],
  options: ReleaseInfoOptions = {},
): ReleaseInfo {
  if (!releaseDates?.length) return {};

  const fullReleases = releaseDates.filter(
    (release) => VISIBLE_RELEASE_STATUS_IDS.includes(release.status) && isInReleaseWindow(release.date, options),
  );

  if (!fullReleases.length) return {};

  const preferredRegionalReleases = fullReleases.filter((release) =>
    PREFERRED_RELEASE_REGION_IDS.includes(release.release_region),
  );
  const qualifying = preferredRegionalReleases.length ? preferredRegionalReleases : fullReleases;
  const desktopReleases = qualifying.filter((release) => DESKTOP_PLATFORM_IDS.includes(release.platform));
  const preferredPlatformReleases = desktopReleases.length ? desktopReleases : qualifying;

  const now = getStartOfDay();
  const upcoming = preferredPlatformReleases.filter((release) => release.date >= now).sort((a, b) => a.date - b.date);
  const selectedRelease = upcoming[0] ?? preferredPlatformReleases.sort((a, b) => b.date - a.date)[0];

  return selectedRelease ? buildReleaseInfo(selectedRelease, qualifying) : {};
}

export function isUpcoming(game: IGDBGame): boolean {
  const releaseDate = game.calendarRelease?.date ?? findReleaseInfo(game.release_dates).date;
  return !!(releaseDate && releaseDate >= getStartOfDay());
}

function getPlatformGroupIds(platformIds: number[]): number[] {
  return [
    ...new Set(
      PLATFORM_GROUPS.filter((group) => platformIds.some((id) => group.ids.includes(id))).map((group) => group.id),
    ),
  ];
}

function getGamePlatformIds(game: IGDBGame): number[] {
  const platformIds = game.platforms?.map((platform) => platform.id) || [];
  return platformIds.length ? platformIds : getUniquePlatformIds(game.release_dates || []);
}

function getConsoleGroupIds(groupIds: number[]): number[] {
  return groupIds.filter((id) => id !== PLATFORM_PC);
}

function createPlatformBadge(id: number, name: string, abbreviation: string): Game["platforms"][number] {
  return { id, name, abbreviation };
}

function getConsoleTitle(consoleGroupIds: number[]): string {
  return PLATFORM_GROUPS.filter((group) => consoleGroupIds.includes(group.id))
    .map((group) => group.name)
    .join(", ");
}

function createExclusiveConsoleBadge(platformIds: number[], consoleGroupId: number): Game["platforms"][number] {
  if (consoleGroupId === PLATFORM_PLAYSTATION_5) {
    if (platformIds.includes(PLATFORM_PLAYSTATION_5) && !platformIds.includes(PLATFORM_PLAYSTATION_4)) {
      return createPlatformBadge(PLATFORM_PLAYSTATION_5, "PlayStation 5", "PS5");
    }
    if (platformIds.includes(PLATFORM_PLAYSTATION_4) && !platformIds.includes(PLATFORM_PLAYSTATION_5)) {
      return createPlatformBadge(PLATFORM_PLAYSTATION_4, "PlayStation 4", "PS4");
    }
    return createPlatformBadge(PLATFORM_PLAYSTATION_5, "PlayStation", "PS");
  }

  if (consoleGroupId === PLATFORM_XBOX_SERIES) {
    if (platformIds.includes(PLATFORM_XBOX_SERIES) && !platformIds.includes(PLATFORM_XBOX_ONE)) {
      return createPlatformBadge(PLATFORM_XBOX_SERIES, "Xbox Series X|S", "XSX");
    }
    if (platformIds.includes(PLATFORM_XBOX_ONE) && !platformIds.includes(PLATFORM_XBOX_SERIES)) {
      return createPlatformBadge(PLATFORM_XBOX_ONE, "Xbox One", "XONE");
    }
    return createPlatformBadge(PLATFORM_XBOX_SERIES, "Xbox", "Xbox");
  }

  return createPlatformBadge(PLATFORM_SWITCH, "Nintendo Switch", "Switch");
}

export function selectReleasePlatforms(game: IGDBGame, releaseInfo: ReleaseInfo): Game["platforms"] {
  const releasePlatformIds = releaseInfo.platformIds || [];
  const releaseGroupIds = getPlatformGroupIds(releasePlatformIds);
  const badges: Game["platforms"] = [];

  if (releaseGroupIds.includes(PLATFORM_PC)) {
    badges.push(createPlatformBadge(PLATFORM_PC, "PC", "PC"));
  }

  const consoleGroupIds = getConsoleGroupIds(releaseGroupIds);
  if (!consoleGroupIds.length) return badges;

  const gameGroupIds = getPlatformGroupIds(getGamePlatformIds(game));
  const isConsoleExclusive = !gameGroupIds.includes(PLATFORM_PC) && getConsoleGroupIds(gameGroupIds).length === 1;

  if (isConsoleExclusive && consoleGroupIds.length === 1) {
    badges.push(createExclusiveConsoleBadge(releasePlatformIds, consoleGroupIds[0] || PLATFORM_CONSOLE));
  } else {
    badges.push(createPlatformBadge(PLATFORM_CONSOLE, getConsoleTitle(consoleGroupIds), "Console"));
  }

  return badges;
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
  const releaseInfo = game.calendarRelease ?? findReleaseInfo(game.release_dates);
  const { date: releaseDate, status: releaseStatus } = releaseInfo;

  const result: Game = {
    id: game.id,
    name: game.name,
    coverUrl: generateCoverUrl(game),
    screenshotUrl: generateScreenshotUrl(game.screenshots),
    releaseDate: releaseDate ?? 0,
    platforms: selectReleasePlatforms(game, releaseInfo),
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
