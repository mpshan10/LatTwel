---
name: LatTwel — Warm Blooming Pastel Atelier
description: Warm blooming pastel linen, honey-butter, and espresso-brown design system for LatTwel's home-based craft and flexible-work platform.
colors:
  honey-butter: "#ECCFA0"
  honey-butter-hover: "#E2BE88"
  espresso-on-honey: "#362519"
  golden-ochre: "#8C5E2A"
  petal-cream: "#F9EED7"
  star-gold: "#C99E52"
  nude-brown: "#86634E"
  nude-brown-hover: "#755744"
  almond-beige: "#EFE1D1"
  deep-cocoa: "#3E2A1E"
  pure-white: "#FFFFFF"
  brick-error: "#BA1A1A"
  linen-canvas: "#FAF4EA"
  sandstone-band: "#F3E9DA"
  creamy-ivory: "#FFFDF9"
  oatmeal-fill: "#ECE0CE"
  warm-bisque: "#E3D4BF"
  nude-hairline: "#DECBB5"
  taupe-border: "#967B68"
  espresso-ink: "#322318"
  warm-umber: "#6B5445"
typography:
  display:
    fontFamily: "Playfair, Georgia, serif"
    fontSize: "3.5rem"
    fontWeight: 700
    lineHeight: 1.11
    letterSpacing: "-0.047rem"
  headline:
    fontFamily: "Playfair, Georgia, serif"
    fontSize: "2.375rem"
    fontWeight: 700
    lineHeight: 1.21
    letterSpacing: "-0.031rem"
  title:
    fontFamily: "Poppins, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
  body:
    fontFamily: "Poppins, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Poppins, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.43
    letterSpacing: "0.015rem"
  mono:
    fontFamily: "Source Code Pro, monospace"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
    letterSpacing: "0em"
  myanmar:
    fontFamily: "Noto Sans Myanmar, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.85
    letterSpacing: "0em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
  4xl: "96px"
components:
  button-primary:
    backgroundColor: "{colors.honey-butter}"
    textColor: "{colors.espresso-on-honey}"
    rounded: "{rounded.full}"
    padding: "14px 32px"
  button-primary-hover:
    backgroundColor: "{colors.honey-butter-hover}"
    textColor: "{colors.espresso-on-honey}"
  button-secondary:
    backgroundColor: "{colors.nude-brown}"
    textColor: "{colors.pure-white}"
    rounded: "{rounded.full}"
    padding: "14px 32px"
  button-secondary-hover:
    backgroundColor: "{colors.nude-brown-hover}"
    textColor: "{colors.pure-white}"
  button-outline:
    backgroundColor: "{colors.creamy-ivory}"
    textColor: "{colors.espresso-ink}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
  button-outline-hover:
    backgroundColor: "{colors.oatmeal-fill}"
    textColor: "{colors.espresso-ink}"
  chip-active:
    backgroundColor: "{colors.honey-butter}"
    textColor: "{colors.espresso-on-honey}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  chip-default:
    backgroundColor: "{colors.creamy-ivory}"
    textColor: "{colors.warm-umber}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  badge-status:
    backgroundColor: "{colors.almond-beige}"
    textColor: "{colors.deep-cocoa}"
    rounded: "{rounded.sm}"
    padding: "4px 12px"
  card-surface:
    backgroundColor: "{colors.creamy-ivory}"
    textColor: "{colors.espresso-ink}"
    rounded: "{rounded.xl}"
    padding: "24px"
  input-field:
    backgroundColor: "{colors.linen-canvas}"
    textColor: "{colors.espresso-ink}"
    rounded: "{rounded.lg}"
    padding: "12px 16px"
  navbar:
    backgroundColor: "{colors.linen-canvas}"
    textColor: "{colors.espresso-ink}"
    height: "80px"
---

# Design System: LatTwel — Warm Blooming Pastel Atelier

## Overview

**Creative North Star: "The Sunlit Artisan Atelier"**

This visual system frames home-based craft work with the warmth, calm, and dignity of a sunlit textile studio. Rather than feeling like a cold corporate job board or a loud consumer marketplace, every surface is built from unbleached linen, sandstone, oatmeal, and creamy ivory, grounded by deep espresso-brown typography and punctuated by blooming honey-butter pastel actions.

Information density stays generous and breathable so Workers balancing household schedules can scan opportunities, piece rates, and timelines without visual fatigue. Tonal section bands alternate gently between linen canvas and sandstone beige, while crisp hairline borders and soft card elevation keep interactive controls immediately legible.

**Key Characteristics:**
- Warm pastel yellow, linen-beige, and nude-brown material palette with zero sterile cold-gray surfaces.
- Editorial serif headlines (`Playfair`) paired with approachable geometric body copy (`Poppins`) and tabular monospace rates (`Source Code Pro`).
- Pill-shaped primary and filter actions contrasted against softly rounded rectangular cards and inputs.
- Unboxed inline metadata rows on craft opportunity cards to avoid badge clutter.
- High-contrast espresso ink on warm pastel buttons to maintain accessible legibility without losing softness.

## Colors

A tactile, sunlit palette anchored in warm linen and sandstone neutrals (roughly 60% of the viewport), layered with creamy ivory cards (30%), and accented by honey-butter pastel and nude-brown actions (10%).

### Primary
- **Honey Butter** (`honey-butter`): Primary CTA button fill, active filter chip fill, and brand emblem circle. Always paired with deep Espresso on Honey text for strong contrast.
- **Honey Butter Hover** (`honey-butter-hover`): Pressed and hover fill for primary pastel buttons.
- **Espresso on Honey** (`espresso-on-honey`): Primary ink placed on Honey Butter and Petal Cream fills.
- **Golden Ochre** (`golden-ochre`): Accessible warm amber-ochre used for text links, section kickers, active navigation labels, key metrics, category counts, and compensation rates.
- **Petal Cream** (`petal-cream`): Delicate pastel tint for icon badges, saved-bookmark active fills, text selection highlights, and craft placeholders.
- **Star Gold** (`star-gold`): Warm muted gold reserved for 5-star review icons in community testimonials.

### Secondary
- **Nude Brown** (`nude-brown`): Secondary high-emphasis button fill (such as Vendor/Employer actions), secondary metric accents, and secondary section kickers.
- **Nude Brown Hover** (`nude-brown-hover`): Hover state for secondary Nude Brown buttons.
- **Almond Beige** (`almond-beige`): Soft container fill for trust badges, open-role counters, applied-state pills, and alternating step icon tiles.
- **Deep Cocoa** (`deep-cocoa`): High-contrast label text inside Almond Beige containers.
- **Pure White** (`pure-white`): Crisp foreground ink on Nude Brown buttons and error banners.

### Neutral
- **Linen Canvas** (`linen-canvas`): Primary warm page background, sticky header backdrop (at 95% opacity with blur), and default input field fill.
- **Sandstone Band** (`sandstone-band`): Alternating full-width section background used to separate major showcase and opportunity bands from the main canvas.
- **Creamy Ivory** (`creamy-ivory`): Elevated surface fill for cards, the search bar container, hero visual footer strips, outline buttons, and modal dialogs.
- **Oatmeal Fill** (`oatmeal-fill`): Subdued surface fill for outline button hovers, image loading backdrops, and neutral avatar chips.
- **Warm Bisque** (`warm-bisque`): Highest neutral container tint for recessed accents and hover tracks.
- **Nude Hairline** (`nude-hairline`): Standard `1px` border across cards, inputs, section dividers, sticky header rules, and footer secondary copy.
- **Taupe Border** (`taupe-border`): Stronger muted divider used for inline middle dots (`·`) and dark-footer structural rules.
- **Espresso Ink** (`espresso-ink`): Primary heading/body ink on light surfaces and the inverted dark background for the global footer and modal scrim (at 55% opacity).
- **Warm Umber** (`warm-umber`): Secondary body copy, muted metadata, form labels, and inactive navigation links.
- **Brick Error** (`brick-error`): Semantic destructive and validation error ink.

### Named Rules
**The Espresso-on-Pastel Rule.** Never place white text on Honey Butter (`honey-butter`) or Petal Cream (`petal-cream`). Always pair warm pastel fills with Espresso on Honey (`espresso-on-honey`) or Golden Ochre (`golden-ochre`) to maintain WCAG AA contrast.

**The Warm Neutral Canvas Rule.** Avoid pure `#FFFFFF` page backgrounds or cool blue-gray borders. Every neutral background, card, divider, and ink tone must carry a warm beige or umber undertone.

## Typography

**Display Font:** Playfair (weights `600`, `700`; normal and italic; fallback `Georgia, serif`)
**Body Font:** Poppins (weights `400`, `500`, `600`; fallback `sans-serif`)
**Label/Mono Font:** Source Code Pro (weight `500`; fallback `monospace`)

**Character:** Editorial confidence meets everyday clarity. `Playfair` brings handcrafted magazine warmth to hero statements, section headings, and KPI figures, while `Poppins` keeps navigation, form labels, and descriptions effortlessly scannable. When applied to LatTwel's bilingual Burmese/English interface, pair `Noto Sans Myanmar` directly after `Playfair` and `Poppins` in the font stack and relax body line-height to `1.85` for Myanmar script readability.

### Hierarchy
- **Display** (`700`, `32px` mobile / `56px` desktop, `38px` / `62px` line-height, `-0.5px` / `-0.75px` tracking): Hero headline only, balanced with `text-balance`.
- **Headline** (`700`, `28px` mobile / `38px` desktop, `34px` / `46px` line-height, `-0.25px` / `-0.5px` tracking): Major section headings (`Popular Job Categories`, `How It Works`, `Featured Job Opportunities`, `Stories from Our Makers`). KPI metrics use `Playfair` `600` at `24px–28px` (`36px` line-height) with tabular numerals.
- **Title** (`600`, `20px` cards / `16px` compact footers, `28px` / `24px` line-height): Card titles, modal titles, step titles, and footer column headings.
- **Body** (`400`, `17px` lead with `28px` line-height; `15px` standard with `24px` line-height; `13px` metadata with `20px` line-height): Descriptions, testimonials, studio metadata, and helper text. Constrain lead copy to `65ch` (`max-w-prose`).
- **Label** (`600` for buttons/nav/kickers at `14px`, `500–600` for chips/tags/form labels at `12px`, `+0.15px–0.25px` tracking): Interactive controls, tabs, kickers, and trust badges.
- **Mono** (`500`, `14px`, `20px` line-height, `tabular-nums`): Compensation rates and numeric figures so rows and columns align cleanly.

### Named Rules
**The Tabular Money Rule.** Every compensation rate, open-role count, and impact metric must enable `tabular-nums` so numbers never jitter when filtered or updated.

## Layout

The page follows a rhythmic vertical flow of alternating linen-canvas (`linen-canvas`) and sandstone-beige (`sandstone-band`) bands separated by `1px` Nude Hairline horizontal borders.

- **Standard Container:** `1280px` max width (`max-w-7xl`) with `16px` mobile / `32px` desktop horizontal padding for the navbar, hero, how-it-works, empowerment split card, testimonials, and footer.
- **Showcase & Marketplace Container:** `1152px` max width (`max-w-6xl`) with intentionally generous side breathing room (`32px` mobile, `56px` tablet, `80px` desktop horizontal padding) and spacious `64px` mobile / `96px` desktop vertical section padding on category showcase and featured opportunity bands.
- **Grid Columns:**
  - Hero & Empowerment Split: 12-column responsive grid (`6 + 6` split on `1024px+`, `32px` gap, equal-height stretch).
  - Search Bar: 12-column form bar (`4 + 3 + 2 + 3` columns on `768px+`, `16px` gap, bottom-aligned controls).
  - Craft Categories: `1` column mobile → `2` columns small (`640px`) → `5` columns desktop (`1024px`), `28px–32px` gap.
  - How It Works: `1` → `2` → `4` columns, `24px` gap.
  - Featured Opportunities & Testimonials: `1` → `2` → `3` columns, `24px–32px` gap.
- **Sticky Navigation:** `80px` tall header pinned to top (`z-40`) with translucent linen backdrop (`95%` opacity + `4px` backdrop blur).

## Elevation & Depth

This system uses a **hybrid tonal-layering and crisp-hairline** depth model with restrained ambient shadows. Surfaces step gently from Linen Canvas (`linen-canvas`) to Sandstone Band (`sandstone-band`) to Creamy Ivory (`creamy-ivory`), framed by `1px` Nude Hairline borders (`nude-hairline`) so separation remains crisp even before shadows appear.

### Shadow Vocabulary
- **Ambient Card** (`box-shadow: 0 1px 2px 0 rgba(50, 35, 24, 0.06)`): Subtle resting lift on elevated Creamy Ivory cards, the search bar, and icon medallions.
- **Elevated Frame / Card Hover** (`box-shadow: 0 4px 12px -2px rgba(50, 35, 24, 0.09), 0 2px 4px -2px rgba(50, 35, 24, 0.05)`): Applied to the hero photography frame at rest and to opportunity cards on hover (`150ms` transition).
- **Modal Dialog** (`box-shadow: 0 20px 32px -8px rgba(50, 35, 24, 0.22), 0 8px 14px -6px rgba(50, 35, 24, 0.12)`): Reserved exclusively for floating dialogs over the `55%` Espresso Ink backdrop scrim (`2px` blur).

### Named Rules
**The Hairline First Rule.** Never rely on heavy drop shadows to separate cards from the canvas. Pair every Creamy Ivory surface with a `1px` Nude Hairline border first, and use soft shadows only as secondary depth feedback.

**The Quiet Motion Rule.** Entrance reveals travel at most `12px` vertically over `350–400ms` using `cubic-bezier(0.16, 1, 0.3, 1)`, interactive color and shadow transitions complete in `150ms`, and `prefers-reduced-motion` disables smooth scrolling and motion offsets.

## Shapes

Form language contrasts **full-pill interactive actions** with **softly rounded architectural containers** so visitors instantly distinguish clickable actions from content frames:

- **Full Pill (`9999px`):** All primary, secondary, and outline buttons, category filter chips, circular icon buttons (bookmark, mobile menu, brand medallion), and artisan monogram avatars.
- **Soft Architectural Card (`16px`):** Opportunity cards, category cards, workflow step cards, hero visual frame, search bar container, testimonial cards, empowerment split container, and modal dialogs.
- **Recessed Input & Media (`12px`):** Text inputs, select dropdowns, step icon boxes (`48×48px`), and inset photography panels inside cards.
- **Compact Trust Tag (`6px–8px`):** Subtle eyebrow trust badges (`8px` radius) and open-role count chips (`6px` radius) so passive informational pills never compete with full-pill buttons.

## Components

Every component combines warm tactile surfaces, `1px` Nude Hairline framing, and `150ms` state transitions with clear `2px` Honey Butter focus rings (`outline-offset: 2px`).

### Buttons
- **Shape:** Full pill (`9999px`), single-line `whitespace-nowrap`, `Poppins 600` (`14px`).
- **Primary:** Honey Butter fill (`honey-butter`), Espresso on Honey ink (`espresso-on-honey`), generous padding (`14px 32px` hero, `10px 20px` navbar, `8px 16px` card footer).
- **Hover / Focus:** Shifts to Honey Butter Hover (`honey-butter-hover`) in `150ms`; `2px` Honey Butter focus-visible outline offset by `2px`.
- **Secondary:** Nude Brown fill (`nude-brown`) with Pure White text (`pure-white`), shifting to Nude Brown Hover (`nude-brown-hover`) on hover.
- **Outline:** Creamy Ivory or Linen Canvas fill with `1px` Nude Hairline border (`nude-hairline`) and Espresso Ink text, shifting to Oatmeal Fill (`oatmeal-fill`) on hover.
- **Text / Ghost Action:** Warm Umber label (`13px`, `500`), shifting to Golden Ochre (`golden-ochre`) on hover (used for secondary `Details` links).

### Chips
- **Style:** Full-pill filter tabs (`9999px`), `12px` `Poppins 600`, `8px 16px` padding.
- **State:** Selected chips use Honey Butter fill with Espresso on Honey ink; unselected chips use Creamy Ivory fill, `1px` Nude Hairline border, and Warm Umber ink turning Golden Ochre on hover.
- **Status Badges:** Compact `6px–8px` rounded Almond Beige (`almond-beige`) tags with Deep Cocoa (`deep-cocoa`) text (`12px`, `500–600`) for trust labels and applied/open counts.

### Cards / Containers
- **Corner Style:** Softly rounded `16px` (`rounded.xl`).
- **Background:** Creamy Ivory (`creamy-ivory`) over Linen Canvas or Sandstone Band backgrounds.
- **Shadow Strategy:** Ambient Card shadow at rest; interactive opportunity cards step up to Elevated Frame shadow on hover, while category cards lift `-4px` with a `1.05x` image scale over `300ms`.
- **Border:** `1px solid` Nude Hairline (`nude-hairline`).
- **Internal Padding:** `24px` standard cards (`20px–24px` category card text areas, `24px–32px` split feature cards).

### Inputs / Fields
- **Style:** `12px` rounded (`rounded.lg`), Linen Canvas (`linen-canvas`) fill inside Creamy Ivory containers, `1px` Nude Hairline border, `12px 16px` padding (`40px` left padding when paired with a leading `16px` icon), `15px` `Poppins 400` text with Warm Umber placeholders.
- **Focus:** Border shifts to Honey Butter (`honey-butter`) with a `1px` Honey Butter ring and no default browser outline.
- **Labels:** `12px` `Poppins 500` in Warm Umber (`+0.25px` tracking), stacked `4px` above the field.

### Navigation
- **Style:** Sticky `80px` header in `95%` translucent Linen Canvas with `4px` backdrop blur and a `1px` bottom Nude Hairline rule.
- **Structure:** Three balanced zones — brand medallion (`40×40px` Honey Butter circle with `Feather` icon) + `20px Playfair 600` wordmark on the left; `14px Poppins 600` single-line links in the center (`Golden Ochre` when active, `Warm Umber` with `Golden Ochre` hover + `4px`-offset underline); pill auth/account buttons on the right.
- **Mobile Treatment:** Collapses below `1024px` into a `44×44px` circular outline toggle opening a full-width Linen Canvas drawer with vertical links and equal-width pill auth controls.

### Modals / Dialogs
- **Style:** Centered `max-w-lg` (`512px`) Creamy Ivory dialog (`16px` radius, `24px–32px` padding, `1px` Nude Hairline border, Modal Dialog shadow) above a `55%` Espresso Ink scrim with `2px` blur. Dismissible via backdrop click or `Escape`.

### Signature Component: Unboxed Craft Opportunity Card
Each opportunity card avoids noisy pill-badge piles by pairing a single **unboxed inline metadata row** (`Category` in Golden Ochre `600` + `·` in Taupe Border + `Perk` in Nude Brown) with a `36×36px` circular bookmark toggle (`Petal Cream` fill when saved). Below the `20px` title, studio/location line, and description, a `1px` Nude Hairline footer aligns the `Source Code Pro` tabular rate on the left with a quiet `Details` button and a pill `Apply Now` (or Almond Beige `Applied`) control on the right.

## Do's and Don'ts

### Do:
- **Do** alternate Linen Canvas (`#FAF4EA`) and Sandstone Band (`#F3E9DA`) across major page sections, separated by `1px` Nude Hairline borders (`#DECBB5`).
- **Do** keep primary Honey Butter (`#ECCFA0`) and Petal Cream (`#F9EED7`) fills paired exclusively with dark Espresso (`#362519`) or Golden Ochre (`#8C5E2A`) text.
- **Do** format every pay rate, role counter, and impact stat with `tabular-nums` (and `Source Code Pro` for currency/piece rates).
- **Do** keep opportunity card metadata unboxed (`Category · Perk`) so the card stays scannable and calm.
- **Do** use full-pill radii (`9999px`) for buttons and filter chips while keeping containers at `16px` and inputs at `12px`.

### Don't:
- **Don't** place white text on Honey Butter (`#ECCFA0`) or Petal Cream (`#F9EED7`) surfaces.
- **Don't** introduce cold slate grays, neon purples, or pure `#FFFFFF` page canvases into this palette.
- **Don't** stack multiple boxed tag pills at the top of opportunity cards where the unboxed inline metadata row belongs.
- **Don't** rely on heavy shadows without a `1px` Nude Hairline border (`#DECBB5`) on elevated cards.
- **Don't** omit `Noto Sans Myanmar` fallback and generous line-height when applying this system to Burmese-language views in LatTwel.
