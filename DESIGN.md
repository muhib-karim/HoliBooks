---
version: alpha
name: HoliBooks Archival Fine-Press
description: >-
  Museum-grade Folio Society / archival fine-press reading system for sacred texts across
  six traditions, built on three tactile reading modes (Light Linen, Warm Sepia, Obsidian Ink),
  crisp 1px hairlines, restrained antique brass accents, and authentic multi-script typography.
---

# HoliBooks Design System (`DESIGN.md`)

## Overview

HoliBooks is a calm, distraction-free fine-press library and scripture reader covering the Quran, Bible, Bhagavad Gita, Torah, Guru Granth Sahib, and Dhammapada. Every screen is grounded in a single physical material: **archival cotton book paper** by day, **warm parchment** for extended reading, and **matte obsidian ink folio** by night.

### Direction
- **Product:** A zero-dependency offline-first reader and multi-script search catalog for six world scripture traditions.
- **Character:** Quiet, scholarly, unhurried. Never promotional, never neon, never cluttered.
- **World:** Fine-press Folio Society editions, archival library reading rooms, sewn cloth bindings, thin brass bookmark ribbons.
- **Moments:** (1) The asymmetric editorial catalog masthead paired with a live cross-script BM25 search and featured quotation specimen plate; (2) The six-tradition folio index featuring clean single-stroke SVG geometric emblems and real script calligraphy specimens (`القرآن`, `תורה`, `भगवद्गीता`, `ਗੁਰਬਾਣੀ`, `Dhammapada`, `Scripture`); (3) Distraction-free split/stacked verse folios with authentic script rendering (`Amiri`, `Frank Ruhl Libre`, `Noto Sans Devanagari`, `Noto Sans Gurmukhi`, `Noto Serif` Pali).
- **Signature:** Crisp `1px` archival hairlines, antique brass ribbon rules (`<= 10%` of viewport), and `tabular-nums` chapter/verse indices.

## Colors

Three intentional reading modes replace all glassmorphism, glowing gradients, and ambient blur blobs. Chrome remains neutral within each paper ramp; antique brass marks active tabs, reading progress, focus rings, and primary selection states (`<= 10%`). Muted editorial pigment tokens identify each scripture tradition at >= 5.0:1 WCAG AA contrast.

```yaml
colors:
  primary: "#1A1815"
  on-primary: "#F7F3EA"
  accent-brass: "#8C6A2B"
  accent-brass-ink: "#7A5B22"
  accent-brass-dark: "#C9A55C"
  light:
    background: "#F7F3EA"
    surface: "#EFECE3"
    surface-recessed: "#E6E1D5"
    ink: "#1A1815"
    ink-secondary: "#4D473E"
    ink-muted: "#665F54"
    hairline: "#DDD7CA"
    hairline-strong: "#C5BEB0"
    accent: "#8C6A2B"
    accent-text: "#7A5B22"
    islam: "#166546"
    christianity: "#2B548A"
    hinduism: "#923F18"
    judaism: "#394E85"
    sikhism: "#804E10"
    buddhism: "#6D5420"
  sepia:
    background: "#EFE6D5"
    surface: "#E5DAC3"
    surface-recessed: "#DDD0B6"
    ink: "#261E14"
    ink-secondary: "#4D3F30"
    ink-muted: "#5F5243"
    hairline: "#D3C6AE"
    hairline-strong: "#B9A98E"
    accent: "#8C6A2B"
    accent-text: "#7A5B22"
    islam: "#166546"
    christianity: "#2B548A"
    hinduism: "#923F18"
    judaism: "#394E85"
    sikhism: "#804E10"
    buddhism: "#6D5420"
  dark:
    background: "#11100E"
    surface: "#191815"
    surface-recessed: "#22201C"
    ink: "#F2EFE9"
    ink-secondary: "#BDB6AA"
    ink-muted: "#968E82"
    hairline: "#2E2B26"
    hairline-strong: "#454038"
    accent: "#C9A55C"
    accent-text: "#C9A55C"
    islam: "#58B88E"
    christianity: "#7DA8DF"
    hinduism: "#E08A5B"
    judaism: "#8FA4E0"
    sikhism: "#D6A154"
    buddhism: "#C9A55C"
```

## Typography

Display headings use **Playfair Display** (`500`–`600`, never `700`–`900`). English scripture and long-form translations use **Newsreader** (or **Source Serif 4**). Compact UI controls, selectors, and metadata use **Plus Jakarta Sans** (`400`–`500`, zero `Inter`). Multi-script passages use dedicated typefaces drawn for each script:
- Arabic (RTL): `Amiri` (`letter-spacing: 0`, `line-height: 2.2`, zero synthetic italics)
- Hebrew (RTL): `Frank Ruhl Libre` (`letter-spacing: 0`, `line-height: 1.9`, zero synthetic italics)
- Devanagari (Sanskrit/Hindi): `Noto Sans Devanagari` (`line-height: 1.95`)
- Gurmukhi (Punjabi): `Noto Sans Gurmukhi` (`line-height: 1.95`)
- Pali diacritics: `Noto Serif` (`line-height: 1.8`, natural upright form except explicit Pali tradition subtitle)

All numerals in chapter counts, verse indices, audio timestamps, and search counts use `font-variant-numeric: tabular-nums`. UI labels use sentence case without exaggerated uppercase letter-spacing.

```yaml
typography:
  display-xl:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.12
    letterSpacing: -0.02em
  display-lg:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: -0.015em
  heading-md:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.28
    letterSpacing: -0.01em
  prose-lead:
    fontFamily: Newsreader
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0px
  scripture-en:
    fontFamily: Newsreader
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.78
    letterSpacing: 0px
  ui-body:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0px
  ui-label:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.01em
  ui-meta:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: 0.02em
```

## Layout

- **4px base rhythm** (`4, 8, 12, 16, 24, 32, 48, 64, 80, 96`).
- **Editorial Library (`index.html`):** `1200px` outer column with asymmetric hero split (editorial masthead + quick-open reading controls on left; live cross-script search specimen & daily quotation plate on right, leaving calm paper breathing room). Followed by an optional "Continue Reading & Bookmarks" shelf (populated dynamically when reading state/bookmarks exist), the 6-tradition folio index grid (3 columns desktop, 2 tablet, 1 mobile), an honest library colophon/architecture note, and a quiet archival footer (`muhibkarim.me`, `buymeacoffee.com/muhib.karim`, GitHub, and live API health status).
- **Unified Scripture Readers (`religions/*/*.html`):** Single semantic `<header>` with primary navigation + compact reading controls (Light/Sepia/Dark theme switcher, font-size stepper `A-` / `A+`, translation/edition selector, mobile drawer). Content column narrows to `760px` (`--reader-measure`) for optimal 60–75 character reading measure, paired with a sticky chapter/surah hairline bar and `2px` brass reading-progress hairline at the viewport top.

```yaml
spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  section: 64px
  measure: 760px
  container: 1200px
```

## Elevation & Depth

Depth is expressed strictly through **paper tone steps** (`canvas -> surface -> surface-recessed`) and `1px` hairlines (`--border-hairline`), never neon halos (`--shadow-glow`), colored drop-shadows, or frosted `backdrop-filter` blur cards. Modals and drawers use solid paper surfaces with a single quiet neutral shadow (`0 12px 32px rgba(26, 24, 21, 0.14)` in light/sepia, `0 16px 40px rgba(0, 0, 0, 0.45)` in dark) and a muted scrim.

## Shapes

Architectural editorial restraint with nested radii (`outer - padding = inner`):

```yaml
rounded:
  none: 0px
  xs: 4px
  sm: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

- **Durations:** micro `140ms`, standard `220ms`, panel reveal `280ms`.
- **Easing:** `cubic-bezier(0.22, 1, 0.36, 1)` (`ease-out`) for entrances and state shifts. Zero `linear` spatial movement.
- **Forbidden:** Infinite floating loops, `aurora-blob` drifts, pulsing dots, shimmering gradient headlines, `hover:scale` card bounces, and mouse-tilt 3D transforms.
- **Accessibility:** Full `@media (prefers-reduced-motion: reduce)` override collapsing transitions/animations to `0.01ms`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Quiet, bibliophilic, accurate, respectful of all six traditions.
- **Copy hygiene:** Zero exclamation marks in UI chrome, zero emojis in headings/nav/cards/buttons/footers, zero unverified claims (`"100+ Languages"`, `"24 Hour Access"`), zero hype adjectives.
- **Attribution:** Every quotation and reader names its exact source, edition, and public-domain/upstream provenance cleanly.

## Components

```yaml
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    padding: 10px 18px
    height: 40px
  button-secondary:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.md}"
    padding: 10px 16px
    height: 40px
  theme-switcher:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink-secondary}"
    rounded: "{rounded.full}"
    padding: 4px
    height: 36px
  folio-card:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.lg}"
    padding: 24px
  verse-folio:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.md}"
    padding: 24px
  audio-dock:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.none}"
    padding: 12px 24px
```

## Do's and Don'ts

- **Do** default to `data-theme="light"` (`#F7F3EA`) archival linen and support `sepia` (`#EFE6D5`) and `dark` (`#11100E`) across every page, modal, drawer, and dock.
- **Do** set Arabic (`dir="rtl" lang="ar"`) and Hebrew (`dir="rtl" lang="he"`) with `letter-spacing: 0` and generous line-height (`>= 1.9`).
- **Do** keep `1px` hairlines and surface tone steps as the primary visual structure, with antique brass strictly `<= 10%`.
- **Don't** use `Inter`, `aurora-blob` blur circles, `--glass-bg` glassmorphism, `bg-clip-text` gradient text, `--shadow-glow` neon shadows, or emoji icons anywhere in UI chrome.
- **Don't** alter DOM IDs, URL parameters, `localStorage` keys, or API contracts tested by `tests/*.test.mjs`.
