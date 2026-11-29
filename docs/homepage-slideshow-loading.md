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
  legacy bundle (local minifier installation was unavailable).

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

## Performance comparison

[The existing PR workflow](../.github/workflows/lighthouse-pr.yml) also measures
the homepage on mobile and desktop, retaining both mobile product controls.
Three interleaved before/after runs use isolated, verified unpublished themes,
Lighthouse 12.8.2, simulated throttling and cold browser cache.
[The report](../scripts/lighthouse-report.mjs) includes median Performance, LCP,
FCP, CLS and TBT, with raw JSON retained as workflow artifacts.

Comparable medians and browser checks are pending the PR run. A meaningful target
is at least 20% lower mobile median LCP, with no material desktop regression.
The supplied production LCP is not used as the comparison baseline or as proof
of improvement.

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
