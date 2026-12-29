---
name: OUR DAY
description: A warm wedding experience combining a playful pixel garden with refined editorial illustration.
colors:
  ivory: "#F5F0E6"
  paper: "#FFFCF6"
  sage: "#A8B99A"
  garden-paper: "#F5EFDF"
  garden-green: "#DFE9D2"
  garden-edge: "#6E795A"
  garden-ink: "#344D36"
  rose-paper: "#F4DFDB"
  rose-edge: "#A27677"
  rose-ink: "#654950"
  envelope: "#F8ECDD"
  wood: "#795E44"
  map-gate: "#C7A06E"
  map-album: "#B97B90"
  map-letter: "#D39A9D"
  map-water: "#8EB8BE"
  pixel-sign-ink: "#344D36"
  pixel-own-paper: "#FFF5DD"
  pixel-guest-ink: "#324B36"
  pixel-flower-ink: "#69494C"
  pixel-sign-fill: "#F5EFDF"
  pixel-own-fill: "#405B43"
  pixel-guest-fill: "#DDE8CC"
  pixel-bubble-fill: "#F9E6DD"
  forest: "#526B50"
  rose: "#DDAFAF"
  butter: "#E8D49B"
  ink: "#594F48"
  muted: "#6E6A62"
  forest-deep: "#3E5440"
  rose-deep: "#8A5A61"
  butter-deep: "#7A5E2C"
  line: "#DDD5C6"
  border: "#8E8475"
  focus: "#3E5440"
  success: "#3E6B45"
  success-surface: "#E3EDDD"
  warning: "#8A5A12"
  warning-surface: "#F6EACB"
  error: "#A23E36"
  error-surface: "#F7E1DC"
  info: "#3F6378"
  info-surface: "#DFE9EE"
  disabled-surface: "#E8E2D6"
  disabled-text: "#8B887F"
typography:
  display: "Selected 2026-12-07: MaruBuri (candidate B); awaiting joint PO/TL approval"
  body: "Proposed: Pretendard (both candidates)"
  pixel: "Proposed: Galmuri11, short decorative labels only"
  scale:
    ceremony: "32px / 1.35, display serif 700"
    section: "24px / 1.4, display serif 700"
    title: "20px / 1.4, body sans 600"
    body: "16px / 1.7, body sans 400"
    label: "15px / 1.5, body sans 500"
    meta: "14px / 1.6, body sans 400"
    pixel: "22px (11px x 2), pixel 400"
spacing:
  unit: "4px"
  page-gutter-mobile: "20px"
  section-gap: "32px"
  card-padding: "16px"
radius:
  card: "16px"
  button: "12px"
  pill: "999px"
---

# OUR DAY — Design System Seed

## Overview

**Creative North Star: The Garden Between Two Worlds**

OUR DAY is a wedding experience that connects a refined editorial wedding identity with a playful, welcoming pixel-art garden.

The product should feel like stepping out of a beautifully curated wedding invitation and through an arch into a small, living garden. The invitation itself is a separate service (D-014, decided 2026-12-08); OUR DAY begins at its garden link.

The visual identity has two complementary worlds:

1. **Pixel Garden:** The interactive 2D world, avatars, flowers, paths, and game interactions.
2. **Editorial Wedding:** The welcome panel in front of the arch, the wedding information card, the venue screen panels, the static outage page, memory cards, and festival presentation. The mobile invitation is not designed here (D-014).

These worlds share a palette, floral motifs, warmth, and visual restraint. They must not be rendered as two unrelated products.

**Audience and context**

- Wedding guests accessing the experience primarily on mobile browsers.
- Guests should understand how to enter and participate without installing an app.
- The experience must remain usable for guests unfamiliar with games.
- The wedding date is February 27, 2027.

**The Two-World Rule.** Use pixel art for interactive game objects and editorial illustration for wedding storytelling and decorative surfaces. Do not mix both styles inside one asset unless the composition explicitly requires it.

**The Warm Welcome Rule.** Every screen should feel inviting and celebratory, never competitive, noisy, or difficult to understand.

## Colors

The palette is a proposed seed and must be reviewed against the first implemented screens.

- **Ivory (`#F5F0E6`):** Primary warm background. Use for invitation surfaces and large quiet areas.
- **Paper (`#FFFCF6`):** Cards and elevated editorial content.
- **Sage (`#A8B99A`):** Main botanical accent. Use for garden surfaces and secondary UI emphasis.
- **Forest (`#526B50`):** Strong contrast for primary actions, important labels, and readable text on light backgrounds.
- **Rose (`#DDAFAF`):** Romantic accent for flowers, highlights, and selected decorative details.
- **Butter (`#E8D49B`):** Small celebratory highlights and warm decorative accents.
- **Ink (`#594F48`):** Primary text color on light surfaces.
- **Muted (`#6E6A62`):** Secondary text and quiet metadata. *Proposed 2026-12-07:* darkened from `#8B887F`, which measured 3.12:1 on Ivory and failed body-text contrast (critique F5). The old value survives only as `disabled-text`.

**The Botanical Balance Rule.** Green should establish the world; rose and butter should add warmth. Avoid using all accent colors at equal visual weight.

**Contrast Rule.** Never use pale decorative colors as the only way to communicate an action, status, or important text.

### Roles (Proposed 2026-12-07)

Added after the first design critique (findings F5–F9). The brand palette above keeps its job; these roles say which value carries text, action, state and focus, so screens do not improvise. Every pair below was computed against WCAG 2.x, not judged by eye.

| Role | Token | Use |
|---|---|---|
| Primary text | `ink` | Body copy, labels, guest instructions |
| Secondary text | `muted` | Metadata, captions, helper text |
| Primary action | `forest` fill, `paper` text | The one main action on a screen |
| Strong green | `forest-deep` | Primary action and focus over the garden; also the pixel-art leaf outline, so the two worlds share their darkest green |
| Accent text | `rose-deep`, `butter-deep` | Rose or butter meaning carried in text or a selected state. Plain `rose` and `butter` are decoration only |
| Separator | `line` | Decorative dividers. Never the only edge of a control |
| Control edge | `border` | Inputs, secondary buttons, checkboxes: anything that must be found |
| Focus | `focus` | 2px ring with a 2px `paper` gap, on every focusable element |
| Status | `success`, `warning`, `error`, `info` | Text and icon colour for state. Each has a `-surface` tint for its banner or chip background |
| Disabled | `disabled-surface`, `disabled-text` | Unavailable controls. Exempt from contrast, so pair with a reason in text when the guest needs to know why |

**Verified contrast** (AA: text 4.5:1, large text and UI 3:1):

| Pair | Ivory | Paper |
|---|---|---|
| `ink` text | 7.01 | 7.78 |
| `muted` text | 4.74 | 5.26 |
| `forest` text | 5.17 | 5.73 |
| `rose-deep` text | 4.98 | 5.52 |
| `butter-deep` text | 5.34 | 5.92 |
| `success` / `warning` / `error` / `info` text | 5.45 / 5.21 / 5.64 / 5.66 | 6.04 / 5.77 / 6.25 / 6.28 |
| `border` (UI edge) | 3.24 | 3.59 |
| `focus` ring | 7.26 | 8.05 |

- Status text on its own surface: `success` 5.13, `warning` 4.94, `error` 5.11, `info` 5.21; `ink` on any status surface is 6.36 or more.
- `paper` text on `forest` 5.73, on `forest-deep` 8.05.

### Color over the garden (Proposed 2026-12-07)

The garden ground is Sage, a middle value. No text token reads on it: `ink` 3.82, `forest` 2.81, `paper` 2.04 (critique F6, F7). So nothing sits on the bare garden except pixel art.

- **On-garden label:** nicknames, flower message tags and place names sit on a `paper` plate with `ink` text (7.78:1) and a 1px `forest-deep` edge (3.95:1 against Sage), so the plate itself is findable. No bare text on the garden, ever.
- **HUD dock:** game controls live on a `paper` surface separated from the world, so the primary action keeps its normal `forest` fill (5.73:1 against Paper). A control that must float on the garden uses `forest-deep` fill with a 2px `paper` edge (3.95:1 against Sage).
- **Focus over the garden:** the same `focus` ring; it measures 3.95:1 against Sage.
- **Rose and butter in the garden are decoration.** Rose against Sage is 1.07:1 and nearly vanishes for deuteranopia (ΔE 6.2); butter is 1.42:1. Rose and butter pixel sprites always carry their dark outline (`#8A5A61`, `#8F7038` in the pixel ramp), and anything a guest must find, such as their own flower or a selected object, is marked by shape (a marker, plate or outline), not by hue.

### Garden stationery roles (implemented 2026-12-28)

The implemented wood / sage / rose plates extend the original paper/ink rule without changing the Pixel Garden + Editorial Wedding identity. UI tokens live in `units/u1-first-slice/client/styles.css`; Phaser's numeric palette is grouped as `GARDEN_PLATES` in `garden-scene.ts`. Tile/sprite ramps are original art colors, not controls.

| Role | Surface / text | Edge and cue |
|---|---|---|
| Map / recorded information | garden-paper / forest-deep | garden-edge; explicit names and map symbols |
| Garden destination | garden-green / garden-ink | garden-edge; touch buttons, 44px minimum |
| Temporary greeting panel | envelope / ink | rose-edge; distinguishes ephemera from saved flowers |
| Wish / flower note | rose-paper / rose-ink | rose-edge; text label and iconic art |
| Pixel wayfinding signs | #F5EFDF / #344D36 | sage outline #6E795A, trim #A8B99A |
| Own nickname | #405B43 / #FFF5DD | #2D4232 outline, #ADC29A trim |
| Other nickname | #DDE8CC / #324B36 | #657D5D outline, #F4EDD2 trim |
| Pixel flower note | #F4DFDB / #69494C | #A27677 outline, #FFEDDB trim |
| Pixel transient bubble | #F9E6DD / #654950 | #956A6E outline and speech tail |

Editorial dialogs on desktop are centered with 584px maximum width; on mobile they remain bottom sheets and use safe-area padding. Map destination controls and greeting controls have 44px touch targets. Use the same warm paper, clear forest text, and role-specific border on new widgets. The actual on-garden font remains the readable system Korean sans fallback until a licensed, optimized self-hosted font is prepared. Transparent scrims and pixel art highlights/shadows are intentional compositing colors.

### Color is never the only cue (Proposed 2026-12-07)

The four status colours share a lightness (L* 40–42) so all four pass body-text contrast. The side effect: for protanopia, `success` and `error` differ by only ΔE 8 (critique F8, F9). Every state therefore carries three cues:

1. **An icon with its own shape:** check for success, triangle for warning, circle-cross for error, circle-i for info. Connection states use their own glyphs (connected, reconnecting, offline).
2. **A word:** for example "저장했어요", "다시 연결하는 중", "연결이 끊겼어요".
3. **Colour**, last and redundant.

The same rule covers the garden: flower kinds, ownership and selection are told apart by silhouette and markers. Never use a colour difference alone.

No dark theme is planned for the MVP. If one is added, compose it separately rather than inverting these values.

## Typography

Typography should distinguish editorial wedding content from functional product UI.

- Use a refined serif display face for selected wedding titles and ceremonial moments.
- Use a highly legible Korean sans-serif for body copy, navigation, controls, and guest instructions.
- Use pixel fonts only for short decorative game labels when readability remains acceptable.
- Do not use pixel fonts for paragraphs, forms, legal notices, or essential instructions.
- Keep Korean line-height generous, especially on mobile.
- Font families are not finalized. Select fonts after checking Korean glyph coverage, licensing, loading performance, and mobile rendering.

**The Readability First Rule.** The guest must understand the action before noticing the decoration.

### Candidates (Proposed 2026-12-07)

Two candidate pairings, both checked for licence and Korean coverage, rendered side by side at 390px in `docs/design-review/typography/specimen.html` (screenshot `specimen-900.png`). They differ only in the ceremonial serif. Body, UI and pixel faces are shared. The Product Owner and Technical Lead pick one.

| Role | A — warm | B — refined |
|---|---|---|
| Ceremony and section titles | **Gowun Batang** (고운바탕). Soft serif that keeps a trace of the brush. Weights 400 and 700. SIL OFL 1.1. On Google Fonts, which serves Korean in unicode-range slices automatically | **MaruBuri** (마루부리, Naver). Contemporary, even serif. 5 weights (Thin to Bold). SIL OFL 1.1. Served from Naver's font CDN; no Google Fonts slicing, so self-hosting needs our own subsetting |
| Body, UI, forms, on-garden labels | **Pretendard**. SIL OFL 1.1. Variable weight; dynamic-subset build downloads only the glyphs a page uses | same |
| Decorative pixel labels | **Galmuri11** (갈무리11). Bitmap-style font. SIL OFL 1.1 (derivatives may not use the name "Galmuri") | same |

**Selected 2026-12-07: B, MaruBuri.** Chosen over the recommendation (A, for its warmth and simpler delivery) for its more premium, editorial presence. It still needs the joint Product Owner and Technical Lead approval to become final. Consequences:

- The garden side must carry the warmth and playfulness on its own, through the pixel art, Galmuri labels and copy; the serif now leans firmly editorial.
- Delivery: MaruBuri is not on Google Fonts, so production needs its own subsetting (or a sliced self-hosted build) before launch. Load only Bold (ceremony, section) and Regular (small serif lines such as the date).
- Gowun Batang stays documented as the fallback choice if delivery or rendering tests on real phones go badly.

**Rejected alternative for the pixel role:** NeoDunggeunmo (Neo둥근모, OFL 1.1). Its DOS-era character reads retro-computer rather than warm garden.

### Roles and scale (Proposed 2026-12-07)

Mobile-first values. Every role is told apart by more than size: family, weight and colour change too.

| Role | Face | Size / line height | Weight | Use |
|---|---|---|---|---|
| `ceremony` | display serif | 32 / 1.35 | 700 | Couple names, the invitation's opening line, Festival title |
| `section` | display serif | 24 / 1.4 | 700 | Invitation section titles (오시는 길, 인사말) |
| `title` | Pretendard | 20 / 1.4 | 600 | Screen titles in product UI (아바타를 골라 주세요) |
| `body` | Pretendard | 16 / 1.7 | 400 | All reading text and guest instructions. 16px is the floor |
| `label` | Pretendard | 15 / 1.5 | 500 | Form labels, info-list values, HUD buttons (15–17) |
| `meta` | Pretendard, `muted` | 14 / 1.6 | 400 | Status lines, timestamps, helper text. Never smaller than 14 |
| `pixel` | Galmuri11 | 22 (11 × 2) / 1 | 400 | Short decorative labels in the garden only |

- **Korean line breaking:** `word-break: keep-all` with `overflow-wrap: anywhere` on all Korean text, so words do not split mid-syllable-cluster but long nicknames still wrap. `text-wrap: balance` on ceremony and section titles, `text-wrap: pretty` on body.
- **Measure:** Hangul syllables are about 1em wide. On a 390px phone, the 20px gutters give about 21 syllables of 16px body per line, which suits short invitation copy. On wider screens, cap the text column at about 34em instead of widening it.
- **Tracking:** 0 for the serif. Pretendard at 0 for body, at most −0.01em for titles.
- **Zoom and text size:** sizes in `rem` in code; layouts must survive 200% text size without clipping the ceremony title or the primary button.

### Pixel font rules (Proposed 2026-12-07)

- **Integer sizes only:** Galmuri11 is drawn on an 11px grid. Render at 22px (2×) or 33px (3×), matching the garden's integer scale, with font smoothing off where the platform allows.
- **Never for content guests type or must read:** Galmuri covers 4,358 Hangul syllables (Adobe-KR-1), not all 11,172, so a nickname or message could fall back mid-word. Nicknames and messages always use Pretendard on an on-garden label.
- **Only short decorative labels:** places, celebratory flourishes. Every pixel label's meaning must also exist in readable text or not matter to the task.

### Loading (Proposed 2026-12-07)

- Load only the weights in the scale: MaruBuri Bold and Regular, Pretendard 400–600, Galmuri11 400.
- Korean font files are large. Use sliced (unicode-range) or dynamic-subset delivery; never ship a full Korean font file to a guest's phone.
- `font-display: swap`. Fallback stack: `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif` for body; `"Noto Serif KR", serif` for the display serif.
- Hosting is not decided (it depends on the deployment decision). The specimen uses public CDNs only for review.

## Layout

- Design mobile-first.
- Use a consistent 4px spacing unit.
- Suggested mobile page gutter: 20px.
- Suggested section spacing: 32px.
- Suggested card padding: 16px.
- Keep primary actions visible and easy to reach.
- Use large, calm editorial spaces for invitation content.
- Use a dedicated game viewport for the garden rather than forcing game controls into ordinary page layouts.
- Keep game HUD elements minimal and separated from the world itself.
- Avoid placing important text over busy illustrations.
- Ensure the garden remains usable on narrow mobile screens and touch input.

**The Clear Path Rule.** A guest should always know where they are, what they can do, and how to return.

## Elevation & Depth

- Editorial surfaces should be mostly flat, with subtle separation between paper, card, and background.
- Use shadows sparingly and only to communicate hierarchy or interactive state.
- The pixel garden should communicate depth through tile placement, object overlap, and controlled layering rather than realistic blur or heavy shadows.
- Avoid glassmorphism and excessive gradients.
- Decorative illustrations may use gentle paper-like texture, but functional UI should remain crisp.

## Shapes

- Editorial cards: gently rounded corners, suggested 16px.
- Buttons: suggested 12px radius.
- Pills and compact status tags: fully rounded.
- Pixel-art assets must preserve hard pixel edges and nearest-neighbor scaling.
- Editorial illustrations may use organic contours and soft, hand-drawn shapes.
- Do not apply rounded corners or smoothing to pixel sprites in a way that blurs their pixels.

## Components

**Buttons**

- Primary action: Forest background with Paper text (5.73:1). Over the garden, use the HUD dock or the floating variant under "Color over the garden".
- Secondary action: Paper or transparent surface with a `border` edge (3:1 or more), never a `line` edge alone.
- Disabled state: `disabled-surface` with `disabled-text`, plus a reason in text when the guest needs one.
- Focus: 2px `focus` ring with a 2px Paper gap, visible on every button.
- Touch targets should be comfortably usable on mobile.

**Status messages** (connection, saving, upload, admin mode)

- Banner or chip on the status `-surface` tint, status-coloured icon, `ink` or status-coloured text.
- Always icon shape plus words; colour is redundant (see "Color is never the only cue").

**Connection states** (Proposed 2026-12-08; review page `docs/design-review/resilience/index.html`, finding F33)

- **Connected:** no chip. After a reconnect, "다시 연결됐어요" shows for 3 s and leaves. "저장됐어요" appears only after the server confirms a save, never optimistically.
- **Reconnecting:** a `warning` chip at the top left ("다시 연결하는 중", circular-arrow icon). The garden stays usable; new flowers are queued on the device with an `info` toast saying so. Other guests freeze at their last position.
- **Offline** (reconnecting for more than 30 s): an `error` chip ("연결 끊김"), the garden desaturated behind a bottom sheet that names the problem, says queued flowers are kept, and offers "지금 다시 연결하기" plus "예식 정보 보기" (a date-and-venue card cached on the device). Automatic retry every 10 s.
- "청첩장 보기" stays at the top right in every state.
- **Entry failure:** keep the arch scene and the typed name; show the reason under the name field and one "다시 시도" button.
- **Server outage:** the garden URL falls back to a static page deployed separately from the garden server: the last saved garden image, the wedding date and venue, "청첩장 보기", and an automatic recheck every minute.
- **Venue screen disconnect:** the venue keeps its last frame and never shows an error. The admin sees an `error` alert with elapsed minutes and numbered steps; after 5 minutes the venue laptop switches to a pre-saved still (one before Festival, one in full bloom).
- Input limits proposed with these states: names 1–10 characters (emoji allowed, rendered in the body sans), flower messages 1–60 characters (three 34px lines on a 720px venue plate), the plant button disabled with "심는 중" until the save returns.

**On-garden label**

- Paper plate, Ink text, 1px `forest-deep` edge. Used for nicknames, message tags and place names over the garden.

**Cards**

- Use Paper backgrounds on Ivory surfaces.
- Keep text hierarchy clear.
- Avoid excessive decorative borders and ornamental frames.

**Garden viewport** (Proposed 2026-12-08; review page `docs/design-review/garden-viewport/index.html`, images from `node scripts/assets/generate-garden-viewport.mjs`)

- **Perspective.** The garden is drawn in 3/4 oblique view, not top-down (F13).
  - Objects face the viewer, and light comes from the top-left.
  - A sprite's bottom tile row is its footprint, and depth is sorted by the footprint's bottom edge.
- **One world, many windows.** The garden is a single 29 x 16-tile landscape world (928 x 512 art px). Each device shows a camera window into it; there is no separate map per device (F11).
- **Scale (F12, F31).**
  - Art pixels map to device pixels at an integer scale, chosen so that a 32px tile renders at 56–72 CSS px: dpr 3 → 6, dpr 2.625 → 5, dpr 2 → 4, dpr 1 / 1.5 → 2 / 3.
  - 1x (32 CSS px tiles) is never used in play. Detail collapses and targets fall below 44px. The only exception is the overview map.
  - Larger system text grows the panels, not the garden.
- **Camera.**
  - Follows my avatar with a dead zone in the middle third.
  - Stops at the world's edges and never shows outside the garden.
  - From the entrance arch, the couple's tree is already in view.
- **Movement.**
  - Tap or click a spot to walk there along a path. A dashed paper ring marks the target.
  - Tap a flower to walk beside it and open its card.
  - Arrow keys move one tile at a time.
  - Guest flowers never block walking.
  - The hit area is the whole tile, whatever the sprite's size.
- **Overview.** "전체 보기" fits the whole world at the largest integer scale. Tapping a place moves the camera there.
- **Venue screen (16:9).**
  - The whole world at the largest integer scale that fits: 2x = 1856 x 1024 inside 1920 x 1080, framed in Ivory.
  - The camera stays fixed. Its overlay panels are specified under "Venue screen panels".
- **Capacity.**
  - 226 guest-flower spots, planned for about 200 guests until the guest count is known.
  - Spots fill from the couple's tree outward.
  - Each flower has a small fixed jitter so the beds do not read as a nursery grid.
- **Shadows (F10).**
  - Ground shadows are a separate mask layer, never pixels inside the sprite.
  - Each mask is baked in the shadow tone of the ground beneath it: grass `#8C9F7E`, path `#D2BF98`.
  - Moving avatars follow the same rule by the tile under their feet.
  - If approved, Batch 02 produces shadow masks as separate sheets.
- **Overlays.**
  - "청첩장 보기" sits at the top right, and the action dock sits at the bottom (bottom-right in landscape).
  - Both stay clear of safe-area insets.
- Decorative objects must not obscure walkable paths or interactive targets.

**Irreversible admin actions** (Proposed 2026-12-08; Festival start and end, review page `docs/design-review/festival/index.html`)

- Before the action, show what changes for whom: a preview of the guest phone and the venue screen, and the live counts it will reach.
- Hold to confirm: the control must be pressed for 2 s, with a fill bar showing progress. A single tap does nothing.
- Release starts a 5 s countdown. During the countdown the largest control on screen is "취소".
- After the action, an undo stays available for 1 minute, labelled with the time left.
- The current mode is always visible as a status chip with icon, words and colour.
- Ending uses the same hold pattern; it is a secondary (Paper, `border` edge) control so it never competes with undo.

**Venue screen panels** (Proposed 2026-12-08)

- Paper plates with a 2px `forest-deep` edge and 24px radius, laid over the fixed whole-garden view.
- Text on the venue screen is 34px or larger at 1920 x 1080 so it reads from several metres away.
- At most four plates: title (date and venue), one guest message at a time (rotating every 8 s, hideable by the admin), flower and guest counts, and the entry QR.
- Before Festival: "곧 두 사람의 매화가 핍니다". After it ends: a still "와 주셔서 고맙습니다".
- No sound by default.

**Avatars**

- Use a hybrid customization model: choose a base character and customize a limited set of appearance elements.
- Preserve consistent proportions, outlines, lighting, and pixel density across all avatar layers.
- Provide clear idle and walking states.
- Avatar palette approved 2026-12-11 (Batch 02): four skin-tone ramps, four hair-colour ramps and the outfit colours forest, rose, butter and the new charcoal. The full ramps live in docs/asset-review/batch-02/README.md (아바타 팔레트); new avatar assets use those values.
- The bride and groom may have special visual details, but must belong to the same character world.

**Illustrations**

- Use editorial botanical illustrations for the arch welcome panel, the wedding information card, floral accents, festival framing and memory cards.
- Keep them separate from the pixel-game asset pipeline.
- Use transparent backgrounds where the illustration is intended to overlay a surface.

**Feedback**

- Use small, readable feedback for flowers, messages, and participation actions.
- Motion should be brief and purposeful.
- Respect reduced-motion preferences.

## Garden Wedding Identity (Proposed 2026-12-08)

Review page: `docs/design-review/garden-identity/index.html`. Images come from `node scripts/assets/generate-garden-seasons.mjs`. Its concept sprites are review material only and are not in the asset catalog.

**The Guests Bring the Spring Rule.** The garden opens at the end of winter. Each guest's flower is the first colour in a frosted garden, and the garden thaws toward the wedding. On the wedding day the couple's tree reaches full bloom. Every seasonal change has to come from a real date or a real guest action, never from staging.

**Superseded 2026-12-11.** The refined mockups dropped date-driven seasons (Q3), and the Batch 03 review followed them. The garden stays in its everyday state (sage ground, the couple's tree in bud) until Festival, when the tree reaches full bloom and petals fall on the paths. The stage table and winter ground below are kept as the rejected proposal.

**Stages** (date floor or guest-flower share, whichever comes first; stages never go back):

| Stage | Reached at | Garden |
|---|---|---|
| 1. Winter | garden opens | desaturated sage ground with snow patches; bare trees; no decorative flowers; a melt ring of spring grass around every guest flower |
| 2. Thaw | D-42, or guest flowers ≥ 20% of expected guests | snow only at the edges; buds on trees; couple's tree in bud |
| 3. Spring | D-14, or ≥ 50% | full sage ground, leafy trees, first decorative flowers; couple's tree half open |
| 4. Bloom | only when the administrator starts Festival on 2027-02-27 | couple's tree in full bloom, petals on the paths |

The dates and shares are placeholders until the garden's opening date and the expected guest count are decided.

**Winter ground.** Winter recolours only the grass ramp, keeping the hue and lowering saturation (`#A8B99A → #C3C7BA`, with the same shift applied to every grass colour). Snow is `#FFFCF6` with a cool `#D9DBD2` lower edge. Paths, wood, paint and the wedding arch keep their colours. The arch stays dressed in every season, as the door the couple decorated.

**The couple's tree.** It stands at the heart of the garden on a grass island ringed by path, opposite the entrance arch. Proposed species: plum blossom (매화), which flowers on bare dark branches at the end of winter. It is the only tree with this silhouette. It has two sprite states: bud for every day (GAR-008, approved 2026-12-11) and full bloom for Festival (Batch 04).

**Guest flowers and my flower (F16).**
- A guest flower is a single stem beside a small stake tied with a ribbon. The stake separates it from decorative GAR-003 clumps by shape, not colour.
- Three kinds (tulip, daisy, freesia) differ by silhouette. The planting spot picks the kind; guests do not choose (decided 2026-12-11, INT-001).
- My flower adds a dashed paper ring on the ground and a permanent "내 꽃" on-garden label.
- On a return visit the camera goes to my flower after the arch.
- Tapping any guest flower opens a paper card with the name, the message and the planting day (D-n).
- A list of planted flowers outside the canvas carries the same content for screen readers.

**Delight moments.**
- Planting melts a ring of snow around the new flower in about 0.6 s (instant under reduced motion), with "○○님 꽃 둘레에 봄이 왔어요."
- A return visit reports real change: "다시 오셨네요. 그새 꽃이 12송이 늘었어요."
- A stage change is announced once per guest.
- Never: confetti, sound without consent, unskippable sequences, inflated counts.

## Do's and Don'ts

### Do

- Keep the pixel garden visually consistent.
- Use editorial illustration to create a refined wedding identity.
- Reuse the same botanical palette across both visual worlds.
- Design for mobile readability and touch.
- Keep decorative elements secondary to guest actions.
- Register every production asset in `assets/asset-catalog.json`.
- Use only assets whose catalog status is `approved`.
- Verify asset provenance and licensing before approval.

### Don't

- Don't mix pixel sprites and painterly illustrations inside the same game tileset.
- Don't use realistic 3D assets in the pixel garden.
- Don't use pixel typography for essential guest instructions.
- Don't overload the garden with decorations that obstruct movement.
- Don't use unregistered or unapproved assets.
- Don't treat proposed colors, dimensions, or fonts as final until reviewed.
- Don't invent a full design system from a seed document. Update it after the first real implementation and visual review.

---

**Document status:** Seed / Proposed

**Confirmed direction:** Pixel Garden + Editorial Illustration, Hybrid Avatar, MVP scope.

**Still unresolved:** Final fonts, colour tokens and garden scale (all proposed, none approved); the WCAG level to adopt (F30); the editorial illustration style for OUR DAY's own editorial surfaces (F1 itself, the invitation's assets, left scope with D-014); avatar compositing (O-4); the expected guest count and venue screen resolution; and component specifications beyond the review pages. The former mirror under docs/ was removed on 2026-12-08 (F20); this root file is the only copy.

**Proposed 2026-12-07 (awaiting Product Owner and Technical Lead approval):** Muted darkened to `#6E6A62`; colour roles, status and focus tokens, garden-overlay rules and the non-colour-cue rule added after the first design critique (`.impeccable/critique/2026-12-07T08-57-19Z__design-md.md`, findings F5–F9). The brand palette values are unchanged. Typography candidates (A: Gowun Batang, B: MaruBuri, both with Pretendard and Galmuri11), a seven-role type scale, Korean line-breaking, pixel-font and loading rules added (finding F4); MaruBuri selected as the display serif on 2026-12-07, awaiting joint approval.

**Proposed 2026-12-08 (awaiting joint approval):** Garden Wedding Identity added: winter-to-spring stages driven by date and guest flowers, the couple's plum tree, the guest-flower stake and my-flower marker (findings F3, F16, F18, F26, F27). The garden entry brief (`.impeccable/surfaces/garden-entry.md`) proposes that OUR DAY start at the garden link, with the mobile invitation served elsewhere. Both approved that scope change on 2026-12-08 (D-014), and Overview now describes it. Garden viewport rules added: 3/4 oblique perspective, a 29 x 16-tile world shared by every device and the 16:9 venue screen, integer device-pixel scale with 56–72 CSS px tiles, tap-to-walk, and ground shadows as a separate layer baked by ground type (findings F10–F13, F31). Festival brief (`.impeccable/surfaces/festival.md`) and two components added: irreversible admin actions (hold 2 s, 5 s countdown with cancel, 1-minute undo) and venue screen panels (findings F24, F32). Connection states, entry failure, the static outage page, the venue-screen fallback and input limits added (finding F33); the day-of fallback operation plan is on the resilience review page.


## Preview refinement — wedding garden and memory walk

- Photos are added only inside the memory walk's guest memory album, through its visible add-photo action; the wedding garden has no duplicate upload button. Read-only memory mode remains read-only.
- The minimap offers destination shortcuts and journey cancellation. Free walking remains available by tapping the scene or using keyboard arrows; a separate manual-direction panel is unnecessary.
- GAR-015–018 add planters, lanterns, a floral photo backdrop, and a keepsake table. They reuse existing blocked footprints or the fence; no changes to persisted flower coordinates or the collision map. The wedding plum tree stays unchanged.
- A restrained local-time lighting wash affects only the normal guest scene (17:00–19:00 KST golden hour, 19:00–06:00 evening); ceremony and venue treatments remain unchanged.
- Real guest flower counts add up to 16 small path-petal patches only in the normal wedding garden, without modifying flower plots or the festival bloom sequence.

### Landscape and keepsake refinement

- Garden controls adapt to short landscape viewports: the map remains visible, destination shortcuts form two columns, sheets fit in the safe-area viewport, and a 1x pixel-art camera follows the same avatar without reconnecting or remounting. Portrait and venue camera behavior remain unchanged.
- The memory walk backdrop is a dedicated posed-couple photo zone. Tapping it or choosing its named destination opens a private PNG keepsake composed from approved artwork and the guest's own avatar only; the guest may save/share it explicitly. It never uploads to the guest album or captures other guests.
- Bounded daylight butterflies, drifting petals and fountain ripples create gentle world-space motion; lanterns glow in Korean evening time. Decorative motion respects reduced motion and pauses when hidden; static scenery remains. Map landmarks reuse approved pixel props instead of anonymous colored dots.

### Mobile landscape asset refinement (2026-12-28)

- Keep play at 2 CSS px per art pixel in portrait **and** landscape. Rotation reveals a wider window, not smaller guests or text. Use a bounded native-density backing canvas and synchronize parent-size changes; preserve world position and pointer mapping. The optional whole-garden overview and venue camera remain unchanged.
- The five map symbols use `UI-005` transparent 16×16 native miniatures (gate, album, mailbox, fountain, camera); never downsample a complex scene prop for map navigation. Use Korean labels and 44px controls. On short landscape viewports the minimap starts in a compact map-only state; its location marker and return/portal action stay visible, while destination details expand on demand.
- Keep the four approved ornament silhouettes, footprint and color character, but use hard transparency edges and a small non-dithered export palette. Memory-walk props share warm wood/gold, stone/ivory and sage/rose details without replacing map geometry.

### 2026-12-29 — 포토존과 추억 앨범 세부 개선

- 포토존 이동 완료는 자동 팝업을 열지 않는다. 신랑·신부의 인사 모션을 정원 안에서 보고, 근처에 있을 때만 카메라 아이콘과 함께 표시되는 **기념사진 찍기** 버튼으로 촬영한다.
- 미니맵의 작은 지도용 아이콘과 행동용 픽셀 아이콘은 크기·역할을 구분한다. 꽃 구경과 앨범·사진 행동에는 UI-003의 원본을 사용한다.
- INT-005의 프레임·꼬리를 내 이름표 말풍선 버튼에 사용한다. 말풍선의 터치 영역은 44px 이상을 유지한다.
- 추억 앨범 표지(MEM-003)는 실제 하객 사진과 분리된 작은 일러스트로 표시한다. 모바일에서도 사진 추가와 하객 사진 수가 먼저 읽히며, 가로 저높이 화면에서는 표지 크기를 줄인다.

- 포토존에서는 신랑·신부가 서로 손을 잡고 좌우 스텝과 작은 턴을 반복하는 웨딩 댄스(CHR-011)를 추고, 하객이 멀어지면 기존 정면 자세로 돌아간다. 동작 줄이기에서는 손을 잡고 있는 정지 자세를 사용한다. 촬영 화면은 전용 하트·브이 포즈(CHR-012)를 선택해 PNG로 저장한다. 축제와 결혼 후 정원에 사용한 원래 신랑신부 에셋은 변경하지 않는다.
- 소원 분수는 웨딩정원의 왼쪽 기존 길 위에 위치한다. 미니맵 아이콘 및 분수 터치로 가까이 이동해 기존 하트와 물결 효과를 볼 수 있다. 별도 행동 버튼, 꽃 자리 변경, 분수 기록 저장은 없다.
