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

Browser verification, lint comparisons, and measured Lighthouse results are
recorded below once available.
