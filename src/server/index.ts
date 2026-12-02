import { cors } from "@elysiajs/cors";
import { cron } from "@elysiajs/cron";
import { staticPlugin } from "@elysiajs/static";
import { Elysia } from "elysia";
import { calendarCandidates, getCalendarWindow, type PopularityPrimitive, rankCalendar } from "./calendar";
import {
  BACKGROUND_UPDATE_INTERVAL,
  DESKTOP_PLATFORM_IDS,
  GAME_TYPE_MAIN_GAME,
  IGDB_API_URL,
  IGDB_GAME_FIELDS,
  IGDB_INITIAL_BACKOFF_MS,
  IGDB_MAX_RETRIES,
  IGDB_PAGE_LIMIT,
  IGDB_REQUEST_INTERVAL_MS,
  POPULARITY_TYPE_MAP,
  RELEASE_DATE_FORMAT_EXACT_DAY,
  RELEASE_STATUS_FULL,
} from "./constants";
import logger, { getLogs } from "./logger";
import { type Game, GamesResponseSchema, type IGDBGame, type TwitchToken } from "./types";
import { sleep } from "./utils";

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

async function fetchCalendarIds(token: string, startDate: number, endDate: number): Promise<number[]> {
  const ids = new Set<number>();
  for (let offset = 0; ; offset += IGDB_PAGE_LIMIT) {
    const page = await fetcher<{ game: number }[]>(
      "release_dates",
      `
      fields game;
      where status = ${RELEASE_STATUS_FULL} & platform = (${DESKTOP_PLATFORM_IDS.join(",")}) &
        date_format = ${RELEASE_DATE_FORMAT_EXACT_DAY} & date >= ${startDate} & date <= ${endDate};
      sort id asc; limit ${IGDB_PAGE_LIMIT}; offset ${offset};
    `,
      token,
    );
    for (const row of page) ids.add(row.game);
    if (page.length < IGDB_PAGE_LIMIT) return [...ids];
  }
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

async function fetchPopularityPrimitives(games: IGDBGame[], token: string): Promise<PopularityPrimitive[]> {
  const primitives: PopularityPrimitive[] = [];
  const chunkSize = Math.floor(IGDB_PAGE_LIMIT / Object.keys(POPULARITY_TYPE_MAP).length);

  for (let i = 0; i < games.length; i += chunkSize) {
    const chunkIds = games.slice(i, i + chunkSize).map((g) => g.id);
    const chunk = await fetcher<PopularityPrimitive[]>(
      "popularity_primitives",
      `fields game_id, popularity_type, value; where game_id = (${chunkIds.join(",")}) & popularity_type = (${Object.keys(POPULARITY_TYPE_MAP).join(", ")}); limit ${IGDB_PAGE_LIMIT};`,
      token,
    );
    primitives.push(...chunk);
  }
  return primitives;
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

async function fetchGames(): Promise<Game[]> {
  const window = getCalendarWindow();
  const token = await getTwitchToken();
  const ids = await fetchCalendarIds(token, window.startDate, window.endDate);
  const candidates = calendarCandidates(await fetchGamesByIds(ids, token), window);
  logger.info(`Discovered ${ids.length} PC release-date game IDs; ${candidates.length} candidates are eligible.`);

  let primitives: PopularityPrimitive[] = [];
  try {
    primitives = await fetchPopularityPrimitives(candidates, token);
  } catch (error) {
    logger.error("Popularity primitives unavailable. Ranking with game-level signals only.", error);
  }
  return rankCalendar(candidates, primitives, window);
}

let cachedGames: Game[] | null = null;
let cacheTimestamp = 0;

async function updateGamesCache() {
  logger.info("Background update: Fetching new games.");
  try {
    const processedGames = await fetchGames();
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
