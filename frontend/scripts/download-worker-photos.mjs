// scripts/download-worker-photos.mjs
// Downloads the free Pexels photos of the Daily worker banner and trades into
// src/assets/workers/categories/<name>.jpg, so the app serves them itself
// instead of loading them from Pexels. Run once (needs internet):
//
//   npm run worker-photos            (existing files are kept)
//   npm run worker-photos -- --force (download them all again)
//
// The list of photos is in src/Apps/DailyWorker/workerPhotos.js. Trades
// without a photo there show their icon; add your own <trade>.jpg in the
// same folder to give them a picture.

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(root, "src", "assets", "workers", "categories");
const force = process.argv.includes("--force");

// workerPhotos.js uses import.meta.glob (Vite only), so it is parsed, not imported.
const code = await readFile(join(root, "src", "Apps", "DailyWorker", "workerPhotos.js"), "utf8");
const sources = [...code.matchAll(/"?([\w-]+)"?:\s*\{\s*id:\s*"(\d+)"/g)].map(([, name, id]) => ({ name, id }));

const exists = (file) => stat(file).then(() => true, () => false);

async function download(url) {
    const response = await fetch(url, { redirect: "follow" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const type = response.headers.get("content-type") || "";
    if (!type.startsWith("image/")) throw new Error(`not an image (${type})`);
    return Buffer.from(await response.arrayBuffer());
}

async function save({ name, id }) {
    const [width, height] = name === "banner" ? [1600, 640] : [640, 440];
    const file = join(target, `${name}.jpg`);
    if (!force && (await exists(file))) return console.log(`  = ${name}.jpg (already there)`);
    try {
        const url = `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=${width}&h=${height}`;
        await writeFile(file, await download(url));
        console.log(`  ✓ ${name}.jpg`);
    } catch (error) {
        console.log(`  ✗ ${name}: not downloaded (${error.message}); the app will use the Pexels photo or the icon`);
    }
}

await mkdir(target, { recursive: true });
console.log(`Downloading ${sources.length} photos into src/assets/workers/categories`);
for (const source of sources) await save(source);
console.log("Done. Restart `npm run dev` (or build) to use them.");
