import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

try {
  loadEnvFile(fileURLToPath(new URL(".env", import.meta.url)));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const port = Number(process.env.PORT ?? 3000);
const host = process.argv.includes("--lan") ? "0.0.0.0" : "127.0.0.1";

const [page, css, client] = await Promise.all([
  readFile(new URL("public/index.html", import.meta.url)),
  readFile(new URL("public/styles.css", import.meta.url)),
  readFile(new URL("public/app.ts", import.meta.url), "utf8"),
]);

const assets = new Map([
  ["/", ["text/html; charset=utf-8", page]],
  ["/styles.css", ["text/css; charset=utf-8", css]],
  ["/app.js", ["text/javascript; charset=utf-8", stripTypeScriptTypes(client)]],
]);

const server = createServer((request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Content-Security-Policy", "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");

  const path = request.url?.split("?")[0];
  const asset = assets.get(path);
  if (asset && ["GET", "HEAD"].includes(request.method)) {
    const [contentType, content] = asset;
    response.writeHead(200, { "Content-Type": contentType });
    return response.end(request.method === "HEAD" ? undefined : content);
  }

  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Page not found.");
});

server.listen(port, host, () => {
  console.log("Shadow English: http://127.0.0.1:" + server.address().port);
  if (host === "0.0.0.0") {
    console.log("On your phone, open the computer’s Wi-Fi IP address on the same port.");
  }
});
