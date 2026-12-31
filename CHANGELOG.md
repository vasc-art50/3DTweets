# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Versions below are reconstructed milestones, not Git tags; 1.0.0 and its date
come from the existing changelog.

Historical build labels count commits reachable from the last commit on each
milestone date, not actual CI builds. GitHub Actions provides a separate
per-workflow `GITHUB_RUN_NUMBER`, which the site does not currently display.

## Unreleased

### Added

- Czech translation of the TweetONE calibration guide, including Input Shaper results.
- TweetONE calibration guide covering OrcaSlicer tests, PrusaSlicer settings, and Klipper Input Shaper calibration with an integrated accelerometer.
- Three bilingual articles on AI design tools, engineering trade-offs, and heat-set inserts, with placeholders for planned images.
- Reusable, theme-aware CAD workbench layout, localized labels, and lifecycle-safe UI helper for future tools.
- Automatic merging of Release Please pull requests.
- Bilingual snap-on pipe and rod clip configurator with browser-side CAD export, strain checks, and interactive 3D preview.

### Changed

- Linked the TweetONE calibration guide to the matching video chapters in English and Czech.
- Expanded the TweetONE calibration guide with Mainsail screenshots and measured Input Shaper results.
- Put tube parameters above the action ribbon and replaced diameter preset pills with a native, unit-aware select synchronized with the slider.
- Polished pipe-clip parameter typography and mobile ViewCube sizing, and shortened the reference pipe to twice the clip width.
- Placed pipe and mounting controls in dedicated workbench panels and moved the orientation note to the methodology.
- Reorganized the pipe-clip ribbon, made the longer reference pipe permanently visible, and upgraded the interactive camera cube and panel toggles.
- Added an animated viewport view cube, clearer mount and layout icons, and a more visible reference pipe to the pipe-clip workbench.
- Streamlined the pipe-clip ribbon and added a persistent hidden mode for CAD dimensions.
- Moved the bilingual pipe-clip generator into the shared CAD workbench with a mount dock, tabbed controls and repositionable metrics.
- Restored a prominent lead story and compact image-led rows on both blog indexes, adapting the lead to the selected category and top-aligning text with thumbnails.
- Constrained Markdown article images, grouped adjacent figures into responsive grids, and enabled accessible fullscreen previews with group navigation using the shared gallery lightbox.
- Replaced the pipe-clip base controls with eight localized mounting variants and variant-specific inputs, including minimum-wall-aware holes, pockets, and 2.5 mm rounded mounting roots.
- Updated the exact CAD preview and exports to use the same mounted geometry; the textured print bed is now one opaque 2 mm beveled solid with its SVG texture on the top cap only.
- Kept the bed centered and fully visible in preset views, retained fractional-inch diameter presets, and made mounting dimensions respond to the mm/inch display setting while exports remain in millimeters.

### Fixed

- Wrapped text in all Markdown table columns to prevent unnecessary horizontal scrolling.
- Aligned the reference pipe with the print bed and made selected ViewCube faces opaque.
- Made the CAD workbench default to bottom-docked metrics on tablets, allow vertical touch scrolling over the mobile preview, improve selected-control contrast, and preserve SPA history when synchronizing its URL.
- Corrected broken image references in the bilingual TweetONE 2-hour print article and normalized soap-dish post author metadata to the registered Václav profile.

## [1.4.4](https://github.com/vasc-art50/3DTweets/compare/v1.4.3...v1.4.4) (2026-12-31)


### Bug Fixes

* update draft status to false and remove TODO comment in AI tools reflection ([97bdd8c](https://github.com/vasc-art50/3DTweets/commit/97bdd8c8945ea2b26c995bfac1c5f6f52c45228b))

## [1.4.3](https://github.com/vasc-art50/3DTweets/compare/v1.4.2...v1.4.3) (2026-12-31)


### Bug Fixes

* update heroImage path in heat-set inserts guide ([1254d5c](https://github.com/vasc-art50/3DTweets/commit/1254d5c330384255ba1c6b71ffcf7173d2225cc2))

## [1.4.2](https://github.com/vasc-art50/3DTweets/compare/v1.4.1...v1.4.2) (2026-12-31)


### Bug Fixes

* update link format in heat-set inserts guide ([b6a6820](https://github.com/vasc-art50/3DTweets/commit/b6a682082e7360e90c9521bfa0f56f59fed76492))

## [1.4.1](https://github.com/vasc-art50/3DTweets/compare/v1.4.0...v1.4.1) (2026-12-31)


### Bug Fixes

* update category from 'projects' to 'TweetONE' in calibration blog post ([7840e06](https://github.com/vasc-art50/3DTweets/commit/7840e06f2954134bb9a378433dfb70d848719fef))

## [1.4.0](https://github.com/vasc-art50/3DTweets/compare/v1.3.0...v1.4.0) (2026-12-31)


### Features

* publish blog post on calibrating a Direct-Drive CoreXY printer ([ecb0571](https://github.com/vasc-art50/3DTweets/commit/ecb05712a3abffdefc44d78de408e29c993440dd))

## [1.3.0](https://github.com/vasc-art50/3DTweets/compare/v1.2.0...v1.3.0) (2026-12-20)


### Features

* add CAD workbench tool with docking and resizing functionality ([1f863bb](https://github.com/vasc-art50/3DTweets/commit/1f863bb9fc76002fc6a182503bfd543b017dcf44))

## [1.2.0](https://github.com/vasc-art50/3DTweets/compare/v1.1.0...v1.2.0) (2026-12-20)


### Features

* enhance lightbox functionality and styling for articles and images ([a5e4499](https://github.com/vasc-art50/3DTweets/commit/a5e449905eb9f831e7442882506633bac7d8785f))

## [1.1.0](https://github.com/vasc-art50/3DTweets/compare/v1.0.0...v1.1.0) (2026-12-19)


### Features

* add CAD validation utilities for STEP and STL formats ([d590511](https://github.com/vasc-art50/3DTweets/commit/d590511c98eee0a908f8ed330388a8a26c46c8b5))
* update project version to 1.0.0 and add automated release workflow ([a303dbd](https://github.com/vasc-art50/3DTweets/commit/a303dbdf846bacfc87615b01a7c2be4f172dc1e1))
* update release workflow to use GITHUB_TOKEN and improve auto-merge conditions ([5c67ab3](https://github.com/vasc-art50/3DTweets/commit/5c67ab379105ed849cb4457ecc7e8226d562d08e))

## [1.0.0] - 2026-12-19 (uncommitted; Git baseline build #113 · fc0352b5)

### Added

- Automated SemVer releases and localized version and build date in the footer.
- Brand-styled fullscreen image lightbox for the shared ModelGallery component, synchronized with the gallery.

### Fixed

- Fix Frank's team profile on both About pages and distinguish his role from the founder's.

## [0.7.0] - 2026-12-09 (build #113 · fc0352b5)

### Added

- CNC Kitchen metric and UN insert tables, ten localized insert archetypes, thread-family filtering, orientation-aware wall/perimeter guidance, a theme-aware symbolic SVG with a numeric CAD table, clickable minimum buttons below numeric inputs and copyable design URLs for the heat-set assistant.
- Give the heat-set assistant fixed-width, profile-driven SVG geometry with short/standard/tall tiers, orientation-specific hatching and a closed blind-hole section for profile 08; retain the combined drawing and theme-aware Prusa orientation icons.
- Bilingual engineering tools hub and a responsive heat-set insert hole assistant with live profile geometry, design checks, and shareable parameters.
- Snap-on soap holder article with engineering details and print specifications.

### Changed

- Removed the heat-set assistant's caliper identification hint and measurement input.

## [0.6.0] - 2026-12-01 (build #104 · cdc82143)

### Added

- Václav's team profile and localized author bylines, including multi-author avatar stacks.
- A team avatar for articles attributed to 3DTweet team.
- Draft and unlisted article states, including publishing and indexing controls.
- Responsive latest-posts carousel with pagination dots on the blog indexes.

### Changed

- Temporarily hide team and author profile links while retaining the profile data in comments.

## [0.5.0] - 2026-11-28 (build #93 · e032f4a5)

### Added

- YouTube channel links and email icons in the bilingual footer and contact page.
- Optional Cloudflare Web Analytics integration for production builds.
- TweetONE documentation split into seven editable Markdown sections per
  language, with metadata in Pages CMS and all technical content in Markdown.

### Changed

- Balanced mobile navigation spacing around the theme and language controls.
- Kept the navbar visible while scrolling and added a compact localized context
  bar that appears after the page introduction scrolls out of view and repeats
  its eyebrow and heading.
- Made theme and 3D globe/flag language controls visible and spaced in the mobile navbar; only the language pill is clickable.
- Gave the TweetONE reference configuration examples unique heading anchors.
- Aligned article card footers, project option buttons, and showcase captions
  across each responsive card row.
- Removed the automatically generated build-series list from the TweetONE
  overview, leaving the gallery and technical specifications.
- Refined the EN and CS TweetONE project hub with a top-aligned shared gallery,
  compact technical specifications, and numbered ISO 690 references with
  inline citation links; removed the sticky section navigation.
- Unified responsive hero and section heading sizes in EN/CZ, reduced hero
  spacing, and added localized `PROJECT JOURNAL` category navigation to article
  pages. Blog category filters now clear the query parameter when reset.
- Redesigned the English and Czech blog indexes as compact, filterable news
  feeds with category shortcuts, and improved article typography and bylines.
- Moved the localized blog journal title and category pills into a compact,
  full-width banner above article details.
- Lightened image backdrops in light mode while preserving the dark theme.
- Restored theme-aware ambient backdrops for blog lead images and responsive
  carousel styling for article galleries.

### Fixed

- Keep the compact scroll bar text readable and less frequently truncated on mobile.
- Keep mobile search suggestions below the sticky header, scrollable and dismissed when the page scrolls.
- Prevented mobile navbar controls from colliding with the brand at larger browser font sizes.
- Corrected the escaped Services ampersand and repaired `.gitignore` so its
  video exclusions work without ignoring all new files.

## [0.4.0] - 2026-11-21 (build #72 · 84e311e8)

### Added

- English translations of the six-part TweetONE build series.
- Click-to-play YouTube video cards for standalone links in Markdown articles.
- TweetONE documentation split into seven editable Markdown sections per
  language, with metadata in Pages CMS.
- TweetONE blog category, including localized labels and category filtering.
- Markdown images in blog and TweetONE content displayed in themed cards, with
  image titles rendered as captions.
- Pages CMS configuration for localized content and automated model-image optimization.

### Changed

- Improved inline code and responsive Markdown table readability in both themes.
- Connected the Czech TweetONE build articles with a series index and chapter navigation.
- Markdown code blocks now use neutral, theme-aware boxes without syntax highlighting.

### Fixed

- Restored accent-colored inline code and reduced desktop table overflow.

## [0.3.0] - 2026-11-15 (build #40 · c3b6e64f)

### Added

- Complete Czech-language site under `/cs/`, including localized navigation,
  page metadata, translated service content and blog articles, language
  switching, and `hreflang` alternates.
- Core site pages: Home, About, Services, Blog, Contact, and custom 404, with
  English and Czech routes.
- Blog backed by Astro Content Collections with project articles in English and
  Czech and an auto-generated RSS feed.
- SEO: canonical URLs, Open Graph (`website`/`article`), JSON-LD
  (`Organization`/`ProfessionalService`, `BlogPosting`, and model metadata),
  sitemap, `robots.txt`, and `llms.txt`.
- Localized site search, a materials list, and a shared model gallery with thumbnails.
- Favicon and Apple touch icon for site branding.

### Changed

- Reworked the starter into a 3D design and printing portfolio, with a bold
  dark theme, adaptive light theme, and orange accent.
- Switched the contact form to Web3Forms.

### Fixed

- Improved readability and hover feedback for outlined pricing-plan buttons.

## [0.2.0] - 2026-11-13 (build #17 · 9667f44c)

### Added

- Astro and Bulma site template with core pages, a blog, RSS feed, and responsive WebP image optimization.
- Initial TweetONE project page and ESP32-S3 Tuya BLE gateway documentation.
- Dark / light mode with a navbar toggle; preference persisted in
  `localStorage` and inferred from `prefers-color-scheme` on first visit.
- Client-side page navigation with fade transitions via Astro
  `<ClientRouter />` (scripts use document-level event delegation so burger and
  theme toggle survive SPA transitions).
- `prefers-reduced-motion` support for all animations and transitions.
- Accessibility: skip-to-content link, `aria-current` on the active nav item,
  visible `:focus-visible` styles, form labels with `required`/`autocomplete`,
  semantic landmarks and heading order.
- Performance: Bulma imported module-by-module (CSS reduced from ~690 KB to
  ~415 KB raw / ~44 KB gzip) instead of the full barrel.
- Home page "Latest articles" section showing the three most recent blog posts.
- Full article typography for blog posts (paragraphs, lists, headings,
  blockquote, code) and whole-card clickable blog cards (stretched link).

### Changed

- Inter loaded from Google Fonts with a non-blocking async pattern
  (preconnect + preload + `media="print" onload`).
- Navbar burger rendered as a native `<button>` with correct `aria-expanded`
  state; theme toggle and menu use event delegation.
- Contact form replaced the old light-theme styling; still fully static
  (composes a `mailto:` to `site.email`).

### Fixed

- Theme resetting to light after client-side navigation — re-applied on
  `astro:page-load`.
- Theme toggle and burger listeners being lost after SPA navigation.
- `has-text-white` usages that would be invisible in light mode.

### Security

- Security response headers via `public/_headers` (CSP, HSTS,
  X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy).
- Expanded `.gitignore` coverage for environment files (`.env.*`).

## [0.1.0] - 2026-11-08 (build #2 · 479ac1f1)

### Added

- Initial Astro Starlight site with Czech documentation and project pages.
