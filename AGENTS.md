# Wahuu

- Use Bun, relative imports and the latest stable dependencies with compatible ranges.
- Build Lit components in `src/components/` with semantic tag names, Shadow DOM and `static styles = css`. Use `src/styles/theme.css` tokens for colors and spacing.
- Keep Elysia contracts in `src/server/types.ts` and use `edenTreaty` in the UI.
- Preserve IGDB pagination, rate limits and the in-memory cron cache. Review `src/server/calendar.ts` and `constants.ts` before changing UTC windows or scoring.
- Run `bun run check`, `bun run typecheck`, `bun test` and `bun run build`. Preview UI changes on mobile and desktop.
