# Wahuu

- Use Node 26, npm, relative imports (explicit `.ts` on the server) and the latest stable dependencies with compatible ranges.
- Build Lit components in `src/components/` with semantic tag names, Shadow DOM and `static styles = css`. Use `src/styles/theme.css` tokens for colors and spacing.
- Keep Elysia contracts in `src/server/types.ts` and use `edenTreaty` in the UI.
- Preserve IGDB pagination, rate limits and the in-memory cron cache. Review `src/server/calendar.ts` and `constants.ts` before changing UTC windows or scoring.
- Run `npm run check`, `npm run typecheck`, `npm test` and `npm run build`. Preview UI changes on mobile and desktop.
