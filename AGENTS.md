## 1. Core Technologies

- **Runtime:** `bun` for all operations.
- **Frontend:** Lit Web Components with Shadow DOM.
- **Backend:** Elysia.js.
- **Styling:** Plain CSS with CSS Custom Properties from `src/styles/theme.css`. No Tailwind.
- **Build:** Bun's built-in bundler via `build.ts`.

## 2. Coding Standards

- **Type Safety:** Maintain end-to-end type safety. Update `src/server/types.ts` when changing API contracts. Use `edenTreaty` in the frontend.
- **Formatting:** Biome is mandatory. Run `bun run check` after modifications.
- **Imports:** Use relative paths. Backend logic in `src/server/`, UI in `src/components/`.
- **Naming:** Components use semantic prefixes: `app-`, `grid-`, `card-`, etc.

## 3. Styling & Theming

- **Encapsulation:** Components MUST use Shadow DOM with `static styles = css\`...\`` blocks.
- **Design System:** NEVER hardcode colors or spacing. Use CSS Custom Properties from `src/styles/theme.css`.
- **Global Styles:** `src/styles/main.css` contains resets and base typography.

## 4. Backend & API

- **IGDB Integration:** Be cautious with IGDB query logic in `src/server/index.ts`. Respect rate limiting and pagination.
- **PopScore:** The popularity algorithm is sensitive. Consult `src/server/constants.ts` and `attachPopularity` in `index.ts` before changing weights or normalization.
- **Caching:** In-memory cache with background cron updates. Do not introduce external databases unless explicitly requested.

## 5. Directory Mapping

- `src/components/`: Lit UI components.
- `src/server/`: API logic, types, and constants (Elysia).
- `src/styles/`: Theme definitions and global CSS.
- `data/`: Static JSON mappings for IGDB entities.
