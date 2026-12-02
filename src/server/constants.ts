export const IGDB_API_URL = "https://api.igdb.com/v4";
export const IGDB_PAGE_LIMIT = 500;
export const IGDB_MAX_RETRIES = 6;
export const IGDB_INITIAL_BACKOFF_MS = 500;
export const IGDB_REQUEST_INTERVAL_MS = 250;

export const IGDB_GAME_FIELDS = [
  "id",
  "name",
  "cover.url",
  "screenshots.url",
  "release_dates.date",
  "release_dates.date_format",
  "release_dates.platform",
  "release_dates.release_region",
  "release_dates.status",
  "summary",
  "genres.id",
  "genres.name",
  "game_modes.id",
  "game_modes.name",
  "player_perspectives.id",
  "player_perspectives.name",
  "hypes",
  "rating_count",
  "total_rating_count",
  "aggregated_rating_count",
  "websites.url",
  "websites.type",
  "game_status",
];

export const BACKGROUND_UPDATE_INTERVAL = "0 */2 * * *";

export const PLATFORM_LINUX = 3;
export const PLATFORM_CONSOLE = -1;
export const PLATFORM_PC = 6;
export const PLATFORM_MAC = 14;
export const PLATFORM_PLAYSTATION_4 = 48;
export const PLATFORM_XBOX_ONE = 49;
export const PLATFORM_SWITCH = 130;
export const PLATFORM_PLAYSTATION_5 = 167;
export const PLATFORM_XBOX_SERIES = 169;

export const DESKTOP_PLATFORM_IDS = [PLATFORM_PC, PLATFORM_MAC, PLATFORM_LINUX];
export const PLAYSTATION_PLATFORM_IDS = [PLATFORM_PLAYSTATION_5, PLATFORM_PLAYSTATION_4];
export const XBOX_PLATFORM_IDS = [PLATFORM_XBOX_SERIES, PLATFORM_XBOX_ONE];
export const SWITCH_PLATFORM_IDS = [PLATFORM_SWITCH];

export const PLATFORM_GROUPS = [
  { id: PLATFORM_PC, ids: DESKTOP_PLATFORM_IDS, name: "PC", abbreviation: "PC", kind: "desktop" },
  {
    id: PLATFORM_PLAYSTATION_5,
    ids: PLAYSTATION_PLATFORM_IDS,
    name: "PlayStation",
    abbreviation: "PS",
    kind: "console",
  },
  { id: PLATFORM_XBOX_SERIES, ids: XBOX_PLATFORM_IDS, name: "Xbox", abbreviation: "Xbox", kind: "console" },
  { id: PLATFORM_SWITCH, ids: SWITCH_PLATFORM_IDS, name: "Nintendo Switch", abbreviation: "Switch", kind: "console" },
] as const;

export const RELEASE_STATUS_FULL = 6;

// IGDB release_dates.date_format: 0 = YYYYMMDD (exact day), 1 = YYYYMM, 2 = YYYY, 3..6 quarters, 7 TBD.
export const RELEASE_DATE_FORMAT_EXACT_DAY = 0;

export const REGION_EUROPE = 1;
export const REGION_NORTH_AMERICA = 2;
export const REGION_WORLDWIDE = 8;

export const PREFERRED_RELEASE_REGION_IDS = [REGION_WORLDWIDE, REGION_EUROPE, REGION_NORTH_AMERICA];

export const WEBSITE_TYPE_OFFICIAL = 1;
export const WEBSITE_TYPE_STEAM = 13;

export const GAME_TYPE_MAIN_GAME = 0;

export const GAME_STATUS_ALPHA = 2;
export const GAME_STATUS_BETA = 3;
export const GAME_STATUS_EARLY_ACCESS = 4;
export const GAME_STATUS_OFFLINE = 5;
export const GAME_STATUS_CANCELLED = 6;
export const GAME_STATUS_DELISTED = 8;

export const EXCLUDED_CALENDAR_GAME_STATUS_IDS = [
  GAME_STATUS_ALPHA,
  GAME_STATUS_BETA,
  GAME_STATUS_EARLY_ACCESS,
  GAME_STATUS_OFFLINE,
  GAME_STATUS_CANCELLED,
  GAME_STATUS_DELISTED,
];
export const EXCLUDED_GENRE_IDS = [26, 34, 35];

export const HYPED_UPCOMING_COUNT = 8;
export const HYPED_RELEASED_COUNT = 4;

export const PERCENTILE_90 = 0.9;
export const MIN_UPCOMING_HYPED_SCORE = 0.25;

export const UPCOMING_GAMES_DAYS_AHEAD = 14;
export const OTHER_UPCOMING_GAMES_DAYS_AHEAD = 7;
export const RECENT_GAMES_DAYS_AGO = 7;

export const POPULARITY_TYPE_MAP = {
  1: "igdbVisits",
  2: "wantToPlay",
  3: "igdbPlaying",
  5: "steam24hrPeakPlayers",
  6: "steamPositiveReviews",
  9: "globalTopSellers",
  10: "mostWishlistedUpcoming",
} as const;

export const UPCOMING_WEIGHTS = {
  mostWishlistedUpcoming: 0.34,
  hypes: 0.34,
  wantToPlay: 0.24,
  igdbVisits: 0.08,
};

export const RELEASED_WEIGHTS = {
  steam24hrPeakPlayers: 0.3,
  steamPositiveReviews: 0.24,
  igdbPlaying: 0.18,
  ratingCount: 0.14,
  globalTopSellers: 0.06,
  hypes: 0.05,
  igdbVisits: 0.03,
};
