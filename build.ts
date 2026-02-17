import { watch } from "node:fs";

const isDev = process.argv.includes("--dev");
const isWatch = process.argv.includes("--watch");

async function build() {
  const timeLabel = `Build (${isDev ? "dev" : "prod"})`;
  console.time(timeLabel);

  const result = await Bun.build({
    entrypoints: ["src/main.ts"],
    outdir: "dist",
    minify: !isDev,
    sourcemap: isDev ? "inline" : "linked",
    target: "browser",
    naming: isDev ? "[dir]/[name].[ext]" : "[dir]/[name]-[hash].[ext]",
    external: ["elysia", "memoirist"],
    define: {
      "import.meta.env.DEV": String(isDev),
    },
  });

  if (!result.success) {
    for (const log of result.logs) {
      console.error(log);
    }
    if (!isWatch) process.exit(1);
    return;
  }

  const jsFile = result.outputs.find((o) => o.kind === "entry-point");
  if (!jsFile) {
    throw new Error("Build failed: No JavaScript entry point found");
  }

  const cssFile = result.outputs.find((o) => o.path.endsWith(".css"));

  const jsName = jsFile.path.split("/").pop();
  const cssName = cssFile?.path.split("/").pop();

  if (!jsName) {
    throw new Error("Build failed: Invalid JavaScript filename");
  }

  let html = await Bun.file("index.html").text();

  html = html.replace(
    /<link rel="stylesheet" href="\/src\/styles\/main\.css"\s*\/?>/,
    cssName ? `<link rel="stylesheet" href="./${cssName}" />` : "",
  );

  html = html.replace(
    /<script type="module" src="\/src\/main\.ts"><\/script>/,
    `<script type="module" src="./${jsName}"></script>`,
  );

  await Bun.write("dist/index.html", html);

  console.timeEnd(timeLabel);
}

await build();

if (isWatch) {
  console.log("Watching for changes...");

  let timeout: ReturnType<typeof setTimeout> | null = null;

  const watcher = watch("src", { recursive: true }, async (_event, filename) => {
    if (filename?.startsWith("server/")) return;

    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      build().catch((err) => {
        console.error(err);
      });
    }, 50);
  });

  process.on("SIGINT", () => {
    watcher.close();
    process.exit(0);
  });
}
