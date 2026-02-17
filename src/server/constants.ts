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
  "websites.url",
  "websites.type",
  "game_status",
];

export const BACKGROUND_UPDATE_INTERVAL = "0 */2 * * *";

export const PLATFORM_PC = 6;

export const RELEASE_STATUS_BETA = 2;
export const RELEASE_STATUS_EARLY_ACCESS = 3;
export const RELEASE_STATUS_FULL = 6;

export const REGION_EUROPE = 1;
export const REGION_WORLDWIDE = 8;

export const WEBSITE_TYPE_OFFICIAL = 1;
export const WEBSITE_TYPE_STEAM = 13;

export const GAME_TYPE_MAIN_GAME = 0;

export const GAME_STATUS_RELEASED = 0;
export const GAME_STATUS_ALPHA = 2;
export const GAME_STATUS_BETA = 3;
export const GAME_STATUS_EARLY_ACCESS = 4;

export const EXCLUDED_GENRE_IDS = [14, 34, 35];

export const HYPED_UPCOMING_COUNT = 8;
export const HYPED_RELEASED_COUNT = 4;

export const PERCENTILE_90 = 0.9;
export const SCORE_CAP = 1.5;
export const MIN_HYPED_SCORE = 0.3;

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

export const UPCOMING_WEIGHTS: Record<string, number> = {
  mostWishlistedUpcoming: 0.35,
  hypes: 0.25,
  wantToPlay: 0.15,
  steam24hrPeakPlayers: 0.1,
  igdbVisits: 0.1,
  steamPositiveReviews: 0.05,
};

export const RELEASED_WEIGHTS: Record<string, number> = {
  steam24hrPeakPlayers: 0.25,
  steamPositiveReviews: 0.25,
  globalTopSellers: 0.2,
  igdbVisits: 0.1,
  wantToPlay: 0.1,
  igdbPlaying: 0.1,
};

export const STATUS_SCORE_MULTIPLIERS: Record<number, number> = {
  [GAME_STATUS_ALPHA]: 0.4,
  [GAME_STATUS_BETA]: 0.5,
  [GAME_STATUS_EARLY_ACCESS]: 0.7,
};

export const GAME_STATUS_MAP: Record<number, { text: string; className: string }> = {
  [GAME_STATUS_ALPHA]: { text: "Alpha", className: "alpha" },
  [GAME_STATUS_BETA]: { text: "Beta", className: "beta" },
  [GAME_STATUS_EARLY_ACCESS]: {
    text: "Early Access",
    className: "early-access",
  },
};
