import {
  CONSOLE_GROUPS,
  DESKTOP_PLATFORM_IDS,
  PLATFORM_CONSOLE,
  PLATFORM_PC,
  PREFERRED_RELEASE_REGION_IDS,
  RELEASE_STATUS_FULL,
  WEBSITE_TYPE_OFFICIAL,
  WEBSITE_TYPE_STEAM,
} from "./constants.ts";
import type { Game, IGDBGame, ReleaseInfo } from "./types.ts";

export function findReleaseInfo(
  releaseDates: IGDBGame["release_dates"] = [],
  { startDate = 0, endDate = Infinity }: { startDate?: number; endDate?: number } = {},
): ReleaseInfo {
  const fullReleases = releaseDates.filter((release) => release.status === RELEASE_STATUS_FULL && release.date > 0);
  const desktop = fullReleases.filter((release) => DESKTOP_PLATFORM_IDS.includes(release.platform));
  const preferred = desktop.filter((release) => PREFERRED_RELEASE_REGION_IDS.includes(release.release_region));
  const first = (preferred.length ? preferred : desktop).sort((a, b) => a.date - b.date)[0];
  if (!first || first.date < startDate || first.date > endDate) return {};

  const platforms = fullReleases.filter((release) => release.date === first.date).map((release) => release.platform);
  return { date: first.date, status: first.status, platformIds: [...new Set(platforms)] };
}

function selectReleasePlatforms({ platformIds = [] }: ReleaseInfo): Game["platforms"] {
  const badges: Game["platforms"] = [];
  if (platformIds.some((id) => DESKTOP_PLATFORM_IDS.includes(id))) {
    badges.push({ id: PLATFORM_PC, name: "PC", abbreviation: "PC" });
  }
  const consoles = CONSOLE_GROUPS.filter((group) => group.ids.some((id) => platformIds.includes(id)));
  if (consoles.length) {
    badges.push({
      id: PLATFORM_CONSOLE,
      name: consoles.map((group) => group.name).join(", "),
      abbreviation: "Console",
    });
  }
  return badges;
}

export function selectGameLink(websites: IGDBGame["websites"] = []) {
  return (
    websites.find((site) => site.type === WEBSITE_TYPE_STEAM)?.url ??
    websites.find((site) => site.type === WEBSITE_TYPE_OFFICIAL)?.url
  );
}

export function transformGameData(game: IGDBGame): Game {
  const releaseInfo = game.calendarRelease ?? findReleaseInfo(game.release_dates);
  const screenshot = game.screenshots?.[0]?.url;

  const result: Game = {
    id: game.id,
    name: game.name,
    coverUrl: (game.cover?.url ?? screenshot)?.replace("t_thumb", "t_cover_big") ?? null,
    screenshotUrl: screenshot?.replace("t_thumb", "t_screenshot_med") ?? null,
    releaseDate: releaseInfo.date ?? 0,
    platforms: selectReleasePlatforms(releaseInfo),
    genre: game.genres || [],
    gameModes: game.game_modes || [],
    perspectives: game.player_perspectives || [],
    isHyped: false,
  };

  if (game.summary != null) result.summary = game.summary;
  if (game.hypes != null) result.hypes = game.hypes;

  const link = selectGameLink(game.websites);
  if (link != null) result.link = link;

  return result;
}
