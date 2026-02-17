import { cors } from "@elysiajs/cors";
import { cron } from "@elysiajs/cron";
import { staticPlugin } from "@elysiajs/static";
import { Elysia } from "elysia";
import {
  BACKGROUND_UPDATE_INTERVAL,
  EXCLUDED_GENRE_IDS,
  GAME_STATUS_ALPHA,
  GAME_STATUS_BETA,
  GAME_STATUS_EARLY_ACCESS,
  GAME_STATUS_RELEASED,
  GAME_TYPE_MAIN_GAME,
  HYPED_RELEASED_COUNT,
  HYPED_UPCOMING_COUNT,
  IGDB_API_URL,
  IGDB_GAME_FIELDS,
  IGDB_INITIAL_BACKOFF_MS,
  IGDB_MAX_RETRIES,
  IGDB_PAGE_LIMIT,
  IGDB_REQUEST_INTERVAL_MS,
  MIN_HYPED_SCORE,
  OTHER_UPCOMING_GAMES_DAYS_AHEAD,
  PERCENTILE_90,
  PLATFORM_PC,
  POPULARITY_TYPE_MAP,
  RECENT_GAMES_DAYS_AGO,
  REGION_EUROPE,
  REGION_WORLDWIDE,
  RELEASE_STATUS_BETA,
  RELEASE_STATUS_EARLY_ACCESS,
  RELEASE_STATUS_FULL,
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
  getDateFromNow,
  getEndOfMonth,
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

function buildGamesQuery(offset = 0): string {
  const queryStartDate = getDateFromNow(-RECENT_GAMES_DAYS_AGO);
  const queryEndDateCandidate = getDateFromNow(UPCOMING_GAMES_DAYS_AHEAD);
  const endOfMonth = getEndOfMonth();
  const finalQueryEndDate = Math.max(queryEndDateCandidate, endOfMonth);

  return `
    fields ${IGDB_GAME_FIELDS.join(", ")};
    where
      platforms = (${PLATFORM_PC}) &
      game_type = ${GAME_TYPE_MAIN_GAME} &
      (game_status = null | game_status = ${GAME_STATUS_RELEASED} | game_status = ${GAME_STATUS_ALPHA} | game_status = ${GAME_STATUS_BETA} | game_status = ${GAME_STATUS_EARLY_ACCESS}) &
      genres != (${EXCLUDED_GENRE_IDS.join(",")}) &
      release_dates.platform = ${PLATFORM_PC} &
      release_dates.status = (${RELEASE_STATUS_FULL}, ${RELEASE_STATUS_EARLY_ACCESS}, ${RELEASE_STATUS_BETA}) &
      release_dates.release_region = (${REGION_WORLDWIDE}, ${REGION_EUROPE}) &
      version_parent = null &
      parent_game = null &
      release_dates.date >= ${queryStartDate} &
      release_dates.date <= ${finalQueryEndDate};
    sort release_dates.date asc;
    limit ${IGDB_PAGE_LIMIT};
    offset ${offset};
  `;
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
      `fields *; where game_id = (${chunkIds.join(",")}) & popularity_type = (1, 2, 3, 5, 6, 9, 10); limit ${IGDB_PAGE_LIMIT};`,
      token,
    );
    primitives.push(...chunk);
  }
  return primitives;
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

function calculatePercentiles(primitives: PopularityPrimitive[], games: IGDBGame[]): Record<string, number> {
  const metricValues: Record<string, number[]> = {};
  const weightKeys = new Set([...Object.keys(UPCOMING_WEIGHTS), ...Object.keys(RELEASED_WEIGHTS)]);

  for (const key of weightKeys) metricValues[key] = [];

  for (const p of primitives) {
    const key = POPULARITY_TYPE_MAP[p.popularity_type as keyof typeof POPULARITY_TYPE_MAP];
    if (key && metricValues[key]) metricValues[key].push(p.value);
  }

  for (const g of games) {
    if (g.hypes) {
      metricValues.hypes ??= [];
      metricValues.hypes.push(g.hypes);
    }
  }

  const percentiles: Record<string, number> = {};
  for (const [metric, values] of Object.entries(metricValues)) {
    if (values.length === 0) {
      percentiles[metric] = 0;
      continue;
    }
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.floor(sorted.length * PERCENTILE_90);
    percentiles[metric] = sorted[index] || sorted[sorted.length - 1] || 1;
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
    const raw = key === "hypes" ? game.hypes || 0 : gamePrimitives[key] || 0;
    const percentile = percentiles[key] ?? 0;
    const normalized = percentile > 0 && raw > 0 ? Math.min(Math.log1p(raw) / Math.log1p(percentile), SCORE_CAP) : 0;
    rawScore += normalized * weight;
  }

  const { status: releaseStatus } = findReleaseInfo(game.release_dates);
  const gameStatus = resolveGameStatus(game.game_status, releaseStatus);
  const multiplier = (gameStatus != null && STATUS_SCORE_MULTIPLIERS[gameStatus]) || 1;

  return rawScore * multiplier;
}

async function attachPopularity(games: IGDBGame[], token: string): Promise<void> {
  const primitives = await fetchPopularityPrimitives(games, token);
  const primitivesByGame = groupPrimitivesByGame(primitives);
  const percentiles = calculatePercentiles(primitives, games);

  for (const game of games) {
    const gamePrimitives = primitivesByGame.get(game.id) || {};
    const score = calculateGameScore(game, gamePrimitives, percentiles);

    if (score >= MIN_HYPED_SCORE) {
      game.popScore = score;
    } else {
      delete game.popScore;
    }
  }
}

async function fetchGames(): Promise<IGDBGame[]> {
  const allGames: IGDBGame[] = [];
  let offset = 0;

  try {
    const token = await getTwitchToken();
    while (true) {
      const games = await fetcher<IGDBGame[]>("games", buildGamesQuery(offset), token);
      allGames.push(...games);
      if (games.length < IGDB_PAGE_LIMIT) break;
      offset += IGDB_PAGE_LIMIT;
    }

    logger.info(`Successfully fetched a total of ${allGames.length} games from IGDB.`);

    if (allGames.length === 0) return [];

    await attachPopularity(allGames, token);
    return allGames;
  } catch (error) {
    logger.error("Failed to fetch games from IGDB:", error);
    throw error;
  }
}

let cachedGames: Game[] | null = null;
let cacheTimestamp = 0;

function categorizeGames(games: IGDBGame[]): Game[] {
  const validGames = games.filter((g) => g.cover || (g.screenshots && g.screenshots.length > 0));

  const upcomingGamesEndDate = getDateFromNow(UPCOMING_GAMES_DAYS_AHEAD);
  const endOfMonth = getEndOfMonth();
  const hypedEndDate = Math.max(upcomingGamesEndDate, endOfMonth);
  const recentGamesStartDate = getDateFromNow(-RECENT_GAMES_DAYS_AGO);
  const otherUpcomingCutoff = getDateFromNow(OTHER_UPCOMING_GAMES_DAYS_AHEAD);

  const upcoming = validGames.filter((game) => {
    if (!isUpcoming(game)) return false;
    const { date } = findReleaseInfo(game.release_dates);
    return date && date <= hypedEndDate;
  });

  const released = validGames.filter((game) => {
    if (isUpcoming(game)) return false;
    const { date } = findReleaseInfo(game.release_dates);
    return date && date >= recentGamesStartDate;
  });

  const hypedUpcoming = [...upcoming]
    .filter((g) => (g.popScore || 0) >= MIN_HYPED_SCORE)
    .sort((a, b) => (b.popScore || 0) - (a.popScore || 0))
    .slice(0, HYPED_UPCOMING_COUNT)
    .sort((a, b) => {
      const { date: aDate } = findReleaseInfo(a.release_dates);
      const { date: bDate } = findReleaseInfo(b.release_dates);
      return (aDate || 0) - (bDate || 0);
    });

  const hypedReleased = [...released]
    .filter((g) => (g.popScore || 0) >= MIN_HYPED_SCORE)
    .sort((a, b) => (b.popScore || 0) - (a.popScore || 0))
    .slice(0, HYPED_RELEASED_COUNT)
    .sort((a, b) => {
      const { date: aDate } = findReleaseInfo(a.release_dates);
      const { date: bDate } = findReleaseInfo(b.release_dates);
      return (bDate || 0) - (aDate || 0);
    });

  const hypedIds = new Set([...hypedUpcoming, ...hypedReleased].map((g) => g.id));

  const otherUpcoming = validGames
    .filter((game) => {
      if (hypedIds.has(game.id) || !isUpcoming(game)) return false;
      const { date } = findReleaseInfo(game.release_dates);
      return date && date <= otherUpcomingCutoff;
    })
    .sort((a, b) => {
      const { date: aDate } = findReleaseInfo(a.release_dates);
      const { date: bDate } = findReleaseInfo(b.release_dates);
      return (aDate || 0) - (bDate || 0);
    });

  return [
    ...hypedUpcoming.map((g) => transformGameData(g, true)),
    ...hypedReleased.map((g) => transformGameData(g, true)),
    ...otherUpcoming.map((g) => transformGameData(g, false)),
  ];
}

async function updateGamesCache() {
  logger.info("Background update: Fetching new games.");
  try {
    const rawGames = await fetchGames();
    const processedGames = categorizeGames(rawGames);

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
