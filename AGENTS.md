## 1. Core Technologies

- **Runtime & Package Manager:** Use `bun` for all operations (installing, running scripts, etc.).
- **Frontend Framework:** Components MUST be built using **Lit** (Web Components).
- **Backend Framework:** The API is built with **Elysia.js**.
- **Styling:** Use **Plain CSS** with CSS Custom Properties for theming. No utility-first frameworks (like Tailwind) are used.
- **Build Tool:** **Bun's built-in bundler** (`build.ts`) is used for frontend builds. No external bundler.

## 2. Coding Standards

- **Type Safety:** Maintain end-to-end type safety. Run `bun run typecheck` to verify. Always update `src/server/types.ts` when changing API contracts and use `edenTreaty` in the frontend to consume the API.
- **Formatting & Linting:** Biome is mandatory. Run `bun run check` (which formats and lints) after modifications.
- **Imports:** Use clean, relative paths. Backend logic should stay in `src/server/`, and UI components in `src/components/`.
- **Naming:** Components should be semantically named and registered with an `app-`, `grid-`, `card-`, etc., prefix (e.g., `app-main`, `grid-main`).

## 3. Styling & Theming

- **Encapsulation:** Components MUST use Shadow DOM. Define styles in `static styles = css`...` blocks.
- **Design System:** NEVER hardcode colors or spacing. Always use the CSS Custom Properties defined in `src/styles/theme.css` (e.g., `var(--color-primary)`, `var(--spacing-4)`).
- **Global Styles:** Global resets and base typography are located in `src/styles/main.css`.

## 4. Backend & API

- **IGDB Integration:** Be cautious with the IGDB query logic in `src/server/index.ts`. Ensure rate limiting and pagination are respected when fetching data.
- **PopScore:** The popularity algorithm is sensitive. Consult `src/server/constants.ts` and the `attachPopularity` function in `index.ts` before making changes to weights or normalization logic.
- **Caching:** The server uses an in-memory cache with background cron updates. Do not introduce external database dependencies unless explicitly requested.

## 5. Directory Mapping

- `src/components/`: UI components (Lit).
- `src/server/`: API logic, types, and constants (Elysia).
- `src/styles/`: Theme definitions and global CSS.
- `data/`: Static JSON mappings for IGDB entities.
