import {
  DESKTOP_PLATFORM_IDS,
  PLATFORM_CONSOLE,
  PLATFORM_GROUPS,
  PLATFORM_PC,
  PREFERRED_RELEASE_REGION_IDS,
  RELEASE_STATUS_FULL,
  WEBSITE_TYPE_OFFICIAL,
  WEBSITE_TYPE_STEAM,
} from "./constants";
import type { Game, IGDBGame, RelativeTimeResult, ReleaseInfo } from "./types";

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getStartOfDay(offsetDays = 0): number {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  date.setUTCHours(0, 0, 0, 0);
  return Math.floor(date.getTime() / 1000);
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
  const days = Math.floor(targetDate.getTime() / 86_400_000) - Math.floor(Date.now() / 86_400_000);
  const relativeTime =
    ["Yesterday", "Today", "Tomorrow"][days + 1] ?? (days > 0 ? `In ${days} days` : `${-days} days ago`);

  const fullDate = targetDate.toLocaleDateString("en-US", {
    timeZone: "UTC",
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

  const fullReleases = releaseDates.filter((release) => release.status === RELEASE_STATUS_FULL && release.date > 0);
  const desktop = fullReleases.filter((release) => DESKTOP_PLATFORM_IDS.includes(release.platform));
  const preferred = desktop.filter((release) => PREFERRED_RELEASE_REGION_IDS.includes(release.release_region));
  // Pick the launch before applying the window: later regional/platform rollouts aren't new PC games.
  const first = (preferred.length ? preferred : desktop).sort((a, b) => a.date - b.date)[0];
  return first && isInReleaseWindow(first.date, options) ? buildReleaseInfo(first, fullReleases) : {};
}

function getPlatformGroupIds(platformIds: number[]): number[] {
  return [
    ...new Set(
      PLATFORM_GROUPS.filter((group) => platformIds.some((id) => group.ids.includes(id))).map((group) => group.id),
    ),
  ];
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

export function selectReleasePlatforms(releaseInfo: ReleaseInfo): Game["platforms"] {
  const releasePlatformIds = releaseInfo.platformIds || [];
  const releaseGroupIds = getPlatformGroupIds(releasePlatformIds);
  const badges: Game["platforms"] = [];

  if (releaseGroupIds.includes(PLATFORM_PC)) {
    badges.push(createPlatformBadge(PLATFORM_PC, "PC", "PC"));
  }

  const consoleGroupIds = getConsoleGroupIds(releaseGroupIds);
  if (consoleGroupIds.length) {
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

export function transformGameData(game: IGDBGame): Game {
  const releaseInfo = game.calendarRelease ?? findReleaseInfo(game.release_dates);
  const releaseDate = releaseInfo.date;

  const result: Game = {
    id: game.id,
    name: game.name,
    coverUrl: generateCoverUrl(game),
    screenshotUrl: generateScreenshotUrl(game.screenshots),
    releaseDate: releaseDate ?? 0,
    platforms: selectReleasePlatforms(releaseInfo),
    genre: game.genres || [],
    gameModes: game.game_modes || [],
    perspectives: game.player_perspectives || [],
    isHyped: false,
  };

  if (game.summary != null) result.summary = game.summary;
  if (game.hypes != null) result.hypes = game.hypes;

  const link = selectGameLink(game.websites || []);
  if (link != null) result.link = link;

  return result;
}
