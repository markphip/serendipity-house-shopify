# Homepage slideshow loading

## Baseline and scope

Merchant-reported production mobile PageSpeed baseline: Performance 76, LCP 5.4 s,
FCP 1.1 s, TBT 100 ms. This is context, not a comparable preview-theme median.
Branch `perf/homepage-slideshow-loading` starts at merged main `b49a1c5`.

No uploaded images, product galleries, collection layouts, catalog records,
third-party apps or published themes are modified.

## Implementation

- [Slideshow markup](../sections/slideshow.liquid) renders one `<picture>` per
  slide instead of two CSS-switched images. Its first slide has responsive
  `src`/`srcset`, `loading="eager"` and `fetchpriority="high"` in initial HTML.
  The browser selects a separate mobile source at the existing 700 px breakpoint.
  No image preload is added, avoiding a desktop preload competing with mobile.
- Later slides retain lazysizes with deferred `data-srcset` on both image and
  mobile source. The first image has no lazysizes class or deferred attributes.
  Explicit `sizes` matches District's full-width or 1180 px contained layout.
  Candidates are unique, capped at intrinsic width and at 2400 px desktop /
  1200 px mobile. Width/height and fractional aspect-ratio padding preserve each
  source's geometry. Desktop-only, mobile-only and empty-image placeholders work.
- Overlay markup, merchant links/buttons, block editor attributes, video IDs and
  mobile video-autoplay policy are unchanged. One picture has one accessible
  image: alt text comes from desktop, or mobile if desktop is absent.
- [Slideshow initialization](../assets/theme.js) no longer rewrites sources on
  resize or adds lazy classes to all images on editor selection. Flickity is not
  an image-loading owner for this section. A single image skips Flickity outside
  the editor; placeholder navigation and the touch-handler target attribute are
  removed so a static banner does not intercept scrolling. Multiple slides,
  video configurations and theme-editor sessions retain Flickity. Selection,
  deselection and unload guard against absent instances.
- Only the slideshow assignment was synchronized in [the shipped
  asset](../assets/theme.min.js) with local TypeScript AST refactoring; unrelated
  bundled code, including the product fullscreen handler, is byte-preserved.
  The replacement is printed without comments rather than reminifying the full
  legacy bundle (local minifier installation was unavailable). The gzip payload
  increases by 291 bytes (21,478 to 21,769 bytes).

## Automated validation

- `ruby -W0 tests/slideshow_images_test.rb`: 6 tests / 86 assertions. Native
  discovery, art direction, deferred secondary sources, intrinsic caps,
  placeholders, geometry, overlay/link preservation and video poster settings.
- `node --test tests/slideshow_initialization_test.js tests/product_image_fullscreen_test.js tests/lighthouse-report.test.mjs`:
  12 passing tests, including lifecycle checks against readable and shipped assets.
- `ruby -W0 tests/product_primary_images_test.rb`: 6 tests / 172 assertions pass;
  no product gallery code changed.
- Shopify CLI 5.0.1 Theme Check: 113 errors / 453 warnings before, 109 errors /
  443 warnings after. No new diagnostic occurrences (file/check/severity/message
  multiset comparison, ignoring line shifts); the slideshow has no diagnostics.
  The whole-theme command still exits nonzero for legacy debt.
- Local Shopify Liquid validation passes for slideshow Liquid and both JavaScript
  assets with instrumentation disabled. JavaScript syntax, workflow YAML parsing
  and `git diff --check` pass.

## Browser validation

- Verified PR preview theme `169968730337` identifies itself as unpublished.
  Fixed-viewport headless Edge checks, cache disabled, request exactly one first
  slideshow candidate through initialization: 400 px at 390 px / DPR 1, 800 px at
  390 px / DPR 1.75, and 1200 px at 1280 px / DPR 1. The desktop image slot is
  1180 px wide. No fallback-900 or legacy RIAS duplicate is requested.
- With JavaScript disabled at 390 px, the first image remains visible and requests
  one 400 px candidate directly from HTML.
- Locally rendered Liquid fixtures using shipped slideshow JS, vendor/lazysizes
  bundles and District CSS select only the matching desktop/mobile image.
  Different source aspect ratios reserve the expected space (portrait 1.5
  height/width on mobile, landscape 0.4167 on desktop).
- Multi-slide fixtures pass five-second autoplay, mobile dots, desktop arrows,
  lazy loading after selection, source switching on resize, editor block
  selection and teardown. Native first-image classes/sources remain outside
  lazysizes ownership.
- Touch emulation advances both baseline and candidate from slide 0 to slide 1
  with identical input. The fixture includes District's existing global
  touchmove guard; without it the browser cancels pointer dragging. That global
  handler is unchanged; static single images no longer match its carousel target.
- Simulated editor initialize/unload/reload/add/select/reorder/remove checks pass.
  These are local DOM lifecycle checks, not a merchant-admin editing session.
  Video fixtures retain Flickity and expected YTPlayer parameters on mobile and
  desktop; the player is stubbed to avoid external playback. Unit tests also cover
  mobile autoplay disabled. Real-device gestures and real YouTube playback remain
  prudent pre-merge checks.

## Performance comparison

[The existing PR workflow](../.github/workflows/lighthouse-pr.yml) also measures
the homepage on mobile and desktop, retaining both mobile product controls.
Three interleaved before/after runs use isolated, verified unpublished themes,
Lighthouse 12.8.2, simulated throttling and cold browser cache.
[The report](../scripts/lighthouse-report.mjs) includes median Performance, LCP,
FCP, CLS and TBT, with raw JSON retained as workflow artifacts.

[PR #27 comparison run](https://github.com/markphip/serendipity-house-shopify/actions/runs/46312553611)
completed successfully. Baseline `b49a1c5` versus proposed merge `dbe6470`
(implementation commit `234186f`), Lighthouse 12.8.2 / Chrome 158.0.8127.36:

- **Homepage mobile:** Performance 44 to 50; median LCP **8.34 s to 5.49 s
  (-34.3%)**; FCP 3.16 s to 2.84 s; TBT 1362 ms to 1314 ms; CLS 0.027 unchanged.
- **Homepage desktop:** Performance 91 to 93; median LCP **1.85 s to 1.52 s
  (-17.7%)**. FCP 0.84 s to 0.85 s, TBT 76 ms to 85 ms, CLS 0.001 to 0.002.
  The small absolute changes in these secondary metrics are reported, not hidden;
  desktop LCP and overall score improve.
- Unchanged product controls: Boughs of Holly LCP 7.21 s to 7.36 s (+2.1%);
  Simply White LCP 6.97 s to 6.83 s (-2.0%). This illustrates background lab noise.
- All six candidate homepage audits pass LCP request discovery: eager loading,
  high fetch priority and initial-document discoverability. The baseline image's
  initiator is script/lazysizes; the candidate's initiator is the HTML parser.
  Each homepage audit records exactly one slideshow image request.
- Assertions against raw reports confirm at least 20% lower mobile median LCP,
  improved desktop median LCP and non-decreasing Performance scores. The target
  is met in this preview comparison. Both temporary comparison themes were
  deleted by the workflow; the separate unpublished PR preview remains for review.

These are preview lab results, not a fresh production PSI result or field data.
Preview mobile TBT is much higher than the supplied production baseline; compare
within this controlled workflow, not across the two environments. Other
resources/rendering work still limit LCP. The follow-up commit changes
documentation only.

## Regression risks and acceptance checks

- Verify one first-slide request at fixed mobile/desktop viewports through
  lazysizes and Flickity initialization, no hidden alternate download, and
  correct source switching on resize. Crossing 700 px or increasing DPR can
  legitimately request another candidate.
- Exercise autoplay, arrows/dots, swipe, first/secondary video slides, mobile
  video autoplay both ways, and theme-editor add/remove/reorder/select/reload.
  The single-image path intentionally removes meaningless carousel controls.
- Mobile/desktop aspect ratios may differ; Flickity's existing image-load and
  resize handling is retained. Static `sizes` must be revisited if District's
  1180 px layout cap changes.
- Third-party apps and consent behavior remain untouched and can still
  influence LCP/CLS.
