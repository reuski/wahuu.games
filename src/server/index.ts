import { cors } from "@elysiajs/cors";
import { cron } from "@elysiajs/cron";
import { staticPlugin } from "@elysiajs/static";
import { Elysia } from "elysia";
import {
  BACKGROUND_UPDATE_INTERVAL,
  CALENDAR_PLATFORM_IDS,
  EXCLUDED_CALENDAR_GAME_STATUS_IDS,
  EXCLUDED_GENRE_IDS,
  GAME_TYPE_MAIN_GAME,
  HYPED_RELEASED_COUNT,
  HYPED_UPCOMING_COUNT,
  IGDB_API_URL,
  IGDB_GAME_FIELDS,
  IGDB_INITIAL_BACKOFF_MS,
  IGDB_MAX_RETRIES,
  IGDB_PAGE_LIMIT,
  IGDB_RELEASE_DATE_FIELDS,
  IGDB_REQUEST_INTERVAL_MS,
  MAX_POP_SCORE,
  MIN_HYPED_SCORE,
  OTHER_UPCOMING_GAMES_DAYS_AHEAD,
  PERCENTILE_90,
  POPULARITY_TYPE_MAP,
  RECENT_GAMES_DAYS_AGO,
  RELEASE_STATUS_RELEASED,
  RELEASED_WEIGHTS,
  SCORE_CAP,
  STATUS_SCORE_MULTIPLIERS,
  UPCOMING_GAMES_DAYS_AHEAD,
  UPCOMING_WEIGHTS,
} from "./constants";
import logger, { getLogs } from "./logger";
import { type Game, GamesResponseSchema, type IGDBGame, type TwitchToken } from "./types";
import {
  findReleaseInfo,
  getEndOfDay,
  getEndOfMonth,
  getStartOfDay,
  isUpcoming,
  resolveGameStatus,
  sleep,
  transformGameData,
} from "./utils";

const TWITCH_CLIENT_ID = Bun.env.TWITCH_CLIENT_ID;
const TWITCH_CLIENT_SECRET = Bun.env.TWITCH_CLIENT_SECRET;

if (!TWITCH_CLIENT_ID || !TWITCH_CLIENT_SECRET) {
  throw new Error("Missing TWITCH_CLIENT_ID or TWITCH_CLIENT_SECRET env variables");
}

let lastRequestTimestamp = 0;

async function fetcher<T>(endpoint: string, body: string, token: string): Promise<T> {
  let attempt = 0;

  while (attempt < IGDB_MAX_RETRIES) {
    try {
      const now = Date.now();
      const timeSinceLastRequest = now - lastRequestTimestamp;

      if (timeSinceLastRequest < IGDB_REQUEST_INTERVAL_MS) {
        const delay = IGDB_REQUEST_INTERVAL_MS - timeSinceLastRequest;
        await sleep(delay);
      }

      lastRequestTimestamp = Date.now();

      const response = await fetch(`${IGDB_API_URL}/${endpoint}`, {
        method: "POST",
        headers: {
          "Client-ID": TWITCH_CLIENT_ID || "",
          Authorization: `Bearer ${token}`,
          "Content-Type": "text/plain",
        },
        body,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`IGDB API error: ${response.status} ${response.statusText} - ${errorBody}`);
      }

      return await response.json();
    } catch (error) {
      attempt++;
      if (attempt >= IGDB_MAX_RETRIES) {
        logger.error(`Failed to fetch from ${endpoint} after ${IGDB_MAX_RETRIES} attempts.`, error);
        throw error;
      }
      const backoffTime = IGDB_INITIAL_BACKOFF_MS * 2 ** (attempt - 1);
      logger.info(`Attempt ${attempt} failed for ${endpoint}. Retrying in ${backoffTime}ms...`);
      await sleep(backoffTime);
    }
  }
  throw new Error("Max retries reached");
}

let twitchToken: TwitchToken | null = null;
let tokenExpiresAt = 0;

async function getTwitchToken(): Promise<string> {
  if (twitchToken && Date.now() < tokenExpiresAt) {
    return twitchToken.access_token;
  }

  try {
    const response = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: `client_id=${TWITCH_CLIENT_ID}&client_secret=${TWITCH_CLIENT_SECRET}&grant_type=client_credentials`,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(
        `Failed to fetch Twitch token. Status: ${response.status} ${response.statusText}, Body: ${errorBody}`,
      );
    }

    const data = await response.json();
    twitchToken = data;
    tokenExpiresAt = Date.now() + data.expires_in * 1000;
    logger.info("Successfully fetched Twitch token");
    return twitchToken?.access_token || "";
  } catch (error) {
    logger.error("Failed to fetch Twitch token:", error);
    throw error;
  }
}

function buildReleaseDatesQuery(platformId: number, startDate: number, endDate: number, offset = 0): string {
  return `
    fields ${IGDB_RELEASE_DATE_FIELDS.join(", ")};
    where
      status = ${RELEASE_STATUS_RELEASED} &
      platform = ${platformId} &
      date >= ${startDate} &
      date <= ${endDate};
    sort date asc;
    limit ${IGDB_PAGE_LIMIT};
    offset ${offset};
  `;
}

function buildGamesByIdsQuery(ids: number[]): string {
  return `
    fields ${IGDB_GAME_FIELDS.join(", ")};
    where
      id = (${ids.join(",")}) &
      game_type = ${GAME_TYPE_MAIN_GAME} &
      version_parent = null &
      parent_game = null;
    limit ${ids.length};
  `;
}

interface IGDBReleaseDate {
  game: number;
  date: number;
  platform: number;
  release_region: number;
  status: number;
}

interface PopularityPrimitive {
  game_id: number;
  popularity_type: number;
  value: number;
}

async function fetchPopularityPrimitives(games: IGDBGame[], token: string): Promise<PopularityPrimitive[]> {
  const primitives: PopularityPrimitive[] = [];
  const chunkSize = 80;

  for (let i = 0; i < games.length; i += chunkSize) {
    const chunkIds = games.slice(i, i + chunkSize).map((g) => g.id);
    const chunk = await fetcher<PopularityPrimitive[]>(
      "popularity_primitives",
      `fields *; where game_id = (${chunkIds.join(",")}) & popularity_type = (${Object.keys(POPULARITY_TYPE_MAP).join(", ")}); limit ${IGDB_PAGE_LIMIT};`,
      token,
    );
    primitives.push(...chunk);
  }
  return primitives;
}

async function fetchCalendarReleaseDates(
  token: string,
  startDate: number,
  endDate: number,
): Promise<IGDBReleaseDate[]> {
  const releaseDates: IGDBReleaseDate[] = [];
  const failedPlatformIds: number[] = [];

  for (const platformId of CALENDAR_PLATFORM_IDS) {
    try {
      let offset = 0;

      while (true) {
        const page = await fetcher<IGDBReleaseDate[]>(
          "release_dates",
          buildReleaseDatesQuery(platformId, startDate, endDate, offset),
          token,
        );
        releaseDates.push(...page);
        if (page.length < IGDB_PAGE_LIMIT) break;
        offset += IGDB_PAGE_LIMIT;
      }
    } catch (error) {
      failedPlatformIds.push(platformId);
      logger.error(
        `Failed to fetch release dates for platform ${platformId}. Continuing with remaining platforms.`,
        error,
      );
    }
  }

  if (releaseDates.length === 0 && failedPlatformIds.length > 0) {
    throw new Error(`Failed to fetch release dates for all calendar platforms: ${failedPlatformIds.join(", ")}`);
  }

  return releaseDates;
}

async function fetchGamesByIds(gameIds: number[], token: string): Promise<IGDBGame[]> {
  const games: IGDBGame[] = [];
  const chunkSize = 100;

  for (let i = 0; i < gameIds.length; i += chunkSize) {
    const chunkIds = gameIds.slice(i, i + chunkSize);
    const chunk = await fetcher<IGDBGame[]>("games", buildGamesByIdsQuery(chunkIds), token);
    games.push(...chunk);
  }

  return games;
}

function groupReleaseDatesByGame(releaseDates: IGDBReleaseDate[]): Map<number, NonNullable<IGDBGame["release_dates"]>> {
  const map = new Map<number, NonNullable<IGDBGame["release_dates"]>>();

  for (const releaseDate of releaseDates) {
    const gameReleaseDates = map.get(releaseDate.game) || [];
    gameReleaseDates.push({
      date: releaseDate.date,
      platform: releaseDate.platform,
      release_region: releaseDate.release_region,
      status: releaseDate.status,
    });
    map.set(releaseDate.game, gameReleaseDates);
  }

  return map;
}

function attachCalendarReleaseDates(
  games: IGDBGame[],
  releaseDatesByGame: Map<number, NonNullable<IGDBGame["release_dates"]>>,
  startDate: number,
  endDate: number,
): IGDBGame[] {
  return games.filter((game) => {
    const releaseDates = releaseDatesByGame.get(game.id) || [];
    game.release_dates = releaseDates;
    game.calendarRelease = findReleaseInfo(releaseDates, { startDate, endDate });
    return game.calendarRelease.date != null;
  });
}

function groupPrimitivesByGame(primitives: PopularityPrimitive[]): Map<number, Record<string, number>> {
  const map = new Map<number, Record<string, number>>();
  for (const p of primitives) {
    const key = POPULARITY_TYPE_MAP[p.popularity_type as keyof typeof POPULARITY_TYPE_MAP];
    if (!key) continue;

    if (!map.has(p.game_id)) map.set(p.game_id, {});
    const gamePrimitives = map.get(p.game_id);
    if (gamePrimitives) gamePrimitives[key] = p.value;
  }
  return map;
}

function getDirectPopularityMetric(game: IGDBGame, key: string): number | undefined {
  switch (key) {
    case "hypes":
      return game.hypes ?? 0;
    case "follows":
      return game.follows ?? 0;
    case "ratingCount":
      return Math.max(game.total_rating_count ?? 0, game.rating_count ?? 0, game.aggregated_rating_count ?? 0);
    case "establishedSeries":
      return (game.franchises?.length || 0) + (game.collections?.length || 0) > 0 ? 1 : 0;
    default:
      return undefined;
  }
}

function getPopularityMetric(game: IGDBGame, gamePrimitives: Record<string, number>, key: string): number {
  const direct = getDirectPopularityMetric(game, key);
  return direct ?? gamePrimitives[key] ?? 0;
}

function calculatePercentile(values: number[], percentile: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return 0;

  const position = (sorted.length - 1) * percentile;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  const lowerValue = sorted[lowerIndex] ?? 0;
  const upperValue = sorted[upperIndex] ?? lowerValue;

  return lowerValue + (upperValue - lowerValue) * (position - lowerIndex);
}

function createMetricValues(metricKeys: string[]): Record<string, number[]> {
  const metricValues: Record<string, number[]> = {};
  for (const key of metricKeys) metricValues[key] = [];
  return metricValues;
}

function addPrimitiveMetricValues(
  primitives: PopularityPrimitive[],
  gameIds: Set<number>,
  metricValues: Record<string, number[]>,
): void {
  for (const p of primitives) {
    if (!gameIds.has(p.game_id) || p.value <= 0) continue;

    const key = POPULARITY_TYPE_MAP[p.popularity_type as keyof typeof POPULARITY_TYPE_MAP];
    if (key && metricValues[key]) metricValues[key].push(p.value);
  }
}

function addDirectMetricValues(games: IGDBGame[], metricKeys: string[], metricValues: Record<string, number[]>): void {
  for (const game of games) {
    for (const key of metricKeys) {
      const direct = getDirectPopularityMetric(game, key);
      if (direct && direct > 0) metricValues[key]?.push(direct);
    }
  }
}

function calculatePercentiles(
  primitives: PopularityPrimitive[],
  games: IGDBGame[],
  metricKeys: string[],
): Record<string, number> {
  const gameIds = new Set(games.map((g) => g.id));
  const metricValues = createMetricValues(metricKeys);

  addPrimitiveMetricValues(primitives, gameIds, metricValues);
  addDirectMetricValues(games, metricKeys, metricValues);

  const percentiles: Record<string, number> = {};
  for (const [metric, values] of Object.entries(metricValues)) {
    percentiles[metric] = calculatePercentile(values, PERCENTILE_90);
  }

  return percentiles;
}

function calculateGameScore(
  game: IGDBGame,
  gamePrimitives: Record<string, number>,
  percentiles: Record<string, number>,
): number {
  const weights = isUpcoming(game) ? UPCOMING_WEIGHTS : RELEASED_WEIGHTS;
  let rawScore = 0;

  for (const [key, weight] of Object.entries(weights)) {
    const raw = getPopularityMetric(game, gamePrimitives, key);
    const percentile = percentiles[key] ?? 0;
    const normalized = percentile > 0 && raw > 0 ? Math.min(Math.log1p(raw) / Math.log1p(percentile), SCORE_CAP) : 0;
    rawScore += normalized * weight;
  }

  const { status: releaseStatus } = game.calendarRelease ?? findReleaseInfo(game.release_dates);
  const gameStatus = resolveGameStatus(game.game_status, releaseStatus);
  const multiplier = (gameStatus != null && STATUS_SCORE_MULTIPLIERS[gameStatus]) || 1;

  return Math.min(rawScore * multiplier, MAX_POP_SCORE);
}

async function attachPopularity(games: IGDBGame[], token: string): Promise<void> {
  const primitives = await fetchPopularityPrimitives(games, token);
  const primitivesByGame = groupPrimitivesByGame(primitives);
  const upcomingGames = games.filter(isUpcoming);
  const releasedGames = games.filter((game) => !isUpcoming(game));
  const upcomingPercentiles = calculatePercentiles(primitives, upcomingGames, Object.keys(UPCOMING_WEIGHTS));
  const releasedPercentiles = calculatePercentiles(primitives, releasedGames, Object.keys(RELEASED_WEIGHTS));

  for (const game of games) {
    const gamePrimitives = primitivesByGame.get(game.id) || {};
    const percentiles = isUpcoming(game) ? upcomingPercentiles : releasedPercentiles;
    const score = calculateGameScore(game, gamePrimitives, percentiles);

    if (score >= MIN_HYPED_SCORE) {
      game.popScore = score;
    } else {
      delete game.popScore;
    }
  }
}

async function fetchGames(): Promise<IGDBGame[]> {
  const queryStartDate = getStartOfDay(-RECENT_GAMES_DAYS_AGO);
  const queryEndDate = Math.max(getEndOfDay(UPCOMING_GAMES_DAYS_AHEAD), getEndOfMonth());

  try {
    const token = await getTwitchToken();
    const releaseDates = await fetchCalendarReleaseDates(token, queryStartDate, queryEndDate);
    const releaseDatesByGame = groupReleaseDatesByGame(releaseDates);
    const gameIds = [...releaseDatesByGame.keys()];

    logger.info(`Fetched ${releaseDates.length} release dates for ${gameIds.length} games from IGDB.`);

    if (gameIds.length === 0) return [];

    const allGames = attachCalendarReleaseDates(
      await fetchGamesByIds(gameIds, token),
      releaseDatesByGame,
      queryStartDate,
      queryEndDate,
    ).filter((game) => hasCalendarMedia(game) && hasUsefulCalendarGenre(game) && hasAllowedGameStatus(game));

    logger.info(`Successfully fetched ${allGames.length} candidate games from IGDB.`);

    if (allGames.length === 0) return [];

    try {
      await attachPopularity(allGames, token);
    } catch (error) {
      logger.error("Failed to attach popularity data. Continuing with unscored release calendar.", error);
    }

    return allGames;
  } catch (error) {
    logger.error("Failed to fetch games from IGDB:", error);
    throw error;
  }
}

let cachedGames: Game[] | null = null;
let cacheTimestamp = 0;

function hasCalendarMedia(game: IGDBGame): boolean {
  return !!(game.cover || (game.screenshots && game.screenshots.length > 0));
}

function hasUsefulCalendarGenre(game: IGDBGame): boolean {
  if (!game.genres?.length) return true;
  return game.genres.some((genre) => !EXCLUDED_GENRE_IDS.includes(genre.id));
}

interface CalendarCandidate {
  game: IGDBGame;
  releaseDate: number;
}

function hasAllowedGameStatus(game: IGDBGame): boolean {
  return game.game_status == null || !EXCLUDED_CALENDAR_GAME_STATUS_IDS.includes(game.game_status);
}

function createCalendarCandidate(game: IGDBGame, startDate: number, endDate: number): CalendarCandidate | null {
  if (!hasCalendarMedia(game) || !hasUsefulCalendarGenre(game) || !hasAllowedGameStatus(game)) return null;

  const releaseInfo = findReleaseInfo(game.release_dates, { startDate, endDate });
  if (releaseInfo.status !== RELEASE_STATUS_RELEASED || releaseInfo.date == null) return null;

  game.calendarRelease = releaseInfo;
  return { game, releaseDate: releaseInfo.date };
}

function categorizeGames(games: IGDBGame[]): Game[] {
  const hypedEndDate = Math.max(getEndOfDay(UPCOMING_GAMES_DAYS_AHEAD), getEndOfMonth());
  const recentGamesStartDate = getStartOfDay(-RECENT_GAMES_DAYS_AGO);
  const otherUpcomingCutoff = getEndOfDay(OTHER_UPCOMING_GAMES_DAYS_AHEAD);
  const today = getStartOfDay();

  const candidates = games
    .map((game) => createCalendarCandidate(game, recentGamesStartDate, hypedEndDate))
    .filter((candidate): candidate is CalendarCandidate => candidate != null);

  const upcoming = candidates.filter(
    (candidate) => candidate.releaseDate >= today && candidate.releaseDate <= hypedEndDate,
  );

  const released = candidates.filter(
    (candidate) => candidate.releaseDate < today && candidate.releaseDate >= recentGamesStartDate,
  );

  const hypedUpcoming = [...upcoming]
    .filter(({ game }) => (game.popScore || 0) >= MIN_HYPED_SCORE)
    .sort((a, b) => (b.game.popScore || 0) - (a.game.popScore || 0))
    .slice(0, HYPED_UPCOMING_COUNT)
    .sort((a, b) => a.releaseDate - b.releaseDate);

  const hypedReleased = [...released]
    .filter(({ game }) => (game.popScore || 0) >= MIN_HYPED_SCORE)
    .sort((a, b) => (b.game.popScore || 0) - (a.game.popScore || 0))
    .slice(0, HYPED_RELEASED_COUNT)
    .sort((a, b) => b.releaseDate - a.releaseDate);

  const hypedIds = new Set([...hypedUpcoming, ...hypedReleased].map(({ game }) => game.id));

  const otherUpcoming = candidates
    .filter((candidate) => {
      if (hypedIds.has(candidate.game.id) || candidate.releaseDate < today) return false;
      return candidate.releaseDate <= otherUpcomingCutoff;
    })
    .sort((a, b) => a.releaseDate - b.releaseDate);

  // Curation order: anticipated first (hyped, then the rest), recent hot releases last.
  return [
    ...hypedUpcoming.map(({ game }) => transformGameData(game, true)),
    ...otherUpcoming.map(({ game }) => transformGameData(game, false)),
    ...hypedReleased.map(({ game }) => transformGameData(game, true)),
  ];
}

async function updateGamesCache() {
  logger.info("Background update: Fetching new games.");
  try {
    const rawGames = await fetchGames();
    const processedGames = categorizeGames(rawGames);

    if (processedGames.length === 0 && cachedGames?.length) {
      logger.error("Background update returned no games. Keeping existing cache.");
      return;
    }

    cachedGames = processedGames;
    cacheTimestamp = Date.now();
    logger.info(`Background update: Cache updated with ${processedGames.length} games.`);
  } catch (error) {
    logger.error("Background update: Failed to refresh game cache.", error);
  }
}

async function getGames(): Promise<{ games: Game[]; lastUpdated: string }> {
  logger.info("Request received. Returning cached games.");
  return {
    games: cachedGames || [],
    lastUpdated: new Date(cacheTimestamp).toISOString(),
  };
}

const app = new Elysia()
  .use(cors())
  .use(
    cron({
      name: "games-updater",
      pattern: BACKGROUND_UPDATE_INTERVAL,
      run: updateGamesCache,
    }),
  )
  .get("/", () => Bun.file("dist/index.html"))
  .use(staticPlugin({ assets: "dist", prefix: "/" }))
  .onRequest(({ request }) => {
    logger.info(`${request.method} ${request.url}`);
  })
  .get("/health", () => ({
    status: "healthy",
    timestamp: new Date().toISOString(),
  }))
  .get("/api/logs", () => getLogs())
  .get(
    "/api/games",
    async () => {
      const games = await getGames();
      return games;
    },
    {
      response: GamesResponseSchema,
    },
  );

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
app.listen(PORT);

logger.info(`Server running at http://localhost:${PORT}`);

updateGamesCache();

export type App = typeof app;
