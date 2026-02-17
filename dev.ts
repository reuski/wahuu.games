import { spawn } from "bun";

const backend = spawn(["bun", "--watch", "src/server/index.ts"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, NODE_ENV: "development" },
});

const frontend = spawn(["bun", "build.ts", "--dev", "--watch"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, NODE_ENV: "development" },
});

process.on("SIGINT", () => {
  backend.kill();
  frontend.kill();
  process.exit(0);
});

await new Promise(() => undefined);
