import {
  EXCLUDED_CALENDAR_GAME_STATUS_IDS,
  EXCLUDED_GENRE_IDS,
  HYPED_RELEASED_COUNT,
  HYPED_UPCOMING_COUNT,
  MIN_UPCOMING_HYPED_SCORE,
  OTHER_UPCOMING_GAMES_DAYS_AHEAD,
  PERCENTILE_90,
  POPULARITY_TYPE_MAP,
  RECENT_GAMES_DAYS_AGO,
  RELEASE_DATE_FORMAT_EXACT_DAY,
  RELEASED_WEIGHTS,
  UPCOMING_GAMES_DAYS_AHEAD,
  UPCOMING_WEIGHTS,
} from "./constants";
import type { Game, IGDBGame } from "./types";
import { findReleaseInfo, getEndOfDay, getEndOfMonth, getStartOfDay, transformGameData } from "./utils";

export function getCalendarWindow() {
  return {
    today: getStartOfDay(),
    startDate: getStartOfDay(-RECENT_GAMES_DAYS_AGO),
    endDate: Math.max(getEndOfMonth(), getEndOfDay(UPCOMING_GAMES_DAYS_AHEAD)),
    otherEnd: getEndOfDay(OTHER_UPCOMING_GAMES_DAYS_AHEAD),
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
    // Don't let a lone follow define strong anticipation in a thin cohort.
    const p90 = Math.max(key === "hypes" ? 10 : 0, low + (high - low) * (position % 1));
    for (const [i, game] of games.entries()) {
      const value = values[i] ?? 0;
      if (value > 0) {
        // P90 earns 80% of the available weight; larger signals still separate the leaders.
        game.popScore = (game.popScore ?? 0) + weight * (value / (value + p90 / 4));
      }
    }
  }
}

function byScore(a: Game, b: Game) {
  return (b.popScore ?? 0) - (a.popScore ?? 0);
}

function highlights(games: Game[], limit: number, byDate: (a: Game, b: Game) => number) {
  const picks = games.sort((a, b) => byScore(a, b) || byDate(a, b) || a.id - b.id).slice(0, limit);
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
  const soonest = (a: Game, b: Game) => a.releaseDate - b.releaseDate;
  const anticipated = upcoming.filter((g) => (g.popScore ?? 0) >= MIN_UPCOMING_HYPED_SCORE);
  // Compare releases to their peers even when Steam player/review coverage is sparse.
  const scoredRecent = recent.filter((g) => (g.popScore ?? 0) > 0);
  return [
    ...highlights(anticipated, HYPED_UPCOMING_COUNT, soonest),
    ...highlights(scoredRecent, HYPED_RELEASED_COUNT, (a, b) => soonest(b, a)),
    ...upcoming
      .filter((g) => !g.isHyped && g.releaseDate <= window.otherEnd)
      .sort((a, b) => soonest(a, b) || byScore(a, b) || a.id - b.id),
  ];
}
