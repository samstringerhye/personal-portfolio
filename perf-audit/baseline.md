# Performance baseline

Recorded 30 November 2026 against the live site (https://samstringerhye.com), before any changes.
Source at commit `fb24ac1` on `main`.

## How it was measured

- **Lighthouse 13.6** (Google's page-speed audit) from the command line, headless Chrome on an
  Apple Silicon Mac over a home connection. Performance category only.
- **Mobile** uses Lighthouse's default phone profile: a mid-range Android phone, slowed CPU (4x)
  and a simulated slow 4G connection. **Desktop** uses its desktop preset.
- 3 runs per page per profile; the table shows the median of each number.
- The password-protected case study (`/work/wab-2026`) can't be audited by Lighthouse because the
  gate answers with a "401 unauthorized" status, which Lighthouse treats as a failed load. Its gate
  page was measured with plain HTTP requests instead (see below).

Terms used:

- **Score**: Lighthouse's 0–100 performance score.
- **FCP** (first contentful paint): when anything first appears.
- **LCP** (largest contentful paint): when the main content appears.
- **CLS** (cumulative layout shift): how much the layout jumps while loading. Under 0.1 is good.
- **TBT** (total blocking time): how long the page is too busy to respond while loading. It is
  Lighthouse's stand-in for responsiveness.
- **SI** (speed index): how quickly the screen fills in.
- **TTFB** (time to first byte): how long the server takes to start answering.
- **Transfer**: everything downloaded, compressed, as Lighthouse counts it. It leaves out code
  that runs in background workers (the 3D engine; about 220 KB more on pages with 3D devices).

## Lighthouse, live site (median of 3)

| Page | Form | Score | FCP | LCP | CLS | TBT | SI | TTFB | Transfer |
|---|---|---|---|---|---|---|---|---|---|
| home | mobile | 84 | 0.9 s | 4.5 s | 0.000 | 13 ms | 1.8 s | 58 ms | 3626 KB |
| home | desktop | 99 | 0.3 s | 0.9 s | 0.000 | 0 ms | 0.6 s | 53 ms | 3631 KB |
| about | mobile | 99 | 1.0 s | 2.1 s | 0.000 | 53 ms | 1.3 s | 45 ms | 263 KB |
| about | desktop | 100 | 0.3 s | 0.4 s | 0.000 | 0 ms | 0.4 s | 43 ms | 270 KB |
| amica | mobile | 100 | 0.9 s | 0.9 s | 0.000 | 55 ms | 2.5 s | 73 ms | 3400 KB |
| amica | desktop | 99 | 0.3 s | 0.9 s | 0.000 | 0 ms | 1.0 s | 42 ms | 3622 KB |
| bespoke | mobile | 100 | 0.9 s | 0.9 s | 0.000 | 70 ms | 2.6 s | 57 ms | 1032 KB |
| bespoke | desktop | 99 | 0.3 s | 0.8 s | 0.000 | 0 ms | 0.9 s | 50 ms | 1054 KB |
| cvs | mobile | 98 | 0.9 s | 0.9 s | 0.000 | 160 ms | 2.4 s | 41 ms | 1643 KB |
| cvs | desktop | 100 | 0.3 s | 0.3 s | 0.000 | 0 ms | 1.0 s | 55 ms | 1683 KB |
| frontier | mobile | 74 | 0.9 s | 8.9 s | 0.000 | 24 ms | 3.2 s | 78 ms | 3218 KB |
| frontier | desktop | 95 | 0.3 s | 1.4 s | 0.000 | 0 ms | 1.2 s | 77 ms | 2725 KB |
| samsung | mobile | 78 | 0.9 s | 6.0 s | 0.000 | 92 ms | 2.8 s | 62 ms | 2156 KB |
| samsung | desktop | 97 | 0.3 s | 1.1 s | 0.000 | 0 ms | 1.0 s | 53 ms | 2082 KB |

Case study pages: amica = `/work/amica-design-system`, bespoke = `/work/bespoke-design-studio`,
cvs = `/work/cvs-redesign`, frontier = `/work/myfrontier-app`, samsung = `/work/samsung-redesign`.

### What the largest paint is on each page (mobile)

| Page | LCP element | What holds it back |
|---|---|---|
| home | A line of the intro bio | The bio is hidden until its line-by-line reveal script runs |
| about | The portrait photo | Nothing much: 2.1 s |
| amica, bespoke, cvs | The case study's fact list | Nothing: 0.9 s |
| frontier | The nav logo, once its entrance plays | A 1.1 MB PNG phone screen downloads first |
| samsung | The flat device screen in the hero | 1.1 MB of PNG navigation screenshots download first |

## Transfer by kind, mobile (KB, compressed, one median run)

| Page | HTML | Scripts | Fonts | Images | Video | 3D models | Total |
|---|---|---|---|---|---|---|---|
| home | 26 | 129 | 74 | 841 | 1 | 2550 | 3625 |
| about | 19 | 103 | 74 | 62 | 0 | 0 | 263 |
| amica | 29 | 120 | 74 | 434 | 708 | 2030 | 3400 |
| bespoke | 32 | 120 | 74 | 280 | 0 | 521 | 1032 |
| cvs | 28 | 120 | 74 | 331 | 0 | 1084 | 1641 |
| frontier | 30 | 172 | 74 | 1928 | 0 | 993 | 3216 |
| samsung | 26 | 121 | 74 | 1275 | 0 | 655 | 2156 |

The 3D device models are the largest single cost on most pages, and they are sent uncompressed
(see findings).

## Responsiveness (INP)

INP (interaction to next paint) is how long the page takes to visibly react to a tap or click.
Lighthouse's page-load audit doesn't measure it, and the site has too little traffic for Google's
real-user data.

- In a real Chrome window (the in-app browser, unthrottled), opening and closing the phone menu
  and the footer's Pause motion button all responded in under 16 ms, one frame.
- A scripted headless test reported 600–1,600 ms for the same buttons. That was an artifact:
  headless Chrome draws the 3D devices in software, which stalls every frame, and the button's own
  work took under 1 ms. Those numbers are not used.
- TBT, the loading-time stand-in, is 0–160 ms everywhere, so nothing blocks taps for long.

## Navigation between pages (View Transitions)

Time from clicking a link to the next page being ready (`astro:page-load`), median of 3, scripted:

| From | Phone (4x slower CPU) | Desktop |
|---|---|---|
| Home → first case study | 846 ms | 658 ms |
| About → home | 373 ms | 299 ms |
| Case study → home | 168–174 ms | 82–151 ms |

Home → case study includes the deliberate scroll that lines the card up with the case study hero
before the device glides across (about 0.5 s by design), so most of that time is the animation,
not waiting.

## Build output per page (`npm run build`)

Sizes are uncompressed on disk unless marked. CSS is inlined into every page's HTML.

| Page | HTML | HTML gzipped | Inline CSS | Page scripts | Images in page (default size) |
|---|---|---|---|---|---|
| home | 120 KB | 22 KB | 79 KB | 54 KB (17 files) | 227 KB (6) |
| about | 80 KB | 15 KB | 62 KB | 40 KB (12 files) | 293 KB (53, mostly small logos) |
| amica | 118 KB | 25 KB | 81 KB | 53 KB (15 files) | 1,455 KB (17) |
| bespoke | 137 KB | 27 KB | 88 KB | 53 KB (15 files) | 1,689 KB (25) |
| cvs | 116 KB | 24 KB | 80 KB | 53 KB (15 files) | 2,449 KB (15) |
| frontier | 160 KB | 26 KB | 79 KB | 56 KB (16 files) | 1,677 KB (8) |
| samsung | 106 KB | 22 KB | 79 KB | 53 KB (15 files) | 2,829 KB (8) |

"Images in page" is the largest version of each image; phones download smaller versions through
`srcset`. All case study images are lazy-loaded and have width and height set.

Shared assets:

| Asset | Size on disk | Compressed (Brotli) |
|---|---|---|
| 3D engine in the device worker | 587 KB | 124 KB |
| 3D engine in the homepage dot-field worker | 458 KB | 95 KB |
| GSAP (animation library) | 69 KB | 24 KB |
| ScrollTrigger | 42 KB | 15 KB |
| Lottie player (case studies with Lottie) | 165 KB | 40 KB |
| Fonts: DM Sans latin / latin-ext, Perfectly Nineties light / italic | 61 / 31 / 12 / 13 KB | already compressed (woff2) |
| 3D models (`/motion/models`, 6 files) | 3.3 MB total | sent uncompressed |
| Videos: amica anthem.mp4, frontier router.mp4 | 707 KB, 190 KB | H.264, 960 px wide |
| Résumé PDF | 84 KB | |
| OG (share) image | 31 KB, 1200 × 630 JPEG | |

## Password gate page (`/work/wab-2026`)

| Measure | Value |
|---|---|
| Status | 401 (as designed) |
| HTML size | 95 KB, **sent uncompressed** |
| Server time | ~100 ms |
| Hero image | Resized on request by the Worker, eager with high priority |

## Cloudflare

| Check | Result |
|---|---|
| HTML caching | `max-age=0, must-revalidate`, served from Cloudflare's cache (`HIT`) |
| Hashed `/_astro/*` files | `max-age=31536000, immutable` (one year) |
| `/fonts/*` | one year, immutable |
| `/motion/*` (screens, models, video) | one day, then revalidate |
| Compression | Brotli on HTML, CSS, JS. **Not** on `.glb` 3D models. **Not** on the 401 gate page |
| HTTP/3 | Advertised (`alt-svc: h3`) |
| www → apex | One 301 redirect, straight to `https://samstringerhye.com/` |
| http → https | One 301 redirect |
| Third-party scripts | Cloudflare Web Analytics beacon (10 KB), Cloudflare bot-detection script (`/cdn-cgi/challenge-platform/.../jsd/main.js`, 17 KB, 120–260 ms of main-thread work on mobile), Cloudflare Speed Brain prefetch rules |
