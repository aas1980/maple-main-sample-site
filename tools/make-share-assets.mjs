// Renders the share image and the app icons from their sources:
//   tools/og-image.html  ->  site/og-image.jpg        (1200x630)
//   site/favicon.svg     ->  site/favicon-32.png      (32x32)
//                        ->  site/apple-touch-icon.png (180x180, square, no transparency)
//
//   node tools/make-share-assets.mjs
//
// No dependencies (Node 22+ and Chrome). Needs internet for the Google Fonts in og-image.html.

import { writeFileSync, readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openChrome, serve, sleep } from "./chrome.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = join(ROOT, "site");
const server = await serve(ROOT);
const chrome = await openChrome(9336);

// 1. Share image
await chrome.send("Page.enable");
await chrome.send("Emulation.setDeviceMetricsOverride", { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
await chrome.send("Page.navigate", { url: server.url + "tools/og-image.html" });
await sleep(800);
await chrome.evaluate(`Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]).then(() => true)`);
const fontsOk = await chrome.evaluate(`document.fonts.check('500 40px "Fraunces"')`);
const { data } = await chrome.send("Page.captureScreenshot", { format: "jpeg", quality: 85, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
writeFileSync(join(SITE, "og-image.jpg"), Buffer.from(data, "base64"));
console.log(`og-image.jpg written (display font loaded: ${fontsOk})`);

// 2. Icons from favicon.svg. The home-screen icon is drawn square (iOS rounds the corners itself).
const svg = readFileSync(join(SITE, "favicon.svg"), "utf8");
const square = svg.replace(/rx="[\d.]+"/, 'rx="0"');
const icons = await chrome.evaluate(`(async () => {
  const draw = async (src, size) => {
    const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src); await img.decode();
    const c = new OffscreenCanvas(size, size); const ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high"; ctx.drawImage(img, 0, 0, size, size);
    const b = await c.convertToBlob({ type: "image/png" });
    return await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(",")[1]); fr.readAsDataURL(b); });
  };
  return { fav: await draw(${JSON.stringify(svg)}, 32), apple: await draw(${JSON.stringify(square)}, 180) };
})()`);
writeFileSync(join(SITE, "favicon-32.png"), Buffer.from(icons.fav, "base64"));
writeFileSync(join(SITE, "apple-touch-icon.png"), Buffer.from(icons.apple, "base64"));
console.log("favicon-32.png and apple-touch-icon.png written");

chrome.close(); server.close(); process.exit(0);
