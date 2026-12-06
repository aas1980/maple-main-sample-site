# Sample local service site: Maple & Main Lawn Care

**Live demo:** <https://maple-main-sample.netlify.app>

A demo website for a fictional lawn care company, and the template Sunflower Web Co.
(<https://sunflowerwebco.com>) uses for real clients. Mobile first, with a tap-to-call bar,
before/after sliders and a quote form.

**How it was built:** Adam Spence set the brief and reviewed every version. The code was
written by AI coding agents (Claude Code) that he directs. An automated check script tests it at
seven screen sizes (contrast measured on the real photo pixels, keyboard focus, the call bar,
the form, page weight) before each deploy.

---

## Notes

A one-page website for a **fictional** lawn care company in Lenexa, KS.
It is Adam's demo for prospects and the starting template for real
clients (cleaners, handymen, lawn care, auto repair).

- Plain HTML + CSS + a little vanilla JavaScript (about 5 KB). No framework, no build step.
- Mobile first, with a sticky tap-to-call bar on phones and tablets.
- **Everything that gets published lives in `site/`.** Deploying means dragging
  the `site` folder, nothing else (see "Deploy free to Netlify").
- Everything about the business is fictional: the phone number is in the reserved
  555-01xx range, the email is `hello@example.com`, reviews and figures are
  labelled as samples. The photos are Unsplash stock (see "Image credits"),
  labelled on the page as stock; the before/after sliders and the owner photo
  are clearly marked placeholders for the client's own photos.

## Files

```
site/                    EVERYTHING THAT GETS PUBLISHED (drag this folder to deploy)
  index.html             the whole site (one page, anchor navigation)
  thanks.html            page the quote form lands on once it is live on Netlify
  css/styles.css         all styling; brand variables at the very top
  js/main.js             mobile menu, call bar, before/after sliders, scroll fade-in, demo form
  images/                optimized photos the page uses (WebP + JPG, several widths)
  favicon.svg            browser tab icon (plus favicon-32.png and apple-touch-icon.png)
  og-image.jpg           picture shown when the link is shared (1200x630)

originals/               full-size source photos. Never published.
tools/                   scripts for Adam, never published:
  make-images.mjs        crops and compresses originals/ into site/images/
  make-share-assets.mjs  renders site/og-image.jpg and the PNG icons
  og-image.html          source for the share image
  check-site.mjs         automated check at seven screen sizes, with screenshots
  chrome.mjs             shared helper for the scripts (headless Chrome + a local server)
screenshots/             before (v1), v2, v3 and v3.1 screenshots. Never published.
README.md                this file. Never published.
```

## Preview it on your computer

Double-clicking `site/index.html` works for a quick look. For an exact preview
(the same way a host serves it), run a tiny local server for the `site` folder:

```
python -m http.server 8123 --bind 127.0.0.1 --directory site
```

Then open <http://127.0.0.1:8123/>. To see the phone layout in Chrome or
Edge, press F12 and click the phone icon (device toolbar), then pick a
375px wide phone.

To show it on your own phone during a visit, deploy it to Netlify (below)
and open the link on the phone. Bookmark it to the home screen.

## Rebrand it for a new client (about 30 minutes)

Make a copy of the whole project folder first, named after the client.

### 1. Colours, fonts, shape (`site/css/styles.css`, top of the file)

| Variable | What it controls |
| --- | --- |
| `--color-dark` | hero, dark sections, dark buttons, call bar. Must take white text (4.5:1 or more) |
| `--color-dark-2`, `--color-darkest` | dark button hover and the footer (shades of the dark colour) |
| `--color-brand` | links, eyebrows and icons on light backgrounds |
| `--color-accent` / `--color-accent-hover` | the one accent: call buttons (dark text on it) and accents on dark |
| `--color-accent-strong` | the accent where it sits on white (review stars) |
| `--color-bg`, `--color-tint`, `--color-surface` | page, alternate-section/placeholder and card backgrounds |
| `--color-text`, `--color-text-muted` | body text |
| `--font-display`, `--font-body` | headline and body fonts |
| `--text-h1`, `--text-h2`, `--text-h3`, `--text-lead` | the type scale (nothing on the page goes below 12px) |
| `--radius`, `--radius-small` | corners: cards and photos, buttons and inputs |
| `--shadow`, `--shadow-lift` | the two shadow depths |
| `--section-space` | vertical space between sections |

Fonts: change the Google Fonts `<link>` in the `<head>` of `index.html` and
`thanks.html` **and** the two font variables. Good free pairs: *Fraunces + Inter*
(default: a calm, premium serif), *Archivo + Archivo* (trades, auto repair),
*Instrument Sans + Instrument Sans* (modern, minimal). Fonts come from Google's
servers; to avoid that, download them from Google Fonts and host the files yourself.

**Check contrast after every colour change.** Run `node tools/check-site.mjs`
(below): it prints the contrast of every colour pair (`tokenContrast`) and
measures the hero text against the real photo pixels (`heroContrast`). Body
text needs 4.5:1, large headings and icons 3:1. If a new hero photo fails,
darken the overlay stops in `.hero-overlay`.

Also re-colour: the logo symbol `#i-logo` in `index.html`, the logo in
`thanks.html`, `site/favicon.svg` and `tools/og-image.html` (then run
`node tools/make-share-assets.mjs`), and the fixed map colours in `index.html`.

### 2. Text checklist (`site/index.html`)

Search for `REBRAND`, `DEMO` and `SET AT DEPLOY` comments; they mark everything to touch.

- [ ] `<title>`, meta description, `og:` tags
- [ ] JSON-LD block: name, description, phone, email, address, areas, hours, services
- [ ] Business name in the header, footer and copyright line (search for "Maple")
- [ ] Phone: every `tel:+19135550142` link **and** every visible `(913) 555-0142` (search both)
- [ ] Email: `hello@example.com` (two places)
- [ ] Hero headline, intro, trust strip. "Licensed & insured" must be true for the client.
- [ ] Stats band: real numbers only, then delete "Sample figures for this demo site"
- [ ] Services: names, descriptions, starting prices, the fine print under them
- [ ] Service area: city list and the map labels
- [ ] How it works: the three steps
- [ ] Photos: hero and service photos (see "Adding real photos"), with alt text
- [ ] Before/after: the client's own photos, captions and alt text
- [ ] Reviews: real reviews only, with the customer's permission; delete the
      "Sample review" tags, the "sample" note in the trust strip, the sample rating
      text, and "(sample)" in the rating's `aria-label`
- [ ] About: owner name, story, years, guarantees (all must be true)
- [ ] FAQ: questions and answers
- [ ] Form: the city list and the service checkboxes
- [ ] Footer: hours (also in the JSON-LD), quick links, "Website by Adam" credit
- [ ] `thanks.html`: name, logo and phone
- [ ] Share image and icons (see "Icons and share image")
- [ ] Delete "Photos are stock images for this demo" once the photos are the client's own

### 3. Going live for a real client (things that only belong on the demo)

- [ ] Delete the yellow **demo banner** (`<aside class="demo-banner">`) in `index.html` and `thanks.html`
- [ ] Delete `<meta name="robots" content="noindex, nofollow">` so Google can index the site
- [ ] In the `<form>` tag, delete `data-demo="true"`: the form then posts to Netlify Forms
- [ ] Change "A fictional business for demonstration only" in both footers

## Adding real photos

The page already uses photos for the hero and the six service cards. To swap
one (or to use the client's own job photos, which always beat stock):

1. Put the full-size photo in `originals/` (outside `site/`, so it is never published).
2. Edit the `JOBS` list at the top of `tools/make-images.mjs`: the source
   file, the shape (`ratio`) and which part of the photo to keep (`crop`:
   left, top and width as fractions of the photo).
3. Run `node tools/make-images.mjs` (or `node tools/make-images.mjs svc-mowing`
   for one job). It writes a WebP and a JPG at each width into `site/images/`
   using headless Chrome, so no extra software is needed.
4. Point the `<picture>` in `index.html` at the new files (and, for the hero,
   the two `<link rel="preload">` lines in the `<head>`), and update the `alt` text.

How the photos are set up:

- **Hero**: two crops of one photo. Below 700px a closer crop (`hero-phone`,
  6:5), from 700px the wide crop (`hero-wide`). Up to 999px the photo is a band
  at the top that fades into deep green, with the text on solid green below it;
  from 1000px the photo fills the hero behind the text under a deep green
  overlay. Preloaded with `fetchpriority="high"`, never lazy-loaded.
- **Services**: 16:9, 480px and 800px wide, `loading="lazy"`, with `sizes` so a
  phone downloads the 800px file only on a sharp (2x) screen.
- **Formats**: WebP first, JPG fallback. AVIF would be a little smaller, but
  Chrome cannot encode it; add AVIF with a tool such as squoosh.app if wanted
  (a `<source type="image/avif">` line before the WebP one).
- **Before/after**: replace each `.ba-placeholder` `<div>` with an `<img>` of
  the same 4:3 shape (same spot, same framing for both photos of a pair) and
  move the `aria-label` text into `alt`. Never pair two unrelated stock photos
  as a fake before/after.
- **Owner**: replace the `.photo-placeholder` `<div>` with the owner's photo
  (1:1 on phones, 4:5 on desktop, centred on the face) and delete the
  "Photo slot" tag. Never use a stock face for the owner or next to a review.
- Avoid photos with a readable house number, brand, logo, business sign or
  licence plate. (The first hero candidate showed a house number, so the
  alternative photo is used instead. It stays in `originals/`, which is never published.)

### Image credits

All photos are from Unsplash under the
[Unsplash License](https://unsplash.com/license) (free commercial use,
attribution not required; credited here anyway). Licence check: when the
photos were downloaded (2026-12-01), Larry confirmed that each of the 8 photo
pages said "Free to use under the Unsplash License" and that none was an
Unsplash+ photo.

| File | Source URL | Photographer | Licence |
| --- | --- | --- | --- |
| `hero-wide-*`, `hero-phone-*` (from `originals/hero-alt-modern-grey-house.jpg`) | <https://unsplash.com/photos/a-modern-grey-house-with-a-green-lawn-and-trees-1XRV7Z4lhGo> | Roger Starnes Sr | Unsplash License |
| `svc-mowing-*` (from `originals/service-mowing.jpg`) | <https://unsplash.com/photos/two-men-mowing-and-trimming-a-residential-lawn-BKBRtbcjlxI> | Kenny Perez | Unsplash License |
| `svc-cleanup-*` (from `originals/service-cleanup-rake.jpg`) | <https://unsplash.com/photos/lawn-rake-gathering-autumn-leaves-bvPa0LWrFWY> | Belov Sergey | Unsplash License |
| `svc-aeration-*` (from `originals/service-aeration-grass.jpg`) | <https://unsplash.com/photos/a-close-up-of-a-green-grass-field-hIbeobw4KW8> | engin akyurt | Unsplash License |
| `svc-leaves-*` (from `originals/service-leaf-blower.jpg`) | <https://unsplash.com/photos/a-man-with-a-leaf-blower-in-a-yard-20Xibv0RrDo> | Zhen Yao | Unsplash License |
| `svc-hedge-*` (from `originals/service-hedge-trimming.jpg`) | <https://unsplash.com/photos/person-using-hedge-trimmer-JB-QHEehcwI> | Peter Beukema | Unsplash License |
| `svc-mulch-*` (from `originals/service-mulch.jpg`) | <https://unsplash.com/photos/wood-mulch-and-white-stones-Se0p8ph86Vg> | Hitaishi Ramani | Unsplash License |
| `site/og-image.jpg` (made from the hero photo) | as the hero photo | Roger Starnes Sr | Unsplash License |
| `originals/hero-grey-house-porch.jpg` (not used: visible house number) | <https://unsplash.com/photos/traditional-grey-house-with-a-porch-green-lawn-and-trees-1EXlEKjiNuo> | Roger Starnes Sr | Unsplash License |

## Deploy free to Netlify (drag and drop)

**Only ever deploy the `site` folder.** The rest of the project (`originals/`,
`tools/`, `screenshots/`, this README) must never be published: `originals/`
holds full-size photos, including one with a real house number.

1. Go to <https://app.netlify.com/drop> and sign in (a free account).
2. Drag the **`site` folder** (not the project folder) onto the page. Netlify
   uploads it and gives you a link like `https://random-name.netlify.app`.
3. Site settings: rename the site (for example `maple-main-demo`), and later
   connect the client's own domain under **Domain management**.
4. **Set the site address (also for the demo).** In `site/index.html`, replace
   every `https://your-site.example/` with the real address, for example
   `https://maple-main-demo.netlify.app/` (canonical, `og:url`, `og:image` and
   the JSON-LD block; the `SET AT DEPLOY` comment in the `<head>` marks it).
   Without this, a link shared by text or WhatsApp shows no preview image.
5. To update, drag the `site` folder onto the site's **Deploys** tab again.
   Check the preview: paste the link into a link-preview checker such as
   <https://www.opengraph.xyz/> and confirm the image shows.

Quote form on a live client site: once `data-demo="true"` is removed and
the site is deployed, Netlify finds the form by itself (it has
`data-netlify="true"`). Submissions appear under **Forms** in the Netlify
dashboard; add an email notification there so the owner gets each request.
The free plan includes a monthly allowance of submissions. The hidden
`company-website` field is a spam trap; leave it in.

GitHub Pages and Cloudflare Pages work too: publish **only the `site` folder**
(for Cloudflare Pages, set the output directory to `site`). Only the form
needs Netlify; elsewhere use another form service or keep the phone call as
the main action.

## Check it after changes

```
node tools/check-site.mjs
```

It serves `site/` on 127.0.0.1 by itself (no separate server needed), needs
Node 22 or newer and Google Chrome (or Edge), and nothing else. It takes about
five minutes. At 320, 375x667, 375x812, 390x844, 768, 1100 and 1440 px it checks:

- horizontal scroll, console errors, failed requests, broken images, page weight
- hero text contrast measured on the rendered photo, and the colour-token pairs
- keyboard focus: real Tab presses through the whole page (Shift+Tab too at
  375x812 and 1440); fails if any focused item is even partly hidden under the
  sticky header or the call bar
- the call bar: never over the hero buttons, shown once they scroll off, and
  visible when JavaScript is off
- the smallest text (fails under 12px), the mobile menu, the before/after
  slider (real key presses), the demo form (blocked when empty, demo message
  when valid, nothing sent) and reduced motion
- the thanks page, the share tags, landmarks, and that `originals/`,
  `tools/`, `screenshots/` and `README.md` are **not** reachable on the served site

It saves screenshots into `screenshots/` (prefix `after-v3.1`; set `PREFIX`
to change it), prints a JSON report and ends with `"verdict": "PASS"` or
`"FAIL"` plus the list of failures. To check a site that is already served,
pass its address: `node tools/check-site.mjs http://127.0.0.1:8123/`.

## Icons and share image

`site/favicon.svg` is the source of the icons. `tools/og-image.html` is the
source of the share image (name, headline, phone, the "Sample website" tag;
delete that tag for a real client). After editing either, run:

```
node tools/make-share-assets.mjs
```

It writes `site/og-image.jpg`, `site/favicon-32.png` and
`site/apple-touch-icon.png` (square; phones round the corners themselves).

## Accessibility and speed notes

- WCAG 2.2 AA targets: colour pairs checked at 4.5:1 or more for text,
  visible focus rings (blue on light, gold on dark), one `h1` and an
  ordered heading outline, labelled form fields, a skip link, 44px+ tap targets,
  and no text under 12px.
- Focus is never hidden under the sticky header or the call bar:
  `scroll-padding` in `styles.css` keeps a focused item clear of both.
- The call bar hides while the hero's own call and quote buttons are on
  screen, and slides in once they scroll off. While hidden it is also out of
  the Tab order. Without JavaScript it simply stays visible.
- The before/after slider is a native range input: mouse, touch, arrow keys,
  Home and End all work, and screen readers announce the split.
- The only motion is a gentle fade-in as sections scroll into view, colour
  transitions on hover and the call bar sliding in; all are off when the
  visitor's device asks for reduced motion. Nothing loops.
- Without JavaScript the page still works: menu links stay visible, nothing
  is hidden, the call bar shows, and the form uses the browser's own validation.
- Page weight: see the check script's `firstLoadWeight` and
  `afterScrollWeight` for the measured totals (images and fonts included).
