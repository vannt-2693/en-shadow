import { createServer } from "node:http";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { buildSiteFiles } from "./site-files.mjs";

try {
  loadEnvFile(fileURLToPath(new URL(".env", import.meta.url)));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const port = Number(process.env.PORT ?? 3000);
const host = process.argv.includes("--lan") ? "0.0.0.0" : "127.0.0.1";

const files = await buildSiteFiles();
const assets = new Map([
  ["/", ["text/html; charset=utf-8", files["index.html"]]],
  ["/styles.css", ["text/css; charset=utf-8", files["styles.css"]]],
  ["/app.js", ["text/javascript; charset=utf-8", files["app.js"]]],
  ["/quicksand-latin.woff2", ["font/woff2", files["quicksand-latin.woff2"]]],
  ["/quicksand-OFL.txt", ["text/plain; charset=utf-8", files["quicksand-OFL.txt"]]],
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
