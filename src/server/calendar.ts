import {
  EXCLUDED_CALENDAR_GAME_STATUS_IDS,
  EXCLUDED_GENRE_IDS,
  HYPED_RELEASED_COUNT,
  HYPED_UPCOMING_COUNT,
  MIN_HYPE_REFERENCE,
  OTHER_UPCOMING_GAMES_DAYS_AHEAD,
  P90_SCALE,
  PERCENTILE_90,
  POPULARITY_TYPE_MAP,
  RECENT_GAMES_DAYS_AGO,
  RELEASE_DATE_FORMAT_EXACT_DAY,
  RELEASED_WEIGHTS,
  UPCOMING_GAMES_DAYS_AHEAD,
  UPCOMING_WEIGHTS,
} from "./constants.ts";
import type { Game, IGDBGame } from "./types.ts";
import { findReleaseInfo, transformGameData } from "./utils.ts";

const day = 86_400;

export function getCalendarWindow(now = new Date()) {
  const today = Math.floor(now.getTime() / (day * 1000)) * day;
  const monthEnd = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1) / 1000 - 1;
  const endOfDay = (offset: number) => today + (offset + 1) * day - 1;
  return {
    today,
    startDate: today - RECENT_GAMES_DAYS_AGO * day,
    endDate: Math.max(monthEnd, endOfDay(UPCOMING_GAMES_DAYS_AHEAD)),
    otherEnd: endOfDay(OTHER_UPCOMING_GAMES_DAYS_AHEAD),
  };
}

export function calendarCandidates(games: IGDBGame[], window: ReturnType<typeof getCalendarWindow>): IGDBGame[] {
  return games.filter((game) => {
    if (game.game_status != null && EXCLUDED_CALENDAR_GAME_STATUS_IDS.includes(game.game_status)) return false;
    if (!game.cover && !game.screenshots?.length) return false;
    if (game.genres?.length && game.genres.every(({ id }) => EXCLUDED_GENRE_IDS.includes(id))) return false;
    game.calendarRelease = findReleaseInfo(
      game.release_dates?.filter((release) => release.date_format === RELEASE_DATE_FORMAT_EXACT_DAY),
      window,
    );
    return game.calendarRelease.date != null;
  });
}

export interface PopularityPrimitive {
  game_id: number;
  popularity_type: number;
  value: number;
}

type Metrics = Record<string, number>;

function scoreCohort(games: Game[], metrics: Map<number, Metrics>, weights: Metrics) {
  for (const [key, weight] of Object.entries(weights)) {
    const values = games.map(({ id }) => metrics.get(id)?.[key] ?? 0);
    const positives = values.filter((v) => v > 0).sort((a, b) => a - b);
    if (!positives.length) continue;
    const position = (positives.length - 1) * PERCENTILE_90;
    const low = positives[Math.floor(position)] ?? 0;
    const high = positives[Math.ceil(position)] ?? low;
    const p90 = Math.max(key === "hypes" ? MIN_HYPE_REFERENCE : 0, low + (high - low) * (position % 1));
    for (const [i, game] of games.entries()) {
      const value = values[i] ?? 0;
      if (value > 0) {
        game.popScore = (game.popScore ?? 0) + weight * (value / (value + p90 * P90_SCALE));
      }
    }
  }
}

function byScore(a: Game, b: Game) {
  return (b.popScore ?? 0) - (a.popScore ?? 0);
}

function highlights(games: Game[], limit: number, byDate: (a: Game, b: Game) => number) {
  const picks = games
    .filter((game) => (game.popScore ?? 0) > 0)
    .sort((a, b) => byScore(a, b) || byDate(a, b) || a.id - b.id)
    .slice(0, limit);
  for (const pick of picks) pick.isHyped = true;
  return picks.sort((a, b) => byDate(a, b) || byScore(a, b) || a.id - b.id);
}

export function rankCalendar(
  candidates: IGDBGame[],
  primitives: PopularityPrimitive[],
  window: ReturnType<typeof getCalendarWindow>,
): Game[] {
  const metrics = new Map<number, Metrics>();
  const upcoming: Game[] = [];
  const recent: Game[] = [];
  for (const candidate of candidates) {
    metrics.set(candidate.id, {
      hypes: candidate.hypes ?? 0,
      ratingCount: Math.max(
        candidate.total_rating_count ?? 0,
        candidate.rating_count ?? 0,
        candidate.aggregated_rating_count ?? 0,
      ),
    });
    const game = transformGameData(candidate);
    (game.releaseDate >= window.today ? upcoming : recent).push(game);
  }
  for (const p of primitives) {
    const key = POPULARITY_TYPE_MAP[p.popularity_type as keyof typeof POPULARITY_TYPE_MAP];
    const signals = metrics.get(p.game_id);
    if (key && signals && Number.isFinite(p.value) && p.value > 0) signals[key] = p.value;
  }
  scoreCohort(upcoming, metrics, UPCOMING_WEIGHTS);
  scoreCohort(recent, metrics, RELEASED_WEIGHTS);
  const soonest = (a: Game, b: Game) => Math.floor(a.releaseDate / day) - Math.floor(b.releaseDate / day);
  return [
    ...highlights(upcoming, HYPED_UPCOMING_COUNT, soonest),
    ...highlights(recent, HYPED_RELEASED_COUNT, (a, b) => soonest(b, a)),
    ...upcoming
      .filter((g) => !g.isHyped && g.releaseDate <= window.otherEnd)
      .sort((a, b) => soonest(a, b) || byScore(a, b) || a.id - b.id),
  ];
}
