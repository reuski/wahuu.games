# Wahuu Games

A modern, high-performance game discovery platform built for PC gamers. Wahuu Games aggregates recent releases and upcoming titles, using a custom "PopScore" algorithm to highlight the most hyped games.

## Overview

Wahuu Games provides a clean, fast interface to explore the PC gaming landscape. It leverages the IGDB API to fetch game data, ensuring users stay updated with the latest releases and trends. The project focuses on performance, simplicity, and a modern developer experience using the Bun runtime.

## Core Features

- **Curated Game Lists:** Displays "Fresh" (Recent) and "Hyped" (Upcoming/Popular) PC games.
- **PopScore:** A custom popularity metric that combines IGDB visits, wishlists, Steam player counts, and reviews to calculate a hype score (0-100).
- **Smart Caching:** In-memory caching with background updates (every 2 hours) ensures sub-millisecond API response times while keeping data fresh.
- **Robust Backend:** Built with ElysiaJS, featuring rate limiting, automatic retries, and robust error handling for external API interactions.
- **Modern Frontend:** Built with Lit Web Components for a lightweight, standards-based UI.
- **Zero-Dependency Styling:** Uses Plain CSS with CSS Custom Properties for a flexible, themeable design system (no Tailwind dependency).
- **End-to-End Type Safety:** Leverages Elysia Eden to share types directly between the backend and frontend.

## Tech Stack

- **Runtime & Tooling:** [Bun](https://bun.sh)
- **Backend Framework:** [ElysiaJS](https://elysiajs.com)
- **Frontend Library:** [Lit](https://lit.dev)
- **Build Tool:** [Bun Bundler](https://bun.sh/docs/bundler)
- **Styling:** Plain CSS (CSS Modules/Variables)
- **Data Source:** [IGDB API](https://api-docs.igdb.com/)

## Project Structure

```
/
├── config/                 # Configuration files
├── data/                   # Static data mapping (genres, platforms, etc.)
├── docs/                   # Documentation (merged into README)
├── src/
│   ├── components/         # Lit Web Components
│   │   ├── app.ts          # Main application entry
│   │   ├── card.ts         # Game display card
│   │   ├── grid.ts         # Responsive grid layout
│   │   └── ...
│   ├── server/             # Backend Logic
│   │   ├── index.ts        # Main server entry & API logic
│   │   ├── constants.ts    # Config & Algorithm weights
│   │   ├── logger.ts       # Custom in-memory logger
│   │   └── types.ts        # Shared TypeScript definitions
│   ├── styles/             # Global CSS
│   │   ├── main.css        # Base styles & Reset
│   │   └── theme.css       # CSS Variables (Colors, Spacing)
│   └── main.ts             # Frontend entry point
├── index.html              # App entry HTML
├── build.ts                # Bun build script
├── dev.ts                  # Dev server orchestrator
└── package.json            # Dependencies & Scripts
```

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) (v1.0.0 or later)

### Installation

1.  **Clone the repository:**

    ```bash
    git clone https://github.com/your-username/wahuu.games.git
    cd wahuu.games
    ```

2.  **Install dependencies:**

    ```bash
    bun install
    ```

3.  **Configure Environment Variables:**
    Create a `.env` file in the root directory and add your Twitch/IGDB credentials:
    ```env
    TWITCH_CLIENT_ID="your_client_id"
    TWITCH_CLIENT_SECRET="your_client_secret"
    ```
    _Note: You can obtain these from the [Twitch Developer Console](https://dev.twitch.tv/console)._

### Development

To start the development server (runs backend and frontend watcher in parallel):

```bash
bun dev
```

- **App & API:** `http://localhost:3000`

The development server uses a custom `dev.ts` orchestrator that:
1. Watches `src/server` and restarts the backend API.
2. Watches `src/` (excluding server) and rebuilds the frontend assets using `build.ts --watch`.

### Build

To create a production build:

```bash
bun run build
```

This generates the static frontend assets (minified and hashed) in the `dist/` directory.

### Code Quality

The project uses [Biome](https://biomejs.dev) for formatting and linting, and TypeScript for static analysis.

- **Format & Lint:** `bun run check` (auto-fixes issues)
- **CI Check:** `bun run check:ci` (read-only)
- **Type Check:** `bun run typecheck`

## Architecture Highlights

### Backend (ElysiaJS)

The backend acts as a secure proxy to the IGDB API. It handles authentication (Twitch OAuth), data fetching, transformation, and caching.

- **Static Serving:** Serves the compiled frontend from `dist/` using `@elysiajs/static`.
- **Pagination:** Automatically handles IGDB's 500-item limit to fetch complete datasets.
- **Cron Jobs:** Updates the game cache in the background to prevent user latency.
- **Logging:** In-memory logger tracks API health and update status, accessible via `/api/logs`.

#### Caching Strategy

- In-memory cache stores game data, updated every 2 hours via a background cron job.
- Cache includes separate entries for "fresh" (recently released) and "hyped" (upcoming/high‑scoring) games.
- The cache is served directly to API clients, ensuring sub‑millisecond response times.

#### Authentication

- Uses Twitch OAuth 2.0 client‑credentials flow to obtain a bearer token for IGDB API requests.
- Token is automatically refreshed before expiration.

### Frontend (Lit)

The frontend is a Single Page Application (SPA) built with Lit.

- **Components:** Encapsulated logic and styles using Shadow DOM.
- **State Management:** Reactive properties drive UI updates.
- **Styling:** Components use `static styles` with standard CSS, consuming variables defined in `src/styles/theme.css`.

#### Component Breakdown

- `app‑main` (`src/components/app.ts`): Root component that orchestrates the UI and fetches data from the backend.
- `grid‑main` (`src/components/grid.ts`): Responsive grid layout that displays game cards.
- `card‑game` (`src/components/card.ts`): Individual game card with cover image, title, release date, and PopScore.
- `app‑spinner` (`src/components/spinner.ts`): Loading spinner displayed while data is being fetched.
- `app‑error` (`src/components/error.ts`): Error boundary component that shows a fallback UI when something goes wrong.
- `app‑footer` (`src/components/footer.ts`): Static footer with project links.
- `app‑layout` (`src/components/layout.ts`): Basic layout wrapper for consistent spacing.

#### Styling

- Global CSS variables are defined in `src/styles/theme.css`.
- Each component uses Shadow DOM with `static styles = css…` blocks.
- No CSS frameworks; all styles are plain CSS with custom properties.

#### State Management

- Reactive properties drive UI updates.
- Data is fetched via the Eden Treaty client (`edenTreaty`) from the backend, providing full type safety.

### PopScore Algorithm

The "PopScore" is calculated by normalizing multiple metrics (IGDB visits, "Want to Play" counts, Steam players, etc.) against the 90th percentile of the dataset. This ensures a balanced score that highlights truly popular games across different metrics.

#### Input Metrics

- `total_rating_count` (IGDB review count)
- `total_rating` (IGDB average rating)
- `hypes` (IGDB hype count)
- `follows` (IGDB follower count)
- `wishlists` (Steam wishlist count, estimated)
- `plays` (Steam player count, estimated)
- `visits` (IGDB page visits)

#### Calculation Steps

1. Each metric is normalized against the 90th percentile of the current dataset.
2. Normalized values are clipped to the range [0, 1].
3. A weighted sum is applied (weights are defined in `src/server/constants.ts`).
4. The result is scaled linearly to produce a final score between 0 and 100.

#### Weighting for Released vs. Upcoming Games

- Released games weigh `total_rating` and `total_rating_count` more heavily.
- Upcoming games weigh `hypes`, `follows`, and `wishlists` more heavily.
