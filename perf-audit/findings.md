# Performance findings

Measured 30 November 2026. Numbers come from `baseline.md` unless noted. Ranked by how much each
fix would help a real visitor, highest first.

**Short version:** the site is already fast where it counts. Text and layout appear in under a
second on every page, nothing jumps (layout shift is 0 everywhere), and taps respond within a
frame. What slows it down is weight: 3D device models that Cloudflare sends uncompressed, and a
few photo-like phone screens exported as PNG. Two Cloudflare settings and two image decisions
would do most of the good. Neither of the Cloudflare ones touches how anything looks.

Terms: **LCP** is when the main content appears; **TBT** is how long the page is too busy to
respond while loading; **main thread** is the one lane the browser uses to run scripts and draw the
page, so work there delays everything else. Fuller definitions are in `baseline.md`.

## Ranked list

| # | Issue | Fix | Gain | Effort | Look or motion risk | Status |
|---|---|---|---|---|---|---|
| 1 | 3D models sent uncompressed | Cloudflare compression rule | ~0.9 MB off the homepage | Done | None | **Done** (Cloudflare API, with your OK) |
| 2 | Photo-like phone screens exported as PNG (Frontier, Samsung, Whataburger) | WebP at the site's usual quality | Frontier 3.2 → 2.0 MB, Samsung 2.1 → 1.2 MB on phones | Done | Compressed, not pixel-exact; no visible difference at 3× zoom | **Done** (approved) |
| 3 | Cloudflare bot-detection script on every page | Turn off JavaScript detections | 120–260 ms less busy time per page on phones | Done | None | **Done** (Cloudflare API, with your OK) |
| 4 | Homepage's main content waits on the bio's reveal script | Reveal the bio from first paint, like the headline | Mobile LCP likely 4.5 s → ~1 s | 30 min | Yes: changes the bio's reveal | **Ask** |
| 5 | Password gate page sent uncompressed | Tried compressing it in the Worker; didn't hold in production | 95 KB → 19 KB if solved | — | None | **Undone** |
| 6 | The 3D engine downloads twice on the homepage | One worker file for both, downloaded once | 219 → 126 KB compressed on the homepage | Done | None | **Done** (with your OK) |
| 7 | iPhone model carries large textures | Shrink its textures | Up to ~350 KB on every page with an iPhone | 1 hour | Yes: texture detail | **Ask** |
| 8 | Device screen images on the homepage are desktop-sized | Phone-sized versions for the cards | 70–185 KB on the homepage | 1–2 hours | Yes: they grow into the case study hero | **Ask** |
| 9 | Footer marquee's dot drift ran while off screen | Hold it when off screen; stop the double start | Less background work while reading | Done | None | **Done** |
| 10 | `/motion/*` files cached for only a day | Fingerprint file names, cache for a year | Fewer re-checks for return visitors | 1–2 hours | None | Later |
| 11 | Bespoke screens off center (stray gap from `<picture>`) | Hide `<source>` from layout | Layout fix, not speed | Done | Moves Bespoke screens to center | **Done** (approved) |

Everything else checked out; see "Checked and fine" at the end.

---

## 1. 3D models are sent uncompressed (done)

**Done 30 November 2026.** Compression rule "Compress 3D models" created through the Cloudflare
API. Live check: MacBook 1,035 → 530 KB, iPhone 992 → 805 KB, Galaxy phone 324 → 205 KB, and the
unpacked files are byte-identical to the originals.

**What's wrong.** The device models (`.glb` files) are the heaviest thing on most pages: 2.5 MB on
the homepage, 2.0 MB on Amica. Cloudflare only compresses a fixed list of file types, and 3D models
(`model/gltf-binary`) aren't on it, so they go out at full size. Every other text-like file on the
site is compressed with Brotli.

**Evidence.** `curl` on the live site: no `content-encoding` header on any `.glb`. Compressing
them locally:

| Model | Now | Compressed | Pages |
|---|---|---|---|
| macbook-air-15 | 1,035 KB | 517 KB | home, Amica |
| iphone-17-pro | 992 KB | 795 KB | home, Amica, CVS, Frontier |
| galaxy-s22-ultra | 324 KB | 199 KB | home, Samsung |
| galaxy-tab-s8-ultra | 329 KB | 163 KB | Samsung |
| galaxy-z-fold8 | 194 KB | 110 KB | home, Bespoke |
| macbook-air-m2 | 89 KB | 59 KB | CVS |

Homepage models: 2,545 KB → about 1,620 KB. Amica: 2,027 KB → about 1,310 KB.

**Fix (Cloudflare dashboard, about 5 minutes).** Brotli and Gzip are both decoded by every
browser automatically; the files themselves don't change.

1. Cloudflare dashboard → `samstringerhye.com` → **Rules** → **Overview** → **Create rule** →
   **Compression Rule**.
2. Rule name: `Compress 3D models`.
3. **When incoming requests match**: Custom filter expression. Field **Media Type**, operator
   **equals**, value `model/gltf-binary`. (Expression editor:
   `(http.response.content_type.media_type eq "model/gltf-binary")`)
4. **Compression options**: **Enable Brotli and Gzip compression**.
5. **Deploy**.

Check afterwards:
`curl -sI -H 'Accept-Encoding: br' https://samstringerhye.com/motion/models/macbook-air-15.glb`
should show `content-encoding: br`.

**Gain.** ~0.9 MB less on the homepage, ~0.7 MB on Amica, ~0.3 MB on Samsung and CVS. The models
load after the page appears, so scores move little, but on a phone connection the 3D devices show
up sooner and use less data. **Risk:** none.

## 2. Photo-like phone screens exported as PNG

**What's wrong.** Some panels on Frontier and Samsung use `format="png"`, a lossless format meant
for flat graphics. Several of these are full of photography and gradients, where PNG is very
large. On Frontier, the dashboard screen (a photo of a man in a VR headset) is a 750 px wide PNG
weighing **1.1 MB**; Astro's re-save made it slightly bigger than the source. Every other image on
the site goes out as AVIF or WebP at a fraction of the size.

**Evidence (Lighthouse, mobile).**

- Frontier: 1.9 MB of images; Lighthouse estimates 1,373 KB of savings, 1,029 KB from that one
  screen. LCP 8.9 s, the slowest page on the site. The page's largest text waits behind the
  download in Lighthouse's model of a phone connection.
- Samsung: 1.3 MB of images, three PNG navigation screenshots at 290–495 KB each. Estimated
  savings 681 KB. LCP 6.0 s.

Lossless WebP would be pixel-identical and half the size (tested on the Samsung files: 1,731 KB →
824 KB), but Astro's image tool can't produce lossless WebP, so that would mean custom build code.

**Fix (needs your OK).** Remove `format="png"` from those panels so they go through the same
AVIF/WebP pipeline as the rest of the site (quality 80). Option B: keep PNG for the flat UI
screens with fine text (Samsung's navigation, the button family) and switch only the
photographic Frontier screens.

**Gain.** Frontier on phones: roughly 1.3 MB lighter, and its LCP should drop from 8.9 s toward
the 1–2 s the other case studies get. Samsung: roughly 0.7 MB lighter. **Risk:** these become
compressed images rather than pixel-exact copies. At quality 80 the rest of your case studies
already look this way; small UI text can soften slightly under close inspection.

**Update, done with your OK.** All `format="png"` panels (Frontier, Samsung, and the
password-protected Whataburger case study) now go out as WebP at quality 80. Results, local
Lighthouse, median of 3:

| Page | Form | Transfer before → after | Score | LCP |
|---|---|---|---|---|
| frontier | mobile | 3,172 → 1,959 KB | 77 → 76 | 6.6 → 6.6 s |
| frontier | desktop | 2,679 → 1,952 KB | 97 → 97 | 1.3 → 1.3 s |
| samsung | mobile | 2,118 → 1,156 KB | 87 → 87 | 4.0 → 3.9 s |
| samsung | desktop | 2,045 → 1,184 KB | 99 → 99 | 0.8 → 0.9 s |

The Frontier dashboard screen went from 1.1 MB to 65 KB. **My LCP prediction was wrong:** with
the PNGs gone, the largest paint on these pages waits on the hero itself (the nav logo's
entrance on Frontier, and the 3D device fading in once its model has loaded on Samsung).
Lighthouse's phone model counts the uncompressed 3D model downloads in that wait, so the
Cloudflare compression rule (item 1) is the next lever on these two scores. Real downloads are
still 1–1.2 MB lighter per page.

Checked against the live PNG versions at 390 px (3× pixel density) and 1440 px (2×): panel
layout identical to the pixel, average pixel difference under 0.5 % per panel, no visible
difference in text or photos in close-up crops. Whataburger's transparent screens keep their
transparency.

I used plain WebP rather than the AVIF + WebP `<picture>` the other panels use. The `<picture>`
version added 32 px of stray space between stacked screens on phones (see item 11, since fixed).

## 3. Cloudflare's bot-detection script runs on every page (done)

**Done 30 November 2026.** Bot fight mode was already off; JavaScript detections was the switch
adding the script. Turned off through the Cloudflare API. Live check: no `challenge-platform`
request on any page.

**What's wrong.** Cloudflare injects a script (`/cdn-cgi/challenge-platform/.../jsd/main.js`)
that fingerprints visitors to spot bots. It isn't in your code; Cloudflare adds it when **Bot
Fight Mode** or **JavaScript detections** is on.

**Evidence.** Lighthouse, mobile: 120–260 ms of main-thread work per page, the largest single
script cost on several pages (more than GSAP on About). 17 KB.

**Fix (Cloudflare dashboard, about 2 minutes).** Cloudflare dashboard → `samstringerhye.com` →
**Security** → **Settings**, then filter by **Bot traffic**. Turn **Bot fight mode** off (on the
Free plan it brings JavaScript detections with it). If a separate **JavaScript detections** switch
is listed there, turn it off too.

Check afterwards: view the page source of the homepage in a private window; there should be no
`/cdn-cgi/challenge-platform/` script.

**Gain.** 120–260 ms less work on every page load on phones, so the page settles sooner. **Risk:**
none visually. You lose Cloudflare's automatic bot blocking. A static portfolio has little to
protect; the password gate keeps its own attempt limit.

## 4. The homepage's main content waits on a script

**What's wrong.** The largest thing on the homepage is the intro bio. It starts hidden and appears
line by line once its script has loaded, the fonts are ready and the text has been split into
lines. On a slow phone that's 4.5 s in Lighthouse, the reason the homepage scores 84 on mobile
instead of the high 90s. Desktop is fine (0.9 s).

**Evidence.** Lighthouse mobile: LCP 4.5 s in all three runs, the LCP element is a `reveal-line`
inside the bio, and all of the delay is "element render delay" (the content is downloaded but
not yet shown).

**Tried and dropped (no change to the motion).** I had the bio's animation code download
alongside the page instead of after it. It moved the homepage's LCP by about 20 ms, within the
noise between runs, so I reverted it rather than leave a change that buys nothing. The delay is
the reveal itself, not the download.

**Real fix (needs your OK).** Have the bio start visible and animate from first paint in CSS,
the way the headline already does, instead of waiting for the line-splitting script. That would
likely bring mobile LCP near 1 s. **Risk:** the bio's line-by-line reveal would become a
word-by-word or whole-block reveal, or start as soon as the page paints instead of after the
headline. That's a motion change, so it's your call.

## 5. Password gate page sent uncompressed (tried, undone)

**What's wrong.** `/work/wab-2026` answers with its password form and a 401 status. Cloudflare
sent that HTML at 95 KB uncompressed, where every other page is compressed (a 404 page, for
example, is 15 KB).

**What I tried.** The Worker marked the gate page for compression. In Cloudflare's local runtime
that took it from 94 KB to 19 KB. Deployed, it made no difference: the live page still arrived at
95 KB uncompressed, even though the Worker's other header on that response showed the code ran.
Cloudflare's live network seems to drop compression on this response, most likely because of the
401 status (unconfirmed). The change was reverted rather than left as code that does nothing.

**Option left.** Serve the gate page with a normal 200 status. The form would look and work the
same, but search engines and link checkers would lose the "needs a password" signal. Not done.

## 6. The 3D engine downloads twice on the homepage (done)

**What's wrong.** The homepage dot field and the device scenes each run in their own background
worker, and each worker bundles its own full copy of three.js (the 3D library): 95 KB and 124 KB
compressed. About 95 KB of that is duplicated.

**Done.** Both pieces now start their workers from one shared file (`three.worker.ts`), which
bundles three.js once. The dot field and the devices each still get their own worker, named for
its job, so nothing about how they run changed.

- Homepage: two worker files, 95 + 124 KB compressed, became one at 126 KB. **93 KB less.**
- Case studies: the device worker grows by 2 KB, but it's the same file the homepage already
  cached, so a visitor arriving from the homepage downloads nothing new.
- Checked at 390 px and 1440 px: dot field and all device scenes come up in 3D, one worker file
  loads, no errors, and the device still carries from a homepage card into the case study hero.
- Lighthouse doesn't count worker downloads and this one loads after the page appears, so the
  homepage's Lighthouse numbers are unchanged (94 mobile, 100 desktop, locally).

## 7. The iPhone model's textures are large

**What's wrong.** `iphone-17-pro.glb` barely compresses (992 KB → 795 KB) because most of it is
already-compressed texture images: two are 221 KB and 130 KB. It appears on four pages.

**Fix (needs your OK).** Re-export its textures at a smaller size. **Gain:** up to ~350 KB on
every page with an iPhone. **Risk:** visible in close-ups of the phone body and back. Worth
testing against the largest size the iPhone appears at before deciding.

## 8. Device screens on homepage cards are desktop-sized images

**What's wrong.** The screens shown inside the devices on the homepage cards are the same files as
the case study heroes, for example `amica/home.webp` at 1,440 × 2,207 px (197 KB), shown on a
phone at about 216 px wide. Lighthouse estimates 70–185 KB of savings on the homepage.

**Why I didn't change it.** The card's device is the same live element that glides into the case
study hero, where it's shown much larger. Smaller screens would look soft after the transition
unless they're swapped mid-flight. **Ask** if you want this explored.

## 9. Footer marquee (done)

Checked as asked:

- **DOM size:** two rows of four copies each, 8 paragraphs in total. The whole homepage is 461
  elements, well under the 800 where Lighthouse starts to worry. No cost worth cutting.
- **Compositor:** both rows move with `transform` through GSAP, so the browser slides them
  without redoing layout. Good.
- **Offscreen:** the rows pause when the band is off screen. The dotted background's drift (a CSS
  animation) didn't; it kept running all the time. **Fixed:** it now holds while off screen too.
- **Reduced motion:** respected; the rows don't start and the dots don't drift.
- **Footer Pause motion button:** respected by both.
- **Also fixed:** on a first visit the rows could be set up twice (measured, built, thrown away,
  built again). A second start for the same band is now skipped. My first attempt at this removed
  the script's own start, which could leave the rows unstarted; I caught that in the phone-width
  check and corrected it.

**Risk:** none; the band looks and moves the same whenever it's on screen.

## 11. Bespoke's screens sit off center (found while doing item 2)

**What's wrong.** Screen panels that use `<picture>` (AVIF with a WebP fallback) have their hidden
`<source>` tags laid out as empty items, because the panel sets the wrapper to `display:
contents`. Each empty item takes a gap. On Bespoke that pushes the screens 55 px down inside their
panel on phones and about 22 px right of center on desktop.

**Fixed, with your OK.** One line in the panel component now keeps those `<source>` tags out of
layout. Measured on every public case study at 390 px and 1440 px: only Bespoke's four screen
panels move, nothing else changes. On phones each screen now fits its panel exactly (before, it
hung about 50 px past the bottom, cutting off the "Save +" button and the "Start designing" row).
On desktop the space either side is now equal (before, 42 px more on the left).

## 10. `/motion/*` cached for one day

The device screens, models and videos keep the same names between deploys, so they're cached for
a day and then re-checked. Lighthouse flags 340 KB on the homepage. Putting a content fingerprint
in their names would allow a year-long cache like `/_astro/`. Gain is small for a portfolio
(mostly first-time visitors), so I'd leave it.

---

## Checked and fine

- **Layout shift:** 0.000 on every page, mobile and desktop. Images have width and height; fonts
  don't shift anything.
- **Responsiveness:** taps on the menu and Pause motion respond within one frame in a real
  browser. TBT 0–160 ms.
- **Server:** HTML is answered from Cloudflare's cache in 40–80 ms.
- **Fonts:** 4 woff2 files, subset (DM Sans split by language, only the latin file is normally
  needed), `font-display: swap`, the two first-paint fonts preloaded. Nothing to gain.
- **CSS:** inlined into each page, so there are no render-blocking stylesheet requests. About
  12 KB compressed per page, including some case-study rules on the homepage. Not worth splitting.
- **JavaScript:** no third-party libraries beyond Cloudflare's own. GSAP and Lenis wait until the
  browser is idle; Lenis is skipped on touch screens and for reduced motion; three.js and the
  models are skipped on Data Saver and low-memory phones. Astro islands: none; all scripts are
  small page scripts. Nothing that could simply be made static.
- **Images:** case study images are AVIF with WebP fallback (except item 2), have `srcset` and
  `sizes`, and are lazy-loaded. The About portrait is eager with high priority, as it should be.
- **Video:** H.264, 960 px wide, `preload="none"`, poster frames, plays only in view, pauses out
  of view, keeps the poster for reduced motion.
- **View Transitions and prefetch:** links are prefetched on hover, focus and touch (Astro's
  default with View Transitions), and Cloudflare Speed Brain adds its own prefetching. Case study
  → home is ready in 80–170 ms. Home → case study takes 650–850 ms, most of it the deliberate
  0.55 s scroll that lines the card up before the device glides across.
- **Cloudflare delivery:** Brotli on, HTTP/3 on, hashed assets cached for a year, HTML revalidated
  each visit (correct for a site that redeploys). www → apex is a single 301, as is http → https.
- **Résumé PDF:** 84 KB. **Share image:** 31 KB, 1200 × 630. Both fine.
- **Cloudflare Web Analytics:** 10 KB, negligible. Kept.

## Live results after all changes

Same method as `baseline.md` (live site, Lighthouse 13.6, median of 3), measured after the
deploy of this work and the two Cloudflare changes. Covers: PNG → WebP screens, the marquee fix,
the Bespoke spacing fix, 3D model compression and no bot-detection script.

| Page | Form | Score | LCP | TBT | CLS | Transfer |
|---|---|---|---|---|---|---|
| home | mobile | 84 → 85 | 4.5 → 4.4 s | 13 → 48 ms | 0 → 0 | 3626 → 2775 KB |
| home | desktop | 99 → 99 | 0.9 → 0.9 s | 0 → 0 ms | 0 → 0 | 3631 → 2772 KB |
| about | mobile | 99 → 99 | 2.1 → 2.1 s | 53 → 0 ms | 0 → 0 | 263 → 246 KB |
| about | desktop | 100 → 100 | 0.4 → 0.4 s | 0 → 0 ms | 0 → 0 | 270 → 251 KB |
| amica | mobile | 100 → 100 | 0.9 → 1.0 s | 55 → 20 ms | 0 → 0 | 3400 → 2689 KB |
| amica | desktop | 99 → 99 | 0.9 → 1.0 s | 0 → 0 ms | 0 → 0 | 3622 → 2915 KB |
| bespoke | mobile | 100 → 100 | 0.9 → 1.0 s | 70 → 9 ms | 0 → 0 | 1032 → 814 KB |
| bespoke | desktop | 99 → 99 | 0.8 → 0.8 s | 0 → 0 ms | 0 → 0 | 1054 → 834 KB |
| cvs | mobile | 98 → 100 | 0.9 → 1.0 s | 160 → 66 ms | 0 → 0 | 1643 → 1408 KB |
| cvs | desktop | 100 → 100 | 0.3 → 0.3 s | 0 → 0 ms | 0 → 0 | 1683 → 1449 KB |
| frontier | mobile | 74 → 78 | 8.9 → 5.8 s | 24 → 69 ms | 0 → 0 | 3218 → 1800 KB |
| frontier | desktop | 95 → 98 | 1.4 → 1.1 s | 0 → 0 ms | 0 → 0 | 2725 → 1797 KB |
| samsung | mobile | 78 → 91 | 6.0 → 3.5 s | 92 → 65 ms | 0 → 0 | 2156 → 896 KB |
| samsung | desktop | 97 → 99 | 1.1 → 0.8 s | 0 → 0 ms | 0 → 0 | 2082 → 925 KB |

Every page is lighter: 20–58 % less to download, 850 KB less on the homepage. Samsung and
Frontier gained the most on phones. TBT moves up and down by tens of milliseconds between runs;
read those as noise. What still holds the phone scores down is motion by design: the homepage
bio's reveal (item 4) and, on Frontier, the nav logo's entrance, which Lighthouse counts as that
page's main content.

## Before and after

Both columns were measured the same way, on this Mac, against a local copy of the site running in
Cloudflare's own runtime (`wrangler dev`): `main` before, this branch after. Same Lighthouse
settings as the baseline, median of 3. Local numbers run faster than the live site (no network
trip, no Cloudflare bot script), so compare the columns with each other, not with `baseline.md`.

| Page | Form | Score | LCP | TBT | CLS | Transfer |
|---|---|---|---|---|---|---|
| home | mobile | 94 → 94 | 3.0 → 3.0 s | 7 → 0 ms | 0 → 0 | 3589 → 3585 KB |
| home | desktop | 100 → 100 | 0.7 → 0.7 s | 0 → 0 ms | 0 → 0 | 3591 → 3591 KB |
| about | mobile | 98 → 98 | 2.4 → 2.3 s | 7 → 1 ms | 0 → 0 | 230 → 229 KB |
| about | desktop | 100 → 100 | 0.6 → 0.6 s | 0 → 0 ms | 0 → 0 | 235 → 235 KB |
| amica | mobile | 100 → 100 | 0.8 → 0.8 s | 7 → 24 ms | 0 → 0 | 3361 → 3361 KB |
| amica | desktop | 98 → 98 | 1.1 → 1.1 s | 0 → 0 ms | 0 → 0 | 3583 → 3583 KB |
| bespoke | mobile | 100 → 100 | 0.8 → 0.8 s | 54 → 5 ms | 0 → 0 | 996 → 996 KB |
| bespoke | desktop | 99 → 99 | 0.9 → 0.9 s | 0 → 0 ms | 0 → 0 | 1015 → 1015 KB |
| cvs | mobile | 100 → 100 | 0.8 → 0.8 s | 30 → 38 ms | 0 → 0 | 1606 → 1606 KB |
| cvs | desktop | 100 → 100 | 0.2 → 0.2 s | 0 → 0 ms | 0 → 0 | 1648 → 1648 KB |
| frontier | mobile | 77 → 77 | 6.6 → 6.5 s | 14 → 17 ms | 0 → 0 | 3172 → 3172 KB |
| frontier | desktop | 97 → 97 | 1.3 → 1.3 s | 0 → 0 ms | 0 → 0 | 2679 → 2679 KB |
| samsung | mobile | 87 → 88 | 4.0 → 3.9 s | 16 → 48 ms | 0 → 0 | 2118 → 2117 KB |
| samsung | desktop | 99 → 99 | 0.8 → 0.8 s | 0 → 0 ms | 0 → 0 | 2045 → 2045 KB |
| gate page | — | not auditable (401) | | | | 94 → 19 KB HTML locally; unchanged live, reverted (item 5) |

**Reading it honestly:** the code changes on this branch don't move the Lighthouse numbers.
Differences of a few tens of milliseconds in TBT are run-to-run noise. That's expected: the
fixes that were safe to make without touching the look (the marquee's off-screen work, and the
password-page change I later reverted) don't affect page loading, and the "after" runs also included the homepage-intro
change I then reverted because it showed no gain. The big wins are in items 1–4, and they need
either a Cloudflare setting or your OK on a visual change.

What the after-column can't show: the 3D-model and bot-script fixes are dashboard settings. Estimated effect of doing
items 1–3, from the measurements above: homepage about 0.9 MB lighter; Frontier about 2.3 MB
lighter on phones with LCP likely under 2 s; Samsung about 1 MB lighter; 120–260 ms less busy
time on every page on phones.

### Visual check

Pages touched: the homepage (footer marquee) and the password gate page. Screenshotted the `main`
build and this branch at 390 px and 1440 px and compared them: identical apart from where the
marquee happens to be in its loop. No horizontal overflow at either width. On both widths the
marquee rows and dots move while on screen and hold when scrolled away.

## 12. Homepage headline stuttered on launch (done)

**What was wrong.** The headline's word reveal animated a blur. Browsers can only draw an animated
blur on the page's main thread, the same thread that's busy setting the page up in its first
second, so the headline froze and jumped whenever that thread was busy. Lighthouse flagged every
headline word as "not composited" for this reason.

**Evidence.** With the main thread deliberately blocked for 400 ms mid-reveal, the old headline
drew 13–18 distinct frames for its whole reveal; the first frame shown after the block was the
line nearly finished.

**Fix.** Each word now crossfades from a still, pre-blurred copy to its sharp ink while sliding up.
Fades and slides run on the graphics chip, so a busy main thread can't freeze them. The fade
weights were tuned frame by frame against the old reveal (settings `headlineHazeBlur`,
`headlineHazeStrength` and `headlineInkCurve` in the animation config).

**After, live.** Same test: 38 distinct frames every run. The finished headline is pixel-identical
at 390 px and 1440 px, reduced motion shows it at once as before, and screen readers read it once.
Mid-reveal it runs slightly lighter for about a tenth of a second.
