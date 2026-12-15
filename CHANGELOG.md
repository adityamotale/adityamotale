# Changelog

## [0.5.0] - 2026-12-15

- report total yearly contributions instead of commit count across the website HUD,
  README, and generated telemetry
- derive GitHub activity backfill start from account creation date for accurate
  lifetime stats
- refresh GitHub activity data and generated activity metrics
- polish blog 004 wording and section links

## [0.4.4] - 2026-12-14

- new blog post (004)
- style same-page section links with accent hash markers and scroll to anchors on
  load
- render image blocks, bare WebP images, and `@blog` links with build-time validation

## [0.4.3] - 2026-12-05

- updated about bio text across the website and resume PDF

## [0.4.2] - 2026-12-04

- new blog post (003)
- updated bio, experience, and layout across the website, resume, and README
- refined project and release filtering on the homepage and README
- improved blog reference formatting and activity stats accuracy

## [0.4.1] - 2026-11-25

- add blog post 002
- refine README layout, writing section spacing, and handle missing release banners
  gracefully
- remove stale resume PDF, unused SVG assets, and site/blog social preview images

## [0.4.0] - 2026-11-24

- redesign home page layout featuring sticky telemetry header HUD, soliton wave
  animation, and dedicated latest release cards
- add blog archive page with route migration to `/blog` and build-time integration
  of writing posts
- implement yearly contribution time-series plotting and dynamic GitHub metrics
  synchronization
- modularize stats collector pipeline with tiered repository categorization and
  weighted language calculation
- overhaul GitHub profile README and SVG assets with light-theme minimal cards,
  linked writing sections, and unified full-width footer
- update resume PDF design with typography adjustments, light-theme styling, and
  synchronized experience copy
- restore user text selection across blog index, post metadata, callout headers, and
  telemetry blocks
- refresh site favicons, app icons, and streamline CI activity workflows

## [0.3.1] - 2026-09-18

- update github activity and coding metrics

## [0.3.0] - 2026-09-18

- complete Open Graph & Twitter Card social preview cards with full metadata
- dedicated 404 page with responsive Rosé Pine theme layout and navigation
- sitemap and RSS 2.0 feed generator updates with canonical absolute links and ISO
  date parsing
- updated robots.txt with host directive and web app manifest configuration

## [0.2.0] - 2026-09-18

- automated release workflow on tag creation (`release.yaml`)
- automated version bumper and changelog updater pipeline for weekly activity
- deterministic single-output resume PDF generation

## [0.1.0] - 2026-09-18

- initial base release
