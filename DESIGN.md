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
- **Right:** Icon-only buttons, each with an accessible name: Search (`/` or `⌘K`), Destination and currency (`DestinationDialog`), Account, and Cart (`@ui-sdk/react/drawer`). The Cart icon is a bag with the number of Pieces printed on it, and a plain bag when the Cart is empty.
- **Below `xl`:** A menu button on the left opens the Menu drawer (`@ui-sdk/react/drawer`) from the left edge. Below `md`, Destination and currency and Account are only in that drawer, leaving Search and Cart on the right.
- **Destination and currency (`DestinationDialog`):** An `@ui-sdk/react/dialog` with a searchable country `Combobox` and a currency `Select`. The country starts as the one Cloudflare places the visitor in, and the currency follows it until the visitor chooses one, here or on a Piece page. Saving stores only what they changed. The Cart starts with this country.
- **Search (`SearchOverlay`):** A full-page `@ui-sdk/react/dialog` with the field on top, Brand, Category and Journal links on the left, and matching Pieces for sale on the right. Before anything is typed, it suggests the newest Pieces and their Brands. It reads the search plugin's `search` collection.

### Homepage (`/`)

1. **Cover** — “Made then. Worn now.” pairs a Piece with its detail photograph and the Catalogue link. Wide screens use three columns and an optional, pausable WebGPU light effect. Phones stack the cover and a compact caption. In an empty shop, the two illustrations in `public/editorial/` introduce the brand and direct visitors to the Archive, upcoming Drop or news signup. They are never used as listing photos.
2. **Selected pieces** — Up to six more Available Pieces alternate between large and small frames. Compact screens use two columns. Held Pieces remain in the Catalogue and do not count towards availability.
3. **A closer look** — The first selected Piece with Measurements supplies the study. A thread descends from the double Z and opens into a ruler. The photos crossfade with native scroll progress on wide screens. Measurements and Condition remain visible independently of the animation. Compact screens, reduced motion and browsers without scroll timelines keep a still photograph.
4. **Worn now** — The latest public Article in the `worn-now` Category supplies the story and controls curation. Its first three visible Pieces link to their detail pages with current state and pricing. With no published edit, the latest public Journal Article appears and the shop sorts the selection by recency. An empty Journal omits this section.
5. **Next Drop and footer** — The next unreleased Drop links to the reminder form and displays the visitor's local time. The shared footer provides news signup, customer and legal links, and a rotating hourglass that returns keyboard focus to the top. The footer shader uses the wordmark as a texture mask. The lettering and silk share the same folds and light at up to 30 fps while visible. Click the lettering or exposed background to pause or resume the animation. The same interaction works on ambient backgrounds throughout the storefront. Keyboard users can focus the surface and press Enter or Space. A static SVG and gradient take over with reduced motion or without WebGPU.
   - Saved Legal Pages and `Cookie settings` appear at the lower right, or in two left-aligned columns on phones. `Withdraw` is a link under Customer care. The local seed fills only empty pages with clearly marked preview content.
   - Optional public build variables `VITE_INSTAGRAM_HANDLE`, `VITE_PINTEREST_HANDLE` and `VITE_TIKTOK_HANDLE` enable individual social icons below the email form. Set each to a username without the leading @. Missing or invalid handles leave no empty space.

#### Preparing an edit

Publish a Journal Article in a Category with slug `worn-now`. Put the desired cover Piece first, followed by the other selected Pieces in reading order. Mentions, internal Piece links and Piece blocks all count. The first seven distinct Available Pieces with photos supply the cover and gallery. New arrivals fill gaps as stock changes. The Article cover is the photograph used for the story.

For the featured Piece, use a portrait as photo one, a detail as photo two and a flat lay as photo three. Missing photos shorten the sequence. A single photo is sufficient. Include actual measurements and any condition notes. The page skips the study if no selected Piece has measurements.

### Catalogue (`/shop`)

- Sticky inline utility bar: quick Category & Fit filter pills, `All Filters` drawer button, active filter chips, and `@ui-sdk/react/segmented-control` view switcher (`Gallery` 4-col / `Editorial` 2-col / `Index` tabular list).
- Container-query (`@container`) responsive `PieceCard` grid with 4:5 studio frames, hover secondary-photo crossfade (`@media (hover: hover) and (pointer: fine)`), subtle quick-add Cart control (icon only on phones, except in the one-column Editorial view), and shared `view-transition-name`.

### Piece Detail (`/pieces/$slug`)

- Expanded 4:5 photo gallery on the left, opening a full-screen lightbox with a pointer-tracking loupe. The gallery and the specification column scroll together with the page; neither is sticky. On desktop, once the specification has scrolled away beside a longer gallery, a compact title, Price and Cart action follows in the empty column until the gallery ends.
- Clean archival specification column on the right: Brands, Bodoni Moda Title, tabular Price (with Previous Price & currency switcher), honest one-of-one scarcity note, primary Add to Cart / Held / Scheduled / Sold action, 4-segment Condition indicator, **Laid-Flat Measurements with interactive "Your Fit" comparison rulers**, and `@ui-sdk/react/accordion` for Details, Provenance/Description, and Margin Scheme & Shipping. Every section starts open and closes independently. The last one ends with the time to ship out and a table of Shipping Rates by Shipping Zone.
- Related Pieces grid in the same Style below.

### Drop (`/drops/$slug`)

- Full-width `vgpu` atmospheric banner stage + Drop eyebrow, Bodoni Moda headline, crisp tabular countdown (`DD : HH : MM : SS`) with server-time drift compensation, Drop Limit badge, accessible Drop Reminder form (`@ui-sdk/react/field` + `:user-invalid`), and Scheduled Pieces preview grid (softly veiled before release, lifting cleanly when live).

### Archive (`/archive`)

- Museum-catalogue record of Sold and Retired Pieces with `@ui-sdk/react/segmented-control` switch between **Index Ledger** (semantic `<table>` with `<caption>`, `<th scope>`, and subtle cursor-follow preview on fine pointers) and **Gallery Grid**.

### Journal (`/journal`, `/journal/$slug`)

- **Index:** 3-col grid of Article cards (3:2 cover, category and date in mono, Bodoni Moda title), with Article Category pills above.
- **Article:** Centred headline and cover, then one `42rem` text column. Photos marked wide and blocks of three or more Pieces break out to `72rem`. Mentions show the Piece's current Price or state; Piece blocks reuse `PieceCard`.

### Cookie consent

- **Banner (`CookieBanner`):** Shown until the visitor chooses, along the bottom on phones and in the lower left corner above that. It never blocks the page. `Reject all` (outlined) and `Accept all` (filled) are the same size, side by side.
- **Settings (`CookieSettings`):** `@ui-sdk/react/drawer` from the right edge with one `@ui-sdk/react/switch` per category, off until agreed to. `Cookie settings` in the footer reopens it.

### Chat

- **Button (`Chat`):** A square icon button in the lower right corner of every page, hidden while the chat is off. It counts messages the visitor hasn't seen, and moves above a Piece's mobile action bar.
- **Panel:** `@ui-sdk/react/drawer` from the right edge, like the Cart. Messages follow the newest one until the visitor scrolls up. The visitor's own sit on the right on a subtle surface; Staff and the Assistant are named and sit on the left behind a hairline. What happened, such as who joined, is centred in mono.
- **Status line:** Above the message field. It says who answers, whether anyone is there and where a later answer goes, with the one or two things the visitor can do about it. It never promises somebody who isn't there.

### Cart, Checkout, Dispatch & Account

- **Cart Slide-Over (`CartPanel`):** `@ui-sdk/react/drawer` from right edge, real-time availability check, honest "Nothing is reserved until you check out" notice, Shipping Rate and total for the visitor's destination, and Checkout CTA.
- **Checkout Prep (`/cart`), Sign In / Sign Up:** Accessible forms using `@ui-sdk/react/field`, `:user-invalid` styling with ARIA sync, transparent Shipping Zone quotes, the same globe button as the header to open `DestinationDialog`, and German Margin Scheme / non-EU duties copy.
- **Account (`/account/*`):** A sidebar with the Customer's name and the pages Orders, Addresses and Sign-in & Security beside the page itself. Below `lg` it becomes a row of tabs above it. Each Order has its own page with the same content as its private link. Addresses are edited in place.
- **Order Dispatch (`/orders/$token`):** Clean horizontal step-route timeline, Cancellation Window timer, Shipment cards with copyable tracking numbers, printed cotton-rag Receipt card, and the shipping and invoice addresses.

---

## 5. Components & Technical Stack

- **Interactive Primitives:** `@ui-sdk/react` (`Drawer`, `Dialog`, `Select`, `SegmentedControl`, `Accordion`, `Field`, `Input`) with `@import "@ui-sdk/core/layer.css";` loaded first in `src/styles.css`.
- **Shader Layer:** `vgpu` (`effect`, `surface`, `clock`, `frameLoop`, `init`) + `wgslVitePlugin` in `vite.config.ts` compiling `archival-silk.wgsl` and `footer-silk.wgsl` at build time.
- **Motion:** CSS Scroll-Driven Animations (`scroll()` / `view()`), Same-Document View Transitions (`viewTransition: true` in TanStack Router), and `motion/react` (`AnimatePresence` / `motion` / `useReducedMotion`) for crisp compositor-only state transitions.
- **Photos:** Every storefront image goes through `ProtectedImage` (`src/components/shop/protected-image.tsx`), whose transparent layer keeps visitors from saving it directly.
- **Styling:** Tailwind CSS v4 `@theme inline` tokens in `src/styles.css`.
