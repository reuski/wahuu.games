# Wahuu Games

A fast, minimal game discovery platform aggregating recent releases and upcoming titles across PC and consoles. Uses a custom PopScore algorithm to surface the most anticipated games.

## Core Features

- **Curated Calendar:** "Hyped" and "Other Upcoming" games, plus recent releases.
- **PopScore:** Custom 0-1 hype metric combining IGDB visits, wishlists, Steam players, reviews, and follows. Displayed as 0-100 in the UI.
- **Smart Caching:** In-memory cache with background cron updates (every 2h) for sub-millisecond API responses.
- **Robust Backend:** ElysiaJS with rate limiting, retries, and error handling for IGDB API interactions.
- **Modern Frontend:** Lit Web Components with Shadow DOM, plain CSS, and CSS Custom Properties.
- **Type Safety:** End-to-end via Elysia Eden Treaty.

## Tech Stack

- **Runtime:** [Bun](https://bun.sh)
- **Backend:** [ElysiaJS](https://elysiajs.com)
- **Frontend:** [Lit](https://lit.dev)
- **Styling:** Plain CSS (CSS Custom Properties)
- **Data Source:** [IGDB API](https://api-docs.igdb.com/)

## Project Structure

```
├── src/
│   ├── components/       # Lit Web Components
│   │   ├── app.ts        # Root component (app-main)
│   │   ├── card.ts       # Game card (card-main)
│   │   ├── grid.ts       # Responsive grid (grid-main)
│   │   ├── layout.ts     # Layout wrapper (layout-main)
│   │   ├── footer.ts     # Footer (footer-main)
│   │   ├── spinner.ts    # Loading spinner (spinner-main)
│   │   └── error.ts      # Error boundary (error-main)
│   ├── server/           # Backend logic
│   │   ├── index.ts      # Elysia app, IGDB fetching, caching
│   │   ├── constants.ts  # Config, weights, platform IDs
│   │   ├── types.ts      # Shared TypeBox schemas
│   │   ├── utils.ts      # Transformers and helpers
│   │   └── logger.ts     # In-memory logger
│   ├── styles/
│   │   ├── theme.css     # CSS Custom Properties
│   │   └── main.css      # Global resets
│   └── main.ts           # Frontend entry
├── data/                 # Static IGDB mappings
├── build.ts              # Bun bundler script
├── dev.ts                # Dev orchestrator
└── index.html            # App shell
```

## Getting Started

### Prerequisites

- [Bun](https://bun.sh)

### Installation

```bash
bun install
```

Create a `.env` file:

```env
TWITCH_CLIENT_ID="your_client_id"
TWITCH_CLIENT_SECRET="your_client_secret"
```

_Obtain credentials from the [Twitch Developer Console](https://dev.twitch.tv/console)._

### Development

```bash
bun dev
```

Runs the API and frontend watcher in parallel at `http://localhost:3000`.

### Build

```bash
bun run build
```

Outputs minified assets to `dist/`.

### Code Quality

```bash
bun run check      # Format & lint (auto-fix)
bun run check:ci   # CI read-only check
bun run typecheck  # TypeScript check
```

## Architecture

### Backend

- **IGDB Proxy:** Authenticates via Twitch OAuth, fetches release dates and game data with pagination.
- **Caching:** In-memory cache updated every 2 hours. Serves cached data instantly.
- **Endpoints:**
  - `GET /` & static assets — SPA shell
  - `GET /api/games` — Cached game list
  - `GET /api/logs` — In-memory logs
  - `GET /health` — Health check

### PopScore Algorithm

1. Metrics are normalized against the 90th percentile of the dataset.
2. Normalized values are clipped to [0, 1.25].
3. Weighted sum is applied; weights differ for upcoming vs. released games.
4. Final score is clamped to [0, 1].

**Upcoming weights:** wishlists, hypes, follows, want-to-play, visits, established series, Steam metrics.
**Released weights:** Steam players, Steam reviews, top sellers, playing, visits, rating count, follows, want-to-play.

### Frontend

- **SPA** built with Lit Web Components.
- **State:** Reactive properties drive updates. Data fetched via `edenTreaty`.
- **Styling:** Each component uses Shadow DOM with plain CSS consuming theme variables.
- **Responsive:** 1-column mobile, 3-column tablet, 4-column desktop, 6-column wide.
