# Zeitless · Storefront Design System

> **Status:** Active design specification. **Domain vocabulary:** Every customer-facing label and code identifier follows [CONTEXT.md](./CONTEXT.md) (`Piece`, `Drop`, `Cart`, `Hold`, `Order`, `Shipment`, `Measurements`, `Margin Scheme`, `Price Reduction`, `Previous Price`).

---

## 1. Visual Direction & Concept

**Zeitless** is a curated secondhand fashion archive storefront where every Piece is physical and one of one. The storefront is designed as a **Quiet Gallery Editorial** space — warm morning studio light, printed exhibition-catalogue typography, razor-sharp hairlines, and generous breathing room (drawing tonal poise from Acne Studios, Toteme, and Our Legacy, paired with modern scroll-driven choreography).

- **Light-only (Rule 1):** Dedicated daylight-calibrated OKLCH palette. Zero pure `#000000` or `#ffffff`.
- **Modern Web Guidance (Rule 2):** Native CSS Scroll-Driven Animations (`scroll()` / `view()`), Same-Document View Transitions, `@container` queries, `:user-invalid` form validation with ARIA sync, `fetchpriority` LCP optimization, `dvh`/`dvw` viewport units, `prefers-reduced-motion` opt-in motion, and Forced Colors Mode support.
- **Responsive Design (Rule 3):** Fluid `clamp()` scales capped at `max <= 2.5× min` (WCAG 1.4.4), component-level `@container` layouts, adaptive sticky navigation, and ≥44px touch targets on coarse pointers.

---

## 2. Color System (OKLCH Daylight Tokens)

All neutrals are softly tinted toward warm limestone (`hue ~82–85°`, low chroma `0.004–0.012`). Dynamic tints use `color-mix(in oklab, ...)` rather than `in oklch` to keep low-chroma neutral mixes hue-accurate across browsers.

| Token | Value | Role & Contrast |
| --- | --- | --- |
| `--surface` | `oklch(0.978 0.006 85)` | Primary gallery ground (warm alabaster) |
| `--surface-subtle` | `oklch(0.948 0.009 84)` | Studio photo frames, subtle secondary bands |
| `--surface-elevated` | `oklch(0.992 0.003 85)` | Drawers, popovers, sticky header glass, receipt paper |
| `--ink` | `oklch(0.195 0.008 75)` | Primary text, primary buttons (~16:1 on `--surface`) |
| `--ink-secondary` | `oklch(0.410 0.008 75)` | Body copy, secondary labels (~7.8:1 on `--surface`) |
| `--ink-muted` | `oklch(0.505 0.008 78)` | Indices, captions, timestamps (~5.1:1 on `--surface`, passes AA 4.5:1) |
| `--hairline` | `oklch(0.865 0.010 82)` | Editorial grid dividers, table rules |
| `--hairline-strong` | `oklch(0.605 0.012 80)` | Interactive control borders & input outlines (≥3.2:1 WCAG 1.4.11) |
| `--accent` | `oklch(0.525 0.145 32)` | Archival terracotta/sienna (~5.3:1 on `--surface`). Used strictly for live/held indicators, Price Reduction highlights, active ticks, and urgent states |
| `--accent-soft` | `color-mix(in oklab, var(--accent) 9%, var(--surface))` | Soft error/callout tint |
| `--status-available` | `oklch(0.440 0.088 152)` | Deep botanical moss for valid/available/delivered confirmations |

---

## 3. Typography

Three self-hosted Fontsource variable families (zero external font requests):

| Role | Family | Usage |
| --- | --- | --- |
| **Display** | `Bodoni Moda Variable` (`opsz`, regular & italic) | Editorial hero headlines, Drop titles, section headings, empty-state display |
| **Body & UI** | `Hanken Grotesk Variable` (400–600) | Navigation, Piece titles, descriptions, buttons, filters, form labels |
| **Tabular Data** | `JetBrains Mono Variable` (400–500) | Specimen numbers (`001`), centimetre Measurements, Prices, countdown digits, Order numbers (`tabular-nums`) |

Fluid scale (every `clamp` keeps `max <= 2.5 × min` for WCAG 1.4.4 zoom):

- `--text-display`: `clamp(2.25rem, 1.5rem + 3.2vw, 4.75rem)` (`line-height: 0.98`, `text-balance`)
- `--text-headline`: `clamp(1.75rem, 1.35rem + 1.8vw, 3.25rem)` (`line-height: 1.04`, `text-balance`)
- `--text-title`: `clamp(1.25rem, 1.05rem + 0.9vw, 1.875rem)` (`line-height: 1.15`)
- `--text-body`: `0.9375rem`–`1rem` (`line-height: 1.58`, `max-width: 68ch`, `text-pretty`)
- `--text-label`: `0.75rem` (`12px`, uppercase, `letter-spacing: 0.1em`, `font-weight: 500`) — never below 12px for readable copy.

---

## 4. Layout & Information Architecture

All existing routes and search parameters remain fully compatible with backend loaders and emails (`/shop`, `/pieces/$slug`, `/drops/$slug`, `/orders/$token`, `/cart`, `/archive`, `/account`, `/sign-in`, `/sign-up`, `/checkout/complete`, `/checkout/cancelled`).

### Global Navigation (`SiteHeader`)

- Sticky top bar (`64px` initial → `52px` condensed on scroll via CSS `animation-timeline: scroll(block root)` with `@supports` detection and `scroll-padding-top` synchronization).
- **Left (desktop, `xl` and up):** `Catalogue` (`/shop`), `Categories`, the next Drop (`/drops/$slug` when one is active or upcoming), `Archive` (`/archive`), `Journal` (`/journal`).
- **Center:** `ZEITLESS` editorial wordmark, centered at every width.
- **Right:** Icon-only buttons, each with an accessible name: Search (`/` or `⌘K`), Currency (`@ui-sdk/react/select`), Account, and Cart (`@ui-sdk/react/drawer`). The Cart icon is a bag with the number of Pieces printed on it, and a plain bag when the Cart is empty.
- **Below `xl`:** A menu button on the left opens the Menu drawer (`@ui-sdk/react/drawer`) from the left edge. Below `md`, Currency and Account are only in that drawer, leaving Search and Cart on the right.
- **Search (`SearchOverlay`):** A full-page `@ui-sdk/react/dialog` with the field on top, Brand, Category and Journal links on the left, and matching Pieces for sale on the right. Before anything is typed, it suggests the newest Pieces and their Brands. It reads the search plugin's `search` collection.

### Homepage (`/`)

1. **Editorial Hero + `vgpu` WebGPU Atmospheric Canvas:**
   - Full-bleed daylight `vgpu` WebGPU shader (`ArchivalSilkCanvas`) rendering slow, woven-linen optical light waves calibrated to `--surface` and `--surface-subtle` with gentle pointer parallax, automatic off-screen pause, `prefers-reduced-motion` static frame, visible Pause/Play motion button (WCAG 2.2.2), and CSS fallback.
   - Asymmetric 12-column editorial spread: left column introduces the archive ethos, live piece count, upcoming Drop callout, and primary browse CTA; right column spotlights a featured one-of-one Piece with direct `viewTransition` into `/pieces/$slug`.
2. **Scroll-Driven Editorial Manifesto Band:**
   - Three concise archival pillars (_One of One_, _Laid-Flat Measurements_, _Margin Scheme Transparency_) revealed via CSS `animation-timeline: view()` (`entry 0%` → `entry 100%`) with `IntersectionObserver` fallback.

### Catalogue (`/shop`)

- Sticky inline utility bar: quick Category & Fit filter pills, `All Filters` drawer button, active filter chips, and `@ui-sdk/react/segmented-control` view switcher (`Gallery` 4-col / `Editorial` 2-col / `Index` tabular list).
- Container-query (`@container`) responsive `PieceCard` grid with 4:5 studio frames, hover secondary-photo crossfade (`@media (hover: hover) and (pointer: fine)`), subtle quick-add Cart control, and shared `view-transition-name`.

### Piece Detail (`/pieces/$slug`)

- Sticky 4:5 photo stage with filmstrip thumbnails and full-screen pointer-tracking loupe on the left.
- Clean archival specification column on the right: Brands, Bodoni Moda Title, tabular Price (with Previous Price & currency switcher), honest one-of-one scarcity note, primary Add to Cart / Held / Scheduled / Sold action, 4-segment Condition indicator, **Laid-Flat Measurements with interactive "Your Fit" comparison rulers**, and `@ui-sdk/react/accordion` for Details, Provenance/Description, and Margin Scheme & Shipping.
- Related Pieces grid in the same Style below.

### Drop (`/drops/$slug`)

- Full-width `vgpu` atmospheric banner stage + Drop eyebrow, Bodoni Moda headline, crisp tabular countdown (`DD : HH : MM : SS`) with server-time drift compensation, Drop Limit badge, accessible Drop Reminder form (`@ui-sdk/react/field` + `:user-invalid`), and Scheduled Pieces preview grid (softly veiled before release, lifting cleanly when live).

### Archive (`/archive`)

- Museum-catalogue record of Sold and Retired Pieces with `@ui-sdk/react/segmented-control` switch between **Index Ledger** (semantic `<table>` with `<caption>`, `<th scope>`, and subtle cursor-follow preview on fine pointers) and **Gallery Grid**.

### Journal (`/journal`, `/journal/$slug`)

- **Index:** 3-col grid of Article cards (3:2 cover, category and date in mono, Bodoni Moda title), with Article Category pills above.
- **Article:** Centred headline and cover, then one `42rem` text column. Photos marked wide and blocks of three or more Pieces break out to `72rem`. Mentions show the Piece's current Price or state; Piece blocks reuse `PieceCard`.

### Cart, Checkout, Dispatch & Account

- **Cart Slide-Over (`CartPanel`):** `@ui-sdk/react/drawer` from right edge, real-time availability check, honest "Nothing is reserved until you check out" notice, subtotal, and Checkout CTA.
- **Checkout Prep (`/cart`), Sign In / Sign Up:** Accessible forms using `@ui-sdk/react/field`, `:user-invalid` styling with ARIA sync, transparent Shipping Zone quotes, and German Margin Scheme / non-EU duties copy.
- **Order Dispatch (`/orders/$token`) & Account (`/account`):** Clean horizontal step-route timeline, Cancellation Window timer, Shipment cards with copyable tracking numbers, printed cotton-rag Receipt card, and `@ui-sdk/react/accordion` Order list.

---

## 5. Components & Technical Stack

- **Interactive Primitives:** `@ui-sdk/react` (`Drawer`, `Dialog`, `Select`, `SegmentedControl`, `Accordion`, `Field`, `Input`) with `@import "@ui-sdk/core/layer.css";` loaded first in `src/styles.css`.
- **Shader Layer:** `vgpu` (`effect`, `surface`, `clock`, `frameLoop`, `init`) + `wgslVitePlugin` in `vite.config.ts` compiling `src/components/shop/shaders/archival-silk.wgsl` at build time.
- **Motion:** CSS Scroll-Driven Animations (`scroll()` / `view()`), Same-Document View Transitions (`viewTransition: true` in TanStack Router), and `motion/react` (`AnimatePresence` / `motion` / `useReducedMotion`) for crisp compositor-only state transitions.
- **Styling:** Tailwind CSS v4 `@theme inline` tokens in `src/styles.css`.
