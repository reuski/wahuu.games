# Wahuu Games

A release calendar for full PC games (Windows, macOS and Linux). Console dates never qualify a title; a console badge means a simultaneous release.

## Core Features

- **Most anticipated:** Up to eight highlights from today through the end of the UTC month or the end of the day 14 days ahead, whichever is later. Today stays upcoming all day.
- **Popular recent releases:** Up to four highlights from the previous seven days.
- **Also coming this week:** Remaining eligible launches through the day seven days ahead, without duplicating highlights.
- **Eligibility:** A main game, not DLC, a child game or a variant edition, with a day-specific full desktop release. Alpha, beta, early-access, offline, cancelled and delisted games are excluded. The calendar uses the first full PC date in the preferred regions (worldwide, Europe, North America), falling back to other regions. A later console launch or regional rollout doesn't reset that date.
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

Use [Bun](https://bun.sh) directly, or run `nix develop` to enter the Bun shell pinned by `flake.lock` (requires Nix with flakes enabled). To load that same shell automatically, enable your shell’s [direnv hook](https://direnv.net/docs/hook.html), review `.envrc`, then run `direnv allow` in this directory.

### Installation

```bash
bun install --frozen-lockfile
```

Installs use the reviewed versions in `bun.lock`. Dependabot checks Bun dependencies on weekdays and proposes the latest stable releases, including majors, for CI to test. To refresh manually, run `bun update --latest` and review `package.json` and `bun.lock` together.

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

PopScore measures **interest, not review quality**. It compares games within the same refresh and release stage; a 70 before launch is not equivalent to a 70 after launch. The API uses 0–1; cards round to 0–100.

| Stage    | Signals and weights                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Upcoming | Steam wishlist chart 34%, IGDB hypes (pre-release follows) 34%, want-to-play 24%, visits 8%                                           |
| Recent   | Steam peak players 30%, positive review count 24%, IGDB playing 18%, rating count 14%, Steam top sellers 6%, IGDB hypes 5%, visits 3% |

For each signal, take the interpolated 90th percentile `p90` of positive values in that stage. A value `x` contributes `weight × x / (x + p90 / 4)`: a typical high signal earns 80% of its weight, without tying all outliers at a cap. For hypes, use a reference of at least 10 follows so a single follow cannot carry a quiet calendar. Missing signals contribute zero and do not redistribute their weight. A title gets no automatic boost for belonging to a franchise. These weights are editorial choices, not predictions trained on sales.

Reserve eight slots for upcoming games and four for recent releases; the groups do not compete for slots. Upcoming highlights need an anticipation score of at least 0.25. Recent highlights are the four highest positive released scores of the week, even when Steam coverage is sparse. Leave slots empty rather than featuring games with no signal. Select by unrounded score, then nearer upcoming or more recent past date, then IGDB ID. Display the selected games in calendar order, using score and ID for same-day ties. Steam coverage is uneven: a missing signal is not evidence that nobody is playing.

### Frontend

- **SPA** built with Lit Web Components.
- **State:** Reactive properties drive updates. Data fetched via `edenTreaty`.
- **Styling:** Each component uses Shadow DOM with plain CSS consuming theme variables.
- **Responsive:** 1-column mobile, 3-column tablet, 4-column desktop, 6-column wide.
