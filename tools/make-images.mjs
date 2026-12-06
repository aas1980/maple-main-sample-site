// Makes the optimized, responsive copies of the photos in originals/ and
// writes them into site/images/. No dependencies: headless Chrome does the
// decoding, cropping, resizing and encoding (WebP + JPG). Chrome cannot
// encode AVIF, so no AVIF files are made.
//
//   node tools/make-images.mjs              (all jobs)
//   node tools/make-images.mjs svc-mowing   (just one job)
//
// Each job crops a box out of the original (fractions of its width/height),
// then writes <name>-<width>.webp and .jpg into site/images/.
// To use a different photo: drop it in originals/, edit JOBS, re-run.

import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openChrome, serve } from "./chrome.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "site", "images");

// crop: [left, top, width] as fractions of the original; height follows from `ratio`.
const JOBS = [
  // Hero, wide (700px and up). Trims some sky; the house sits right of centre.
  { name: "hero-wide", src: "hero-alt-modern-grey-house.jpg", ratio: 1.846, crop: [0, 0.16, 1], widths: [1280, 1920], webpQ: 0.62, jpgQ: 0.7 },
  // Hero, phones. A closer crop of the house and striped lawn, shown above the copy.
  { name: "hero-phone", src: "hero-alt-modern-grey-house.jpg", ratio: 1.2, crop: [0.13, 0.06, 0.75], widths: [600, 900], webpQ: 0.62, jpgQ: 0.7 },
  // Service cards, all 16:9.
  { name: "svc-mowing", src: "service-mowing.jpg", ratio: 16 / 9, crop: [0, 0.18, 1], widths: [480, 800] },
  { name: "svc-cleanup", src: "service-cleanup-rake.jpg", ratio: 16 / 9, crop: [0, 0.5, 0.85], widths: [480, 800] },
  { name: "svc-aeration", src: "service-aeration-grass.jpg", ratio: 16 / 9, crop: [0, 0.2, 1], widths: [480, 800] },
  { name: "svc-leaves", src: "service-leaf-blower.jpg", ratio: 16 / 9, crop: [0, 0.18, 1], widths: [480, 800] },
  { name: "svc-hedge", src: "service-hedge-trimming.jpg", ratio: 16 / 9, crop: [0, 0.2, 1], widths: [480, 800] },
  { name: "svc-mulch", src: "service-mulch.jpg", ratio: 16 / 9, crop: [0, 0.2, 1], widths: [480, 800] },
];
const only = process.argv[2];

mkdirSync(OUT, { recursive: true });
const server = await serve(ROOT); // the project root, only on 127.0.0.1, only while this runs
const chrome = await openChrome(9334);
await chrome.send("Page.navigate", { url: server.url + "README.md" }); // any same-origin page, so the canvas is not tainted
await new Promise((r) => setTimeout(r, 600));

for (const job of JOBS.filter((j) => !only || j.name === only)) {
  const files = await chrome.evaluate(`(async () => {
    const job = ${JSON.stringify(job)};
    const bmp = await createImageBitmap(await (await fetch("/originals/" + job.src)).blob());
    const cw = Math.round(bmp.width * job.crop[2]), ch = Math.round(cw / job.ratio);
    const cx = Math.round(bmp.width * job.crop[0]), cy = Math.min(Math.round(bmp.height * job.crop[1]), bmp.height - ch);
    if (cy < 0 || cx + cw > bmp.width) throw new Error(job.name + ": crop box falls outside the photo");
    const toB64 = (blob) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result.split(",")[1]); fr.readAsDataURL(blob); });
    const files = {};
    for (const w of job.widths) {
      const h = Math.round(w / job.ratio);
      const c = new OffscreenCanvas(w, h), ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, cx, cy, cw, ch, 0, 0, w, h);
      files[job.name + "-" + w + ".webp"] = await toB64(await c.convertToBlob({ type: "image/webp", quality: job.webpQ ?? 0.68 }));
      files[job.name + "-" + w + ".jpg"] = await toB64(await c.convertToBlob({ type: "image/jpeg", quality: job.jpgQ ?? 0.74 }));
    }
    return files;
  })()`);
  for (const [file, b64] of Object.entries(files)) {
    const buf = Buffer.from(b64, "base64");
    writeFileSync(join(OUT, file), buf);
    console.log(`${file}  ${(buf.length / 1024).toFixed(1)} KB`);
  }
}
chrome.close(); server.close(); process.exit(0);
