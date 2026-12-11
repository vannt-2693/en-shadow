import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";

export async function buildSiteFiles() {
  const [page, css, client] = await Promise.all([
    readFile(new URL("./public/index.html", import.meta.url), "utf8"),
    readFile(new URL("./public/styles.css", import.meta.url), "utf8"),
    readFile(new URL("./public/app.ts", import.meta.url), "utf8"),
  ]);

  return {
    "index.html": page,
    "styles.css": css,
    "app.js": stripTypeScriptTypes(client),
  };
}
