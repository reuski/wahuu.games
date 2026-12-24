import { createServer } from "vite";
import { origin } from "./src/server/index.ts";

const vite = await createServer({ server: { proxy: { "/api": origin, "/health": origin } } });
await vite.listen();
vite.printUrls();
