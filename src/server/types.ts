import type { Static } from "@sinclair/typebox";
import { t } from "elysia";

export interface GameStatusInfo {
  text: string;
  className: string;
}

export interface ReleaseInfo {
  date?: number;
  status?: number;
  platformIds?: number[];
}

const PlatformSchema = t.Object({
  id: t.Number(),
  name: t.String(),
  abbreviation: t.Optional(t.String()),
});

export const GameSchema = t.Object({
  id: t.Number(),
  name: t.String(),
  coverUrl: t.Union([t.String(), t.Null()]),
  screenshotUrl: t.Union([t.String(), t.Null()]),
  releaseDate: t.Number(),
  platforms: t.Array(PlatformSchema),
  summary: t.Optional(t.String()),
  genre: t.Array(t.Object({ id: t.Number(), name: t.String() })),
  gameModes: t.Array(t.Object({ id: t.Number(), name: t.String() })),
  perspectives: t.Array(t.Object({ id: t.Number(), name: t.String() })),
  link: t.Optional(t.String()),
  hypes: t.Optional(t.Number()),
  isHyped: t.Optional(t.Boolean()),
  gameStatus: t.Optional(t.Number()),
  popScore: t.Optional(t.Number()),
});

export const GamesResponseSchema = t.Object({
  games: t.Array(GameSchema),
  lastUpdated: t.String(),
});

export type Game = Static<typeof GameSchema>;
export type GamesResponse = Static<typeof GamesResponseSchema>;

export interface IGDBGame {
  id: number;
  name: string;
  cover?: { url: string };
  screenshots?: { url: string }[];
  platforms?: { id: number; name: string; abbreviation?: string }[];
  release_dates?: {
    date: number;
    platform: number;
    release_region: number;
    status: number;
  }[];
  summary?: string;
  genres?: { id: number; name: string }[];
  game_modes?: { id: number; name: string }[];
  hypes?: number;
  follows?: number;
  rating_count?: number;
  total_rating_count?: number;
  aggregated_rating_count?: number;
  franchises?: { id: number }[];
  collections?: { id: number }[];
  websites?: { url: string; type: number }[];
  game_status?: number;
  player_perspectives?: { id: number; name: string }[];
  popScore?: number;
  calendarRelease?: ReleaseInfo;
}

export interface TwitchToken {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface RelativeTimeResult {
  relativeTime: string;
  fullDate: string;
}
