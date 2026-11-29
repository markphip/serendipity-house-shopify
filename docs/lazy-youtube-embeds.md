# Click-to-play YouTube previews

## Agreed scope and description limitation

This PR optimizes the theme-owned YouTube branches in
[Video](../sections/video.liquid) and
[Custom Content](../sections/custom-content.liquid), not arbitrary description
HTML. This narrower scope was explicitly approved after inspecting the theme.
**It does not fix the 46 catalog description embeds or eliminate the collection
description's YouTube downloads.**

Inspection of [product](../sections/product-template.liquid),
[preorder](../sections/product-preorder-template.liquid), and
[featured product](../sections/featured-product.liquid) found raw description
output, with split-description and heading-based tab handling. The
[collection](../sections/collection-template.liquid) also outputs raw HTML.
Structured data is rendered separately from the original product description.
Custom Content's page, rich-text, and custom-HTML branches remain unchanged.

Liquid has string filters but no HTML parser. Splitting/replacing iframe tags
cannot safely handle arbitrary attribute quoting, case, whitespace, embedded
markup, or mixed providers. Replacing a live iframe after DOMContentLoaded or
with a MutationObserver cannot stop parser-initiated network requests. Deferring
the whole description in a template, escaped JSON, or another inert container
would make essential content dependent on JavaScript, compromising initial
HTML/SEO and failure behavior. None of these approaches is used here.

### Safe alternative for existing descriptions

A server-rendered storefront or an approved HTML-response transformation layer
with a standards-compliant HTML parser can transform only validated YouTube
iframe elements **before sending HTML to the browser**. It must leave the
surrounding description, other providers, tabs, and structured data intact;
carry forward dimensions, title, fullscreen, and playback options; and emit a
thumbnail link with progressive enhancement. Catalog HTML remains the source
of truth and merchants continue using the same editor. This requires a
separately approved architecture/deployment change; theme Liquid alone cannot
install that layer. A structured-video content migration is another option
only if the no-catalog-change/no-merchant-workflow-change constraints are relaxed.

## Component

[youtube-preview](../snippets/youtube-preview.liquid) uses Shopify's bundled
snippet stylesheet and JavaScript tags, without a new library or global DOM
observer. It outputs no iframe, iframe template, player API, or player script.
Only the lazy thumbnail from `i.ytimg.com` can download before interaction.
The visible play control is a normal video link without JavaScript; with
JavaScript it becomes a keyboard-operable button (Enter or Space).

On activation, one iframe replaces that preview and receives focus. Each
instance works independently, including dynamically inserted editor sections.
Reconnection/duplicate script registration is guarded. Modified link clicks
retain normal browser navigation.

The original setting URL supplies playback parameters. Standard YouTube and
privacy-enhanced embed hosts are supported, along with watch and short links.
Video IDs are validated; the privacy-enhanced host is retained; start/end,
captions, playlist, loop, and other query parameters are carried forward.
Watch-link `t` values in seconds or h/m/s form become `start`, unless an
explicit `start` already exists. Activation overrides autoplay to 1 and retains
District's default `vq=720` unless supplied. Fullscreen and picture-in-picture
are allowed. Invalid URLs remain direct links and emit a console error.

The Video section reserves its original 850:480 ratio; Custom Content retains
its existing 16:9 container ratio. Both fill their existing parent width.
The thumbnail's native 4:3 image is cropped to the reserved video slot.
All seven existing locale files include the new accessible labels.
Vimeo, gallery media, slideshow, checkout, description rendering, section
schemas, and merchant settings are unchanged.

## Validation

- Focused rendering and JavaScript tests cover initial markup, fallback,
  parameters/privacy host, multiple players, keyboard activation, focus,
  fullscreen permission, invalid input, and editor reconnection.
- Existing Lighthouse CI now includes all four requested products and
  `/collections/decoupage-stencils`, retaining the existing unaffected product
  controls and homepage profiles. Its report adds total transferred bytes to
  Performance, LCP, FCP, CLS, and TBT (three cold-cache runs per theme/profile).
- The requested catalog pages remain regression controls, not evidence that
  description embeds have been optimized. No performance reduction is promised
  for pages containing only description embeds.

### Automated checks

- `node --test tests/youtube_preview_test.js tests/lighthouse-report.test.mjs tests/slideshow_initialization_test.js tests/product_image_fullscreen_test.js`:
  16 passing tests.
- `ruby -W0 tests/youtube_preview_test.rb`: 2 tests / 18 assertions pass.
- Shopify CLI Theme Check: **109 errors / 443 warnings both before and after**.
  Comparing diagnostic occurrences by file/check/severity/message finds no new
  errors. The new remote-thumbnail warning replaces the removed YouTube
  lazysizes warning in the total; using YouTube's thumbnail CDN is intentional
  and avoids copying/uploading merchant video assets.
- Local Shopify toolkit validation (instrumentation disabled) accepts the new
  snippet, Video section, and new translations. The full changed-file set still
  reports pre-existing image-dimension and translation-key debt. The repository
  CI Theme Check job is report-only (`continue-on-error`), not evidence of a
  clean legacy theme. No unrelated errors are suppressed or fixed.
- `git diff --check` passes. The four description-rendering sections, readable
  and shipped theme JavaScript, and slideshow section are byte-unchanged.

### Browser checks

Tests used a separate verified unpublished theme with a temporary alternate
product template containing a Video section and a second privacy-enhanced
preview. The test template is not part of this PR. No catalog data was changed.

- Local Microsoft Edge 158.0.4370.45, cold cache, 390 px and 1280 px viewports:
  two previews, **zero YouTube player requests before interaction**, no iframe
  elements, and no horizontal overflow. The link and image fill exactly the
  reserved preview box. Mobile boxes measure 390 x 220.23 and 390 x 219.38;
  the contained desktop Video measures 1180 x 666.34.
- Enter activates the first preview while the second remains a link; Space
  independently activates the second. Focus moves to the new iframe. The first
  container's 666.34 px height is identical before and after activation.
  The final keyboard-focus indicator has a 3 px white border and 3 px black
  outline, verified in a rendered fixture with keyboard Tab and `:focus-visible`,
  so it remains distinguishable against light or dark thumbnails.
- Real standard-host playback in Edge was observed advancing from 6.73 to
  9.23 seconds, with `paused=false` and `readyState=4`. The privacy-enhanced
  iframe retains its original host, `start=30`, and `rel=0`; both activated
  iframe URLs have autoplay enabled.
- With JavaScript disabled, both previews remain visible ordinary links with
  their accessible names and no iframe. Activating the first navigates to its
  original YouTube watch URL.
- All four requested products, Decoupage & Stencils, and the unaffected Simply
  White Paint Couture product were compared against the isolated baseline at
  both widths (12 page/profile checks). Description text, description iframe
  sources, JSON-LD script content, and description widths match exactly.
  Neither theme overflows horizontally. Mobile/desktop screenshots were
  inspected for representative product, collection, and preview layouts.
- Each of the five affected catalog pages **still loads its original single
  description iframe before interaction**, as expected for the approved scope.
  Simply White has no description video and makes no YouTube player requests.
  Birdsong also loads no preview-component assets when the component is absent.
- Local storefront requests encountered HTTP 429 during the initial desktop
  pass; the remaining checks passed after honoring a cooldown and spacing
  navigations. No bypass or request spoofing was used.

#### Fullscreen and privacy-enhanced playback

Headless Edge declined cross-frame fullscreen (`TypeError: not granted`), so
these checks were rerun in **headed** Microsoft Edge 158 at 1280 px, driven over
the DevTools protocol with trusted mouse and keyboard input. Each run used a
fresh browser profile and cold cache. The localhost fixture used the snippet's
`{% stylesheet %}` and `{% javascript %}` blocks verbatim, extracted at run
time, plus the markup the snippet renders. It had two previews of catalog video
`eFgvtxFJ3yM`: a standard `youtube.com/embed/...?rel=0` URL and a
`youtube-nocookie.com/embed/...?start=30&rel=0` URL. Results were identical
across repeated runs:

- **Before interaction:** zero iframes and zero YouTube player, `googlevideo`, or
  player-script requests. Only the `i.ytimg.com` thumbnail loads.
- **Standard host:** a mouse click plays unmuted video, advancing 8.27 to
  11.27 s. The container height stays at 508.23 px.
- **Fullscreen:** one trusted click on YouTube's own "Enter full screen"
  control sets the parent `document.fullscreenElement` to the preview
  `IFRAME`. Playback continues in fullscreen (14.30 s, not paused). The
  player's "Exit full screen" control leaves fullscreen and restores the
  508.23 px height, with playback continuing. Escape could not be tested
  because DevTools key events do not reach the browser's fullscreen UI.
- **Privacy-enhanced host:** focusing the second preview and pressing Enter
  loads `www.youtube-nocookie.com/embed/eFgvtxFJ3yM?start=30&rel=0&vq=720&autoplay=1`.
  Focus moves to the iframe. Playback starts at the requested offset and
  advances (38.20 to 41.20 s). No `youtube-nocookie.com` cookies are set.
- **Seek:** a trusted click at the midpoint of the privacy-enhanced player's
  "Seek slider" seeks from 44.33 to 261.29 s and keeps playing. A
  programmatic seek to 120 s also decodes and resumes. The player's ArrowRight
  shortcut did not seek reliably under automation, so it is not claimed.
- **Independence:** both iframes play at the same time, and the first player
  is unaffected by activating or seeking the second.
- **Controls:** fullscreen leaves leftover state in a reused browser that makes
  later fullscreen requests fail for any markup, including District's
  original `<iframe allowfullscreen>`. With fresh browsers, the original
  markup and the component's `allow="autoplay; encrypted-media;
  picture-in-picture; fullscreen"` plus `allowfullscreen` iframe both entered
  fullscreen on every run.

The only remaining manual check is a real merchant Theme Editor session, which
needs an authenticated admin browser and is not claimed as passed. Editor
reconnection and duplicate registration are covered by the focused unit tests.

### Performance comparison

[PR #29 Lighthouse run](https://github.com/markphip/serendipity-house-shopify/actions/runs/46317053672)
completed successfully: **54 audits**, three interleaved before/after runs for
each of nine page/profile combinations on verified unpublished themes.
Baseline `9d433d9` versus proposed merge `21b5721`, Lighthouse 12.8.2 /
Chrome 158.0.8127.36, simulated throttling and cold browser cache.
The workflow artifacts and PR bot comment contain the full report, including
FCP and CLS, and all raw JSON reports.

Requested mobile page medians, before to after:

- **Birdsong:** transferred 5,917,783 to 5,748,509 B (-2.9%); TBT 2640 to
  2398 ms (-9.2%); LCP 10.87 to 7.67 s (-29.5%); Performance 35 to 36.
- **Classic Elements:** transferred 6,065,646 to 5,623,895 B (-7.3%); TBT 2451
  to 2534 ms (+3.4%); LCP 8.57 to 8.84 s (+3.2%); Performance 37 to 36.
- **Rose Chintz Paint Inlay:** transferred 7,990,323 to 8,017,291 B (+0.3%);
  TBT 2500 to 2485 ms (-0.6%); **LCP 10.03 to 12.63 s (+26.0%)**;
  Performance 34 to 34.
- **Frida Decoupage Paper:** transferred 6,144,181 to 6,206,162 B (+1.0%);
  TBT 2419 to 2366 ms (-2.2%); **LCP 9.17 to 11.34 s (+23.8%)**;
  Performance 35 to 34.
- **Decoupage & Stencils:** transferred 5,697,545 to 5,151,728 B (-9.6%);
  TBT 2322 to 2281 ms (-1.8%); LCP 10.08 to 10.79 s (+7.0%);
  Performance 38 to 37.
- **Unaffected Simply White:** transferred 4,832,547 to 4,831,441 B
  (approximately unchanged); TBT 1752 to 1715 ms (-2.1%); LCP 7.14 to
  7.16 s (+0.2%); Performance 39 to 40.

**No catalog performance win is established.** These pages do not render the
newly optimized structured-video blocks. Raw network audits confirm that
YouTube description-player requests persist in every run of the five affected
routes, and no preview-component assets are downloaded on any of the six
requested routes. Simply White has zero YouTube transfers in all six runs.
The collection's YouTube-domain median transfer alone varies from 1,142,982
to 645,436 B despite retaining its eager description iframe; this is not
evidence of click-to-play optimization.

The large LCP regressions above are reported, not hidden. Unchanged Boughs of
Holly also swings from 7.20 to 3.73 s (-48.2%), while homepage desktop
Performance falls from 92 to 89. These lab measurements are variable and do
not isolate a causal benefit or regression from this component. They must not
be presented as successful completion of the original catalog-wide objective.

The final follow-up changes documentation and the component's focus-ring CSS
only; the measured catalog routes do not load that CSS. Focused tests and Theme
Check were rerun after the focus adjustment. Fullscreen and privacy-enhanced
playback/seek are verified above. The PR remains draft pending only the manual
Theme Editor check.
All temporary component and Lighthouse comparison themes were removed; the
separate unpublished PR preview remains for review.
