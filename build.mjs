import { mkdir, writeFile } from "node:fs/promises";
import { buildSiteFiles } from "./site-files.mjs";

const outputDirectory = new URL("./dist/", import.meta.url);
const files = await buildSiteFiles();
await mkdir(outputDirectory, { recursive: true });
await Promise.all(Object.entries(files).map(([name, content]) =>
  writeFile(new URL(name, outputDirectory), content),
));

console.log("Built Shadow English in dist/.");
