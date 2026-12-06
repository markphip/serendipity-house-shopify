# Homepage SEO optimization

Branch: `seo/homepage-optimization`, based on latest main `59cb764`.

## Changes and rationale

- Add a single **Homepage introduction** immediately after the existing slideshow.
  It uses District's rich-text layout, typography, colors and responsive wrappers.
  Heading, introduction, alignment, five collection pickers and link labels are
  editable. The section is homepage-only and limited to one instance; clearing
  its heading uses the section's English translation default.
- Replace the homepage logo's image-only H1 wrapper with the existing styled
  `div.site-logo`. Other page templates already use this wrapper. The homepage
  now has exactly one visible text H1:
  **Creative Craft Supplies, Furniture Paint & Home Décor**.
- Keep `page_title`, `page_description`, social metadata and canonical URL
  Shopify-managed. Suppress District's automatic shop-name suffix **only on
  the homepage**, so the recommended title does not acquire an extra
  `Serendipity House LLC` suffix. Other page title behavior is unchanged.
- Add descriptive collection links near the introduction instead of adding
  another image grid or changing either existing menu. Selected collections are
  Iron Orchid Designs, IOD Transfers, IOD Moulds, Decoupage & Stencils and
  **Local Workshops**. The workshop destination is the collection already
  featured on the homepage, not a new or guessed collection.
- Add opt-in fallback image-description settings to Gallery and Image with text.
  Shopify image alt text always takes precedence. Configure the ten image-only
  Customer Favorites links with short destination names and the Michelle image
  with a founder description. Unconfigured decorative images retain empty alt.
  The slideshow image link gains its existing button's accessible label only
  when both destinations match; its empty decorative alt is preserved.

No JavaScript or dependencies were added. Slideshow image discovery, picture
sources, sizing, lazy loading, Flickity and video initialization are unchanged.
Route, checkout, catalog metadata and structured data were not modified.
Programmatic comparison confirms all pre-existing merchant settings, references
and section ordering are unchanged after excluding the intentional additions.

## Files changed

- `sections/homepage-intro.liquid`: configurable introduction and collection links.
- `config/settings_data.json`: enable introduction and image-description fallbacks.
- `sections/header.liquid`: remove the image-only logo H1.
- `layout/theme.liquid`: homepage-only title suffix correction.
- `sections/gallery.liquid`: fallback image-description setting.
- `snippets/image-grid-item.liquid`: use configured alt before optional fallback.
- `sections/featured-row.liquid`: same fallback in lazy and noscript images.
- `sections/slideshow.liquid`: accessible label for matching image/button links.
- `tests/homepage_seo_test.rb`: rendered heading, metadata, links and alt behavior.
- `tests/slideshow_images_test.rb`: decorative image link labeling regression.
- `docs/homepage-seo-optimization.md`: audit, configuration and acceptance guidance.

## Required Shopify Admin configuration

No store SEO settings or uploaded image metadata were changed by this PR.

1. In **Online Store > Preferences > Title and meta description**, set:
   - Homepage title (51 characters):
     `Serendipity House | DIY Paint, IOD & Craft Supplies`
   - Homepage meta description (139 characters):
     `Shop Iron Orchid Designs, furniture paint, decoupage papers and creative craft supplies online, or visit Serendipity House in Spofford, NH.`
2. These preferences affect the live store, not just a preview theme. Make the
   changes through the merchant's approved release process. After saving, inspect
   homepage source for the exact values. Google can rewrite search snippets.
3. In the unpublished theme editor, review **Homepage introduction** below the
   slideshow. Confirm the five collection selections and their descriptive labels.
   Keep this section enabled and do not add H1 markup in another rich-text/page
   section. Keep the workshop link pointed at Local Workshops unless intentionally
   changing the commercial destination.
4. Review **Customer Favorites > Image > Fallback image description** and
   **Meet Michelle > Fallback image description**. These are theme settings,
   not product or collection metadata. Prefer image-specific descriptions in
   Shopify Files when the merchant supplies them; those override the fallback.
   For decorative images, leave both the Shopify alt and fallback empty.
5. Preserve any subsequent merchant edits when syncing these changes into the
   deployment branch. Do not overwrite the entire live settings file blindly.
   Publication requires separate explicit approval.

## Before-and-after SEO audit checklist

Production audit captured December 6, 2026; candidate checked on an unpublished
Shopify theme. This is not a post-publication audit.

- [x] **Heading:** before, one image-only logo H1 with no text content; after,
  exactly one visible, meaningful text H1 in initial HTML, with a div logo wrapper.
  This explains why a text-oriented audit reported a missing H1.
- [ ] **Title:** before, `Serendipity House LLC`; after code deployment,
  Shopify Preferences remain authoritative. The recommended 51-character title
  is verified by rendered tests but still requires the Admin change above.
- [ ] **Description:** before, 261 characters; proposed value, 139 characters.
  The live/preview description stays unchanged until the merchant saves it.
- [x] **Collection navigation:** before, menu links and mostly image-only gallery
  links; after, five descriptive, configurable text links near the introduction.
  Browser navigation returned HTTP 200 and the expected collection heading for
  all five destinations. Existing navigation and references remain intact.
- [x] **Images:** before, 40 raw `<img>` tags including noscript fallbacks,
  **zero missing alt attributes**, 15 empty values. After, still 40 tags and
  zero missing attributes; three empty values deliberately remain (the slideshow
  image and the sale illustration's lazy/noscript pair). Runtime DOM counts:
  26 images and 13 empty values before, 26 images and two decorative empties
  after. Ten gallery links and the Michelle image now have useful descriptions.
- [x] **Performance/structured data:** native eager/high-priority first slideshow
  image and responsive candidates preserved; no new scripts, image requests or
  structured-data changes introduced. No new performance score claim is made.

## Automated validation

- `ruby -W0 tests/homepage_seo_test.rb`: 4 tests, 91 assertions pass.
- `ruby -W0 tests/slideshow_images_test.rb`: 7 tests, 93 assertions pass.
- `node --test tests/slideshow_initialization_test.js`: 8 tests pass against
  readable and shipped JavaScript.
- Shopify CLI 5.0.1 Theme Check: **109 errors / 443 warnings both before and
  after**. Exact file/check/severity/message multiset comparison found **no new
  diagnostics**, ignoring line shifts. Whole-theme check still exits nonzero
  because of pre-existing District debt.
- Local Shopify AI Toolkit Liquid/schema validation, with instrumentation
  disabled: the new introduction, gallery schema and settings data pass.
  Modified legacy files retain existing missing image dimensions and
  parser-blocking-script findings; the validator does not pass the whole change
  set. These match baseline Theme Check findings and were not expanded in scope.
- `git diff --check` passes.

## Desktop and mobile validation

Verified isolated unpublished preview theme `170272850145`:
[View preview](https://serendipity.house/?preview_theme_id=170272850145).
No published theme was modified.

Completed:

- At 320, 390, 768 and 1280 px: one visible text H1, five introduction links,
  no horizontal overflow; text and links wrap naturally.
- Desktop and mobile introduction screenshots reviewed for District visual
  consistency. Desktop logo width remains 480 px, matching the production
  baseline; existing responsive logo sizing remains intact.
- Gallery descriptions, founder description and decorative empty alt values
  verified in both DOM and cookie-aware initial HTML.
- First slideshow image retains `loading="eager"`, `fetchpriority="high"` and
  native `srcset`. One slideshow image resource request observed on the mobile
  navigation; candidate width depends on viewport and browser DPR.
- All five collection destinations verified through actual browser navigation.
  Shell HTTP checks were rate-limited after the first request (429); browser
  requests succeeded (200). This is not a broken-link fallback.
- Browser tooling blocked some third-party analytics requests on baseline and
  candidate. The existing homepage Route warning about no checkout selector
  remains outside this change.

Before release, also perform:

1. Use the preview at 1280 px and 390 px, then 320 px. Scroll past the hero;
   ensure the heading and all five links are readable, including the last
   workshop link beneath Shopify's preview toolbar.
2. Keyboard-tab through the new links and gallery links; verify visible focus
   and useful accessible names. Click each link and check its destination.
3. In the actual Shopify theme editor, change heading/alignment/link labels,
   reorder/remove/reselect link blocks and move the introduction. Verify changes
   persist after reload and the section cannot be added twice. Clear the heading
   to verify its default. Actual merchant-admin editor interactions were not run.
4. Test existing slideshow controls, video behavior and mobile gestures if those
   configurations are enabled. Automated regression tests cover the initialization
   paths, but the current merchant homepage has only one enabled image slide.
5. Disable JavaScript and confirm initial heading, links and first slideshow image.
   Server-rendered HTML was inspected; a JS-disabled browser session was not run.
6. After approved release and Admin preference updates, repeat the source audit,
   check canonical/social tags, inspect Search Console's URL and request indexing
   as appropriate. Do not interpret preview SEO checks as production indexing.

## Regression risks and rollout

- The introduction adds vertical content below the hero, intentionally moving
  later sections down. No hero geometry or initial-image loading is changed.
- Removing/disabling the introduction can remove the homepage H1. Section limits
  prevent duplicate introduction instances, not arbitrary merchant-authored H1
  markup in other rich-text content.
- The homepage title now uses Shopify's title without appending the shop name.
  The merchant should include the desired brand in Preferences; other pages
  retain District's suffix behavior.
- Fallback descriptions are opt-in and apply only when Shopify image alt is
  blank. Replacing an image warrants reviewing its fallback; destination labels
  are suitable for linked category tiles, not detailed artwork descriptions.
- Settings are editor-managed and can drift after this branch. Reconcile
  subsequent merchant edits before release.
- The manual preview above is separate from the PR workflow's temporary preview.
  It remains unpublished for review; remove that specific theme after review
  through the normal approved cleanup process. Do not publish either preview
  without explicit approval.
