// Automated check for the site, no dependencies (Node 22+ and Google Chrome or Edge).
//
//   node tools/check-site.mjs                 serves site/ itself on 127.0.0.1 and checks it
//   node tools/check-site.mjs <url> [outDir]  checks a site that is already being served
//
// At seven sizes (320, 375x667, 375x812, 390, 768, 1100, 1440) it reports:
// horizontal scroll, console errors, failed requests, broken images, page
// weight, hero text contrast measured on the rendered photo, keyboard focus
// hidden under the sticky header or call bar (real Tab presses, both
// directions on two sizes), the call bar covering the hero buttons, the
// smallest text, the mobile menu, the before/after slider, the demo form and
// reduced motion. It also checks the colour-token contrast, the thanks page,
// and that tools, originals, screenshots and README are NOT published.
// Screenshots go to ./screenshots (prefix from PREFIX, default "after-v3.1").
// The process exits with code 1 when any check fails.

import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openChrome, serve, sleep } from "./chrome.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[3] || join(ROOT, "screenshots");
const PREFIX = process.env.PREFIX || "after-v3.1";
mkdirSync(OUT, { recursive: true });
const server = process.argv[2] ? null : await serve(join(ROOT, "site"));
const URL_ = process.argv[2] || server.url;

const chrome = await openChrome(9333);
const S = chrome.send, evaluate = chrome.evaluate;

const problems = { console: [], exceptions: [], failedRequests: [], posts: [] };
const net = new Map(); // requestId -> { url, type, bytes }
const loadWaiters = [];
chrome.on((m) => {
  if (m.method === "Page.loadEventFired") loadWaiters.splice(0).forEach((r) => r());
  if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type))
    problems.console.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(" ")}`);
  if (m.method === "Runtime.exceptionThrown") problems.exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === "Log.entryAdded" && ["error", "warning"].includes(m.params.entry.level)) problems.console.push(`log ${m.params.entry.level}: ${m.params.entry.text} ${m.params.entry.url || ""}`);
  if (m.method === "Network.loadingFailed" && !m.params.canceled) problems.failedRequests.push(m.params.errorText);
  if (m.method === "Network.responseReceived" && m.params.response.status >= 400) problems.failedRequests.push(`${m.params.response.status} ${m.params.response.url}`);
  if (m.method === "Network.requestWillBeSent" && m.params.request.method !== "GET") problems.posts.push(`${m.params.request.method} ${m.params.request.url}`);
  if (m.method === "Network.responseReceived") net.set(m.params.requestId, { url: m.params.response.url, type: m.params.type, bytes: 0 });
  if (m.method === "Network.loadingFinished" && net.has(m.params.requestId)) net.get(m.params.requestId).bytes = m.params.encodedDataLength;
});
await S("Runtime.enable"); await S("Log.enable"); await S("Network.enable"); await S("Page.enable");
await S("Network.setCacheDisabled", { cacheDisabled: true });

async function load(url) {
  const loaded = new Promise((r) => loadWaiters.push(r));
  await S("Page.navigate", { url });
  await loaded;
  await evaluate("document.fonts.ready.then(() => true)");
  await sleep(300);
}
async function scrollThrough() {
  await evaluate(`(async () => { const h = document.documentElement.scrollHeight;
    for (let y = 0; y < h; y += Math.round(innerHeight * 0.6)) { scrollTo({ top: y, behavior: "instant" }); await new Promise(r => setTimeout(r, 120)); }
    scrollTo({ top: 0, behavior: "instant" }); await new Promise(r => setTimeout(r, 900)); return true; })()`);
}
async function shot(file, full) {
  const params = { format: "png" };
  if (full) {
    const m = await S("Page.getLayoutMetrics");
    params.captureBeyondViewport = true;
    params.clip = { x: 0, y: 0, width: m.cssContentSize.width, height: m.cssContentSize.height, scale: 1 };
  }
  const { data } = await S("Page.captureScreenshot", params);
  writeFileSync(join(OUT, file), Buffer.from(data, "base64"));
  return file;
}
async function key(k, code, keyCode, times = 1, modifiers = 0) {
  for (let i = 0; i < times; i++) {
    await S("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: keyCode, modifiers });
    await S("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: keyCode, modifiers });
  }
}
function weight() {
  const byUrl = new Map(); // a URL fetched twice is counted once
  for (const r of net.values()) if (!byUrl.has(r.url) || byUrl.get(r.url).bytes < r.bytes) byUrl.set(r.url, r);
  const all = [...byUrl.values()];
  const sum = (f) => all.filter(f).reduce((a, r) => a + r.bytes, 0);
  const kb = (n) => Math.round(n / 102.4) / 10;
  return { totalKB: kb(sum(() => true)), imagesKB: kb(sum((r) => r.type === "Image")), fontsKB: kb(sum((r) => r.type === "Font")),
    requests: all.length, images: all.filter((r) => r.type === "Image").map((r) => `${r.url.split("/").pop()} ${kb(r.bytes)} KB`) };
}

// Text contrast over the hero photo, measured on rendered pixels: hide the hero text,
// capture the hero, then compare each text colour with the lightest background pixel behind it.
async function heroContrast(dpr) {
  await evaluate(`scrollTo({ top: 0, behavior: "instant" }); true`);
  const targets = await evaluate(`(() => {
    const pick = (sel, label) => [...document.querySelectorAll(sel)].map((el, i) => { const r = el.getBoundingClientRect();
      return { label: label + (i ? " " + (i + 1) : ""), color: getComputedStyle(el).color,
        large: parseFloat(getComputedStyle(el).fontSize) >= 24, rect: [r.left, r.top + scrollY, r.width, r.height] }; });
    return [...pick(".hero h1", "h1"), ...pick(".hero h1 em", "h1 accent word"), ...pick(".hero-kicker", "kicker"),
      ...pick(".hero .lead", "lead"), ...pick(".trust-strip li", "trust item"), ...pick(".trust-strip small", "trust small")];
  })()`);
  await evaluate(`(() => { const st = document.createElement("style"); st.id = "__hide";
    st.textContent = ".hero-copy, .hero-copy * { color: transparent !important; text-shadow: none !important } .hero-copy svg, .hero-ctas, .site-header { visibility: hidden !important } .call-bar { display: none !important }";
    document.head.append(st); return true; })()`);
  await sleep(150);
  const box = await evaluate(`(() => { const b = document.querySelector(".hero").getBoundingClientRect(); return { x: 0, y: b.top + scrollY, width: b.width, height: b.height, scale: 1 }; })()`);
  const { data } = await S("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: box });
  await evaluate(`document.getElementById("__hide").remove(); true`);
  return evaluate(`(async () => {
    const img = new Image(); img.src = "data:image/png;base64,${data}"; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const ctx = c.getContext("2d", { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
    const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    return ${JSON.stringify(targets)}.map(t => {
      const [x, y, w, h] = [t.rect[0], t.rect[1] - ${box.y}, t.rect[2], t.rect[3]].map(v => Math.round(v * ${dpr}));
      if (w < 1 || h < 1 || y >= img.height) return { label: t.label, skipped: "outside the hero" };
      const px = ctx.getImageData(x, y, Math.min(w, img.width - x), Math.min(h, img.height - y)).data;
      const ls = []; for (let i = 0; i < px.length; i += 4) ls.push(lum(px[i], px[i + 1], px[i + 2]));
      ls.sort((a, b) => a - b);
      const [r, g, b] = t.color.match(/[\\d.]+/g).map(Number); const tl = lum(r, g, b);
      const worst = ratio(tl, ls[ls.length - 1]);
      const need = t.large ? 3 : 4.5;
      return { label: t.label, need, worstPixel: +worst.toFixed(2), pass: worst >= need };
    });
  })()`);
}

// Keyboard focus not obscured (WCAG 2.2, 2.4.11): press Tab (or Shift+Tab) through the
// whole page; after each stop sample a 5x3 grid of points on the focused element with
// elementFromPoint. A point is hidden when it is off screen or another element (the
// sticky header, the call bar) is on top. Smooth scrolling is switched off first,
// because a test that samples mid-scroll can pass or fail by luck.
async function focusTest(reverse) {
  await evaluate(`(() => { const st = document.createElement("style"); st.id = "__noSmooth";
    st.textContent = "html { scroll-behavior: auto !important }"; document.head.append(st);
    scrollTo({ top: reverse ? document.documentElement.scrollHeight : 0, behavior: "instant" });
    document.activeElement && document.activeElement.blur(); return true; })()`.replace("reverse", String(reverse)));
  await sleep(400);
  const stops = [];
  let first = null;
  for (let i = 0; i < 150; i++) {
    await key("Tab", "Tab", 9, 1, reverse ? 8 : 0);
    await sleep(350); // lets the call bar's show/hide settle
    const r = await evaluate(`(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return { done: true };
      if (!el.dataset.__fid) el.dataset.__fid = String(Math.random());
      // a link that wraps over two lines has two boxes: sample inside each, not the gap between
      const boxes = [...el.getClientRects()].filter(b => b.width > 1 && b.height > 1);
      let seen = 0, total = 0, by = new Set();
      for (const b of boxes) for (const fx of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const fy of [0.2, 0.5, 0.8]) {
        total++;
        const x = b.left + b.width * fx, y = b.top + b.height * fy;
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { by.add("off screen"); continue; }
        const hit = document.elementFromPoint(x, y);
        if (hit && (hit === el || el.contains(hit))) seen++;
        else if (hit) { const c = hit.closest(".site-header, .call-bar"); by.add(c ? c.className.split(" ")[0] : hit.tagName.toLowerCase()); }
      }
      const name = (el.getAttribute("aria-label") || el.textContent || el.id || el.tagName).trim().replace(/\\s+/g, " ").slice(0, 40);
      return { id: el.dataset.__fid, name: el.tagName.toLowerCase() + ": " + name, seen, total, by: [...by] };
    })()`);
    if (r.done) break;
    if (first === r.id) break; // wrapped around
    if (!first) first = r.id;
    stops.push(r);
  }
  await evaluate(`document.getElementById("__noSmooth").remove(); true`);
  const hidden = stops.filter((s) => s.seen === 0), partly = stops.filter((s) => s.seen > 0 && s.seen < s.total);
  return { direction: reverse ? "shift+tab" : "tab", stops: stops.length, fullyHidden: hidden.length, partlyHidden: partly.length,
    details: [...hidden, ...partly].map((s) => `${s.name} (${s.seen}/${s.total} visible, covered by ${s.by.join(", ")})`), pass: hidden.length + partly.length === 0 };
}

const ALL_VIEWPORTS = [
  { name: "320", width: 320, height: 640, mobile: true, deviceScaleFactor: 2 },
  { name: "375x667", width: 375, height: 667, mobile: true, deviceScaleFactor: 2 },
  { name: "375x812", width: 375, height: 812, mobile: true, deviceScaleFactor: 2, main: true },
  { name: "390x844", width: 390, height: 844, mobile: true, deviceScaleFactor: 3 },
  { name: "768", width: 768, height: 1024, mobile: true, deviceScaleFactor: 2 },
  { name: "1100", width: 1100, height: 760, mobile: false, deviceScaleFactor: 1 },
  { name: "1440", width: 1440, height: 900, mobile: false, deviceScaleFactor: 1, main: true },
];
const only = (process.env.ONLY || "").split(",").filter(Boolean); // e.g. ONLY=375x812,375x667
const viewports = ALL_VIEWPORTS.filter((v) => !only.length || only.includes(v.name));
const report = { url: URL_, results: {} };
const fails = [];

for (const vp of viewports) {
  const r = {};
  const { main, name, ...metrics } = vp;
  await S("Emulation.setDeviceMetricsOverride", metrics);
  await S("Emulation.setTouchEmulationEnabled", { enabled: vp.mobile });
  await S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
  net.clear();
  await load(URL_);
  await sleep(500);
  r.firstLoadWeight = weight();

  // Call bar vs hero buttons on the first screen, then after scrolling past the hero
  r.callBarFirstScreen = await evaluate(`(() => { const bar = document.querySelector(".call-bar"), cs = getComputedStyle(bar);
    const shown = cs.display !== "none" && cs.visibility !== "hidden"; const bb = bar.getBoundingClientRect();
    const covered = [...document.querySelectorAll(".hero-ctas .btn")].map(b => { const r = b.getBoundingClientRect();
      return shown ? Math.max(0, Math.min(r.bottom, bb.bottom) - Math.max(r.top, bb.top)) : 0; });
    return { barShown: shown, heroButtonPxCovered: covered, headerBg: getComputedStyle(document.querySelector(".site-header")).backgroundColor, barBg: cs.backgroundColor }; })()`);
  await evaluate(`scrollTo({ top: document.querySelector("#services").offsetTop, behavior: "instant" }); true`);
  await sleep(600);
  r.callBarAfterHero = await evaluate(`(() => { const cs = getComputedStyle(document.querySelector(".call-bar")); return { display: cs.display, visibility: cs.visibility }; })()`);
  if (vp.width < 1000 && r.callBarAfterHero.visibility !== "visible") fails.push(`${name}: call bar not shown after the hero`);
  if (r.callBarFirstScreen.heroButtonPxCovered.some((v) => v > 0)) fails.push(`${name}: call bar covers a hero button`);

  r.heroContrast = await heroContrast(vp.deviceScaleFactor);
  r.heroContrast.filter((c) => c.pass === false).forEach((c) => fails.push(`${name}: hero contrast ${c.label} ${c.worstPixel}`));
  await scrollThrough();
  await sleep(500);
  r.afterScrollWeight = weight();

  r.images = await evaluate(`(() => { const imgs = [...document.querySelectorAll("img")];
    return { count: imgs.length, broken: imgs.filter(i => !i.complete || !i.naturalWidth).map(i => i.currentSrc || i.src),
      chosen: imgs.map(i => (i.currentSrc || i.src).split("/").pop() + " at " + Math.round(i.getBoundingClientRect().width) + "px"),
      heroLazy: !!document.querySelector(".hero img[loading=lazy]"), heroFetchPriority: document.querySelector(".hero img").getAttribute("fetchpriority"),
      originalsReferenced: document.documentElement.outerHTML.includes("originals/") }; })()`);
  if (r.images.broken.length || r.images.originalsReferenced) fails.push(`${name}: images`);

  r.layout = await evaluate(`(() => {
    const vw = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll("body *")].filter(el => {
      const b = el.getBoundingClientRect(); return b.width && (b.right > vw + 1 || b.left < -1) && !el.closest(".visually-hidden, .skip-link, .hero-media");
    }).slice(0, 5).map(el => el.tagName + "." + el.className);
    let smallest = { px: 99, text: "" };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) { const n = walker.currentNode, el = n.parentElement; if (!n.textContent.trim() || !el || el.closest("svg, .visually-hidden, .hp-field, script, style")) continue;
      if (!el.getClientRects().length) continue; const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < smallest.px) smallest = { px, text: n.textContent.trim().slice(0, 30) }; }
    return { clientWidth: vw, scrollWidth: document.documentElement.scrollWidth, horizontalScroll: document.documentElement.scrollWidth > vw, offenders: wide,
      displayFontLoaded: document.fonts.check('500 40px "Fraunces"'), bodyFontLoaded: document.fonts.check('400 16px "Inter"'),
      heroHeightPx: Math.round(document.querySelector(".hero").getBoundingClientRect().height), smallestText: smallest };
  })()`);
  if (r.layout.horizontalScroll) fails.push(`${name}: horizontal scroll`);
  if (r.layout.smallestText.px < 12) fails.push(`${name}: text under 12px (${r.layout.smallestText.text})`);

  r.screenshots = [await shot(`${PREFIX}-${name}-top.png`, false)];
  if (main || name === "768") r.screenshots.push(await shot(`${PREFIX}-${name}-full.png`, true));
  if (name === "375x812") {
    for (const sel of ["#services", "#how", "#work", "#reviews", "#about", "#faq", "#quote", ".site-footer"]) {
      await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); scrollTo({ top: el.getBoundingClientRect().top + scrollY - 70, behavior: "instant" }); return true; })()`);
      await sleep(800);
      r.screenshots.push(await shot(`${PREFIX}-${name}-${sel.replace(/[#.]/g, "")}.png`, false));
    }
  }

  r.focus = [await focusTest(false)];
  if (main) r.focus.push(await focusTest(true));
  r.focus.filter((f) => !f.pass).forEach((f) => fails.push(`${name}: focus obscured (${f.direction}) ${f.details.join("; ")}`));
  if (name === "375x812") r.screenshots.push(await shot(`${PREFIX}-${name}-after-tab-test.png`, false));

  // Anchor landing: click each menu link (opening the menu first on small screens) and check the
  // section lands just below the sticky header: its top 0-24px under the header's bottom edge
  // (no slice of the previous section's content, no big gap), and its heading fully below the header.
  r.anchors = [];
  for (const id of ["services", "how", "work", "reviews", "area", "faq"]) {
    r.anchors.push(await evaluate(`(async () => {
      const st = document.createElement("style"); st.id = "__noSmooth2"; st.textContent = "html { scroll-behavior: auto !important }"; document.head.append(st);
      scrollTo({ top: 0, behavior: "instant" }); await new Promise(r => setTimeout(r, 150));
      const toggle = document.querySelector(".nav-toggle");
      if (toggle && getComputedStyle(toggle).display !== "none") { toggle.click(); await new Promise(r => setTimeout(r, 80)); }
      document.querySelector('#site-nav a[href="#${id}"]').click();
      await new Promise(r => setTimeout(r, 400));
      const headerBottom = document.querySelector(".site-header").getBoundingClientRect().bottom;
      const sec = document.getElementById("${id}"), h2 = sec.querySelector("h2");
      const gap = Math.round(sec.getBoundingClientRect().top - headerBottom);
      const headingTop = Math.round(h2.getBoundingClientRect().top - headerBottom);
      st.remove(); history.replaceState(null, "", location.pathname);
      return { id: "${id}", gapPx: gap, headingBelowHeaderPx: headingTop, pass: gap >= -1 && gap <= 24 && headingTop >= 0 };
    })()`));
  }
  r.anchors.filter((a) => !a.pass).forEach((a) => fails.push(`${name}: anchor #${a.id} lands ${a.gapPx}px from the header`));

  if (vp.width < 1000) {
    await evaluate(`scrollTo({ top: 0, behavior: "instant" }); true`);
    r.menu = await evaluate(`(async () => { const t = document.querySelector(".nav-toggle"); t.click(); await new Promise(r => setTimeout(r, 50));
      const open = { expanded: t.getAttribute("aria-expanded"), navShown: getComputedStyle(document.getElementById("site-nav")).display !== "none" };
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); await new Promise(r => setTimeout(r, 50));
      return { open, afterEscape: { expanded: t.getAttribute("aria-expanded"), navShown: getComputedStyle(document.getElementById("site-nav")).display !== "none", focusBack: document.activeElement === t } }; })()`);
    if (!(r.menu.open.navShown && !r.menu.afterEscape.navShown && r.menu.afterEscape.focusBack)) fails.push(`${name}: menu`);
  }

  // Before/after slider with real key presses
  await evaluate(`document.querySelector(".ba-range").scrollIntoView({ block: "center", behavior: "instant" }); document.querySelector(".ba-range").focus(); true`);
  await key("ArrowRight", "ArrowRight", 39, 10);
  const afterRight = await evaluate(`(() => { const r = document.querySelector(".ba-range"); return { value: r.value, valuetext: r.getAttribute("aria-valuetext") }; })()`);
  await key("Home", "Home", 36);
  const afterHome = await evaluate(`document.querySelector(".ba-range").value`);
  await key("End", "End", 35);
  const afterEnd = await evaluate(`document.querySelector(".ba-range").value`);
  await key("ArrowLeft", "ArrowLeft", 37, 30);
  await sleep(500);
  r.slider = { afterArrowRightX10: afterRight, afterHome, afterEnd, afterArrowLeftX30: await evaluate(`document.querySelector(".ba-range").value`) };
  if (afterRight.value !== "60" || afterHome !== "0" || afterEnd !== "100") fails.push(`${name}: slider`);
  if (name === "375x812") r.screenshots.push(await shot(`${PREFIX}-${name}-slider.png`, false));
  r.infiniteAnimations = await evaluate(`document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations === Infinity).length`);

  // Demo form: empty submit is blocked by native validation; a valid one shows the demo message and sends nothing
  const postsBefore = problems.posts.length;
  r.form = await evaluate(`(async () => { const f = document.getElementById("quote-form"), st = document.getElementById("form-status");
    f.querySelector('button[type=submit]').click(); await new Promise(r => setTimeout(r, 100));
    const emptyBlocked = st.hidden && f.querySelector(":invalid")?.id === "q-name";
    f.querySelector("#q-name").value = "Pat Example"; f.querySelector("#q-phone").value = "913-555-0199"; f.querySelector("#q-city").value = "Lenexa";
    f.querySelector('button[type=submit]').click(); await new Promise(r => setTimeout(r, 300));
    st.scrollIntoView({ block: "center", behavior: "instant" }); await new Promise(r => setTimeout(r, 300));
    return { emptyBlocked, demoMessageShown: !st.hidden, focusOnMessage: document.activeElement === st, stillOnPage: location.pathname }; })()`);
  await sleep(300);
  r.form.nonGetRequests = problems.posts.slice(postsBefore).length;
  if (!r.form.emptyBlocked || !r.form.demoMessageShown || !r.form.focusOnMessage || r.form.nonGetRequests) fails.push(`${name}: form`);
  if (main) r.screenshots.push(await shot(`${PREFIX}-${name}-form-submitted.png`, false));

  // Reduced motion: no animation, nothing hidden; the call bar still works
  await S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await load(URL_);
  r.reducedMotion = await evaluate(`(() => ({ animations: document.getAnimations().length,
    revealTransition: getComputedStyle(document.querySelector(".reveal")).transitionDuration,
    callBarTransition: getComputedStyle(document.querySelector(".call-bar")).transitionDuration,
    hiddenRevealCount: [...document.querySelectorAll(".reveal")].filter(el => getComputedStyle(el).opacity !== "1").length }))()`);
  if (r.reducedMotion.animations || r.reducedMotion.hiddenRevealCount) fails.push(`${name}: reduced motion`);
  if (vp.width < 1000) {
    await evaluate(`scrollTo({ top: document.querySelector("#services").offsetTop, behavior: "instant" }); true`);
    await sleep(300);
    r.reducedMotion.callBarAfterHero = await evaluate(`getComputedStyle(document.querySelector(".call-bar")).visibility`);
  }
  report.results[name] = r;
}

// Without JavaScript the call bar must stay visible (375x812)
await S("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, mobile: true, deviceScaleFactor: 2 });
await S("Emulation.setScriptExecutionDisabled", { value: true });
await load(URL_);
report.noJs = await evaluate(`(() => { const cs = getComputedStyle(document.querySelector(".call-bar")); return { callBar: cs.display + "/" + cs.visibility,
  navVisible: getComputedStyle(document.getElementById("site-nav")).display !== "none" }; })()`).catch((e) => ({ error: e.message }));
await S("Emulation.setScriptExecutionDisabled", { value: false });
if (report.noJs.callBar !== "grid/visible") fails.push("no-JS: call bar hidden");

// Page details: share tags, landmarks, rating text
await load(URL_);
report.page = await evaluate(`(() => { const m = (p) => document.querySelector('meta[property="' + p + '"]')?.content;
  let ld; try { const d = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent); ld = d["@type"] + " / " + d.name + " / " + d.url; } catch (e) { ld = "INVALID: " + e.message; }
  const outside = [...document.body.children].filter(el => !el.matches("script, svg[aria-hidden], .skip-link") && !el.matches("header, main, footer, nav, aside, [role]") ).map(el => el.tagName + "." + el.className);
  return { robots: document.querySelector('meta[name=robots]')?.content, canonical: document.querySelector('link[rel=canonical]').href, ogUrl: m("og:url"), ogImage: m("og:image"),
    ogImageAlt: m("og:image:alt"), jsonLd: ld, contentOutsideLandmarks: outside, ratingLabel: document.querySelector(".rating-card .stars").getAttribute("aria-label") }; })()`);
if (report.page.contentOutsideLandmarks.length) fails.push("content outside landmarks: " + report.page.contentOutsideLandmarks.join(", "));

// Thanks page
await S("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, mobile: true, deviceScaleFactor: 2 });
await load(new URL("thanks.html", URL_).href);
report.thanks = await evaluate(`({ banner: !!document.querySelector(".demo-banner"), header: !!document.querySelector(".site-header .brand"),
  horizontalScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth })`);
await shot(`${PREFIX}-thanks-375.png`, false);
if (!report.thanks.banner || !report.thanks.header || report.thanks.horizontalScroll) fails.push("thanks page");

// What is published: the files the page needs exist, the rest is not reachable
const status = async (p) => (await fetch(new URL(p, URL_))).status;
report.published = {};
for (const p of ["og-image.jpg", "favicon.svg", "favicon-32.png", "apple-touch-icon.png", "thanks.html"]) report.published[p] = await status(p);
for (const p of ["originals/hero-grey-house-porch.jpg", "images/originals/hero-grey-house-porch.jpg", "README.md", "screenshots/", "tools/check-site.mjs"]) report.published[p] = await status(p);
for (const [p, code] of Object.entries(report.published)) {
  const shouldExist = !/originals|README|screenshots|tools/.test(p);
  if (shouldExist ? code !== 200 : code !== 404) fails.push(`published ${p}: ${code}`);
}
report.oldIconColours = /#1f5e3b|#ffd27a/i.test(readFileSync(join(ROOT, "site", "favicon.svg"), "utf8"));
if (report.oldIconColours) fails.push("favicon uses old colours");

// Contrast of the design-token colour pairs (css/styles.css :root)
const css = await (await fetch(new URL("css/styles.css", URL_))).text();
const tok = Object.fromEntries([...css.matchAll(/--(color-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const L = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const CR = (a, b) => { const x = L(a), y = L(b); return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
const pairs = [["#ffffff", "color-dark", 4.5], ["color-dark", "color-accent", 4.5], ["color-accent", "color-dark", 4.5], ["color-on-dark", "color-dark", 4.5],
  ["color-on-dark-muted", "color-dark", 4.5], ["color-on-dark-muted", "color-darkest", 4.5], ["color-accent", "color-darkest", 4.5],
  ["color-text", "color-bg", 4.5], ["color-text-muted", "color-bg", 4.5], ["color-text-muted", "color-tint", 4.5], ["color-text-muted", "color-surface", 4.5],
  ["color-brand", "color-bg", 4.5], ["color-brand", "color-tint", 4.5], ["color-brand", "color-surface", 4.5], ["color-accent-strong", "color-surface", 3],
  ["color-banner-text", "color-banner-bg", 4.5], ["color-input-border", "color-surface", 3], ["color-focus", "color-surface", 3], ["color-error", "color-surface", 4.5]];
report.tokenContrast = pairs.map(([fg, bg, need]) => { const f = fg.startsWith("#") ? fg : tok[fg]; const ratio = CR(f, tok[bg]); return { pair: `${fg} on ${bg}`, ratio, need, pass: ratio >= need }; });
report.tokenContrast.filter((t) => !t.pass).forEach((t) => fails.push(`token contrast ${t.pair} ${t.ratio}`));

report.problems = problems;
if (problems.console.length || problems.exceptions.length || problems.failedRequests.length || problems.posts.length) fails.push("console errors, exceptions, failed requests or POSTs");
report.fails = fails;
report.verdict = fails.length ? "FAIL" : "PASS";
console.log(JSON.stringify(report, null, 2));
chrome.close(); server?.close();
process.exit(fails.length ? 1 : 0);
