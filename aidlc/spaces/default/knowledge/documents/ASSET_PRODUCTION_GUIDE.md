# OUR DAY — Asset Production Guide

**Version:** 1.0  
**Status:** Initial production specification  
**Scope:** Wedding MVP  
**Visual Direction:** Pixel Garden + Editorial Illustration  
**Avatar Direction:** Hybrid customization

## 1. Purpose

This document defines how OUR DAY visual assets are specified, produced, reviewed, registered, and used.

The asset catalog is the source of truth for production asset usage.

No asset may be used in application code or rendered UI unless:

1. It has a unique catalog ID.
2. Its file exists at the registered path.
3. Its source and license are recorded.
4. Its catalog status is `approved`.

AI-generated assets are not automatically approved.

## 2. Visual Asset Families

OUR DAY has two distinct visual asset families.

### 2.1 Pixel Garden

Used for:

- Garden map and environment
- Avatar characters
- Collectible flowers
- Interactive objects
- Game feedback and effects

Style requirements:

- Consistent top-down 2D perspective.
- Hard pixel edges.
- Consistent pixel density.
- No unintended anti-aliasing.
- Cohesive outline and shading treatment.
- Palette aligned with the OUR DAY botanical colors.
- Transparent PNG for independent objects.

### 2.2 Editorial Illustration

Used for:

- Floral section illustrations
- Wedding information dividers
- Festival presentation backgrounds
- Photo frames and decorative compositions

Style requirements:

- Soft botanical shapes.
- Warm ivory, sage, rose, and butter palette.
- Refined, gentle, romantic mood.
- Controlled texture and detail.
- Clear separation between decorative art and readable text.
- SVG or PNG depending on the asset and implementation.

Do not use editorial illustrations as pixel-game sprites or tiles.

## 3. Directory Structure

```text
assets/
├── asset-catalog.json
├── pixel/
│   ├── garden/
│   │   ├── tiles/
│   │   ├── nature/
│   │   ├── decorations/
│   │   └── landmarks/
│   ├── characters/
│   │   ├── base/
│   │   ├── hair/
│   │   ├── faces/
│   │   ├── outfits/
│   │   └── animations/
│   └── interactions/
│       ├── flowers/
│       ├── effects/
│       └── badges/
├── editorial/
│   ├── botanical/
│   └── festival/
├── ui/
│   ├── icons/
│   └── illustrations/
└── audio/
    ├── bgm/
    └── sfx/
```

## 4. MVP Asset Inventory

All quantities and dimensions below are initial production proposals, not completed assets.

### P0 — Required for the core garden experience

| ID | Asset | Proposed quantity | Initial specification |
| --- | --- | ---: | --- |
| GAR-001 | Grass tiles | 4 variants | 32×32px per tile |
| GAR-002 | Path tiles | 8 variants | 32×32px per tile |
| GAR-003 | Flower tiles | 6 variants | 32×32px per tile |
| GAR-004 | Trees and bushes | 6 variants | Around 64×64px |
| GAR-005 | Garden fences and flower beds | 6 variants | 32px grid |
| GAR-006 | Bench and small decorations | 4 variants | Grid-aligned |
| GAR-007 | Wedding arch | 1 | Around 96×96px |
| CHR-001 | Base avatar bodies | 4 variants | Initial 32×48px target |
| CHR-002 | Hair variations | 4 variants | Layer-aligned |
| CHR-003 | Face expressions | 3 variants | Layer-aligned |
| CHR-004 | Outfit variations | 4 variants | Layer-aligned |
| CHR-005 | Avatar idle and walk animations | 1 set | 4 directions |
| INT-001 | Flower collectible items | 3 variants | 32×32px |
| INT-002 | Speech bubbles | 3 variants | Variable |
| INT-003 | Heart and sparkle effects | 4 variants | Variable |
| UI-001 | Core UI icon set | 8 icons | 24×24px or vector equivalent |

### P1 — Wedding-day and presentation assets

| ID | Asset | Proposed quantity | Initial specification |
| --- | --- | ---: | --- |
| INT-004 | Participation badges | 3 | 32×32px |
| UI-002 | Empty-state illustrations | 2 | Responsive |
| FES-001 | Festival welcome background | 1 | Responsive |
| FES-002 | Celebration message background | 1 | Landscape and mobile variants if needed |
| FES-003 | Photo frames | 2 | Variable |

P1 assets must not block the first playable garden prototype unless required by an approved user story.

## 5. Avatar Production Specification

### 5.1 Hybrid model

Guests select a base character and customize a limited number of appearance options.

Initial proposed layers:

1. Base body
2. Outfit
3. Hair
4. Face and expression
5. Optional accessory

### 5.2 Consistency rules

- All layers must share the same canvas dimensions and alignment anchor.
- Character proportions must remain consistent across all base types.
- Hair and outfit layers must not leave gaps when composited.
- Directional sprites must use consistent pivots and foot positions.
- Idle and walking animations must not cause unintended character jitter.
- Bride and groom characters must use the same underlying visual language.

### 5.3 Animation proposal

Initial movement states:

- Idle
- Walk

Initial directions:

- Up
- Down
- Left
- Right

Frame counts and frame timing must be tested in the selected game renderer before final approval.

### 5.4 Implementation decision

Runtime layer compositing versus pre-composed spritesheets remains unresolved.

Decide after the game rendering approach and avatar customization implementation are evaluated.

## 6. Technical Asset Specifications

### Pixel assets

- Initial tile target: 32×32px.
- Initial avatar target: 32×48px.
- PNG with transparency for independent sprites.
- Preserve hard pixel edges.
- Use nearest-neighbor scaling where sprites are enlarged.
- Do not resize sprites with smoothing interpolation.
- Keep tile boundaries seamless.
- Use a consistent grid and origin convention.

### Editorial illustrations

- Use SVG for simple vector artwork where practical.
- Use PNG for textured or raster illustrations.
- Use transparent backgrounds for overlays.
- Provide responsive variants only when a single source cannot scale appropriately.
- Avoid baking essential text into decorative image files.

### Performance

- Keep individual assets appropriately sized for mobile delivery.
- Combine sprites where useful, but preserve logical catalog identity.
- Avoid unnecessarily large transparent canvases.
- Evaluate loading and rendering performance on mobile browsers.
- Use lazy loading for non-critical editorial images where appropriate.

## 7. Catalog Schema

The catalog file is:

`assets/asset-catalog.json`

Each asset entry must contain:

- `id`: unique stable identifier
- `name`: human-readable name
- `category`: asset family and subcategory
- `path`: repository-relative path
- `status`: planned, draft, approved, or deprecated
- `format`: file format
- `dimensions`: dimensions or grid specification
- `source`: original, AI-generated, purchased, or external
- `creator`: creator or provider
- `license`: license name or usage permission reference
- `usage`: approved product usage contexts
- `notes`: important implementation details

Example:

```json
{
  "id": "GAR-001",
  "name": "Grass Tileset",
  "category": "pixel.garden.tiles",
  "path": "assets/pixel/garden/tiles/grass.png",
  "status": "planned",
  "format": "png",
  "dimensions": {
    "tile_width": 32,
    "tile_height": 32
  },
  "source": "pending",
  "creator": "pending",
  "license": "pending",
  "usage": ["garden"],
  "notes": "Initial seamless grass tileset"
}
```

The example is a catalog specification, not evidence that the image file exists.

## 8. Asset Lifecycle

### Planned

- Requirement and specification recorded.
- No production file is expected yet.
- Must not be used in application code.

### Draft

- File has been created.
- Visual, technical, source, and license review is incomplete.
- Must not be used in production UI.

### Approved

- File exists at the catalog path.
- Visual consistency has been reviewed.
- Dimensions and technical constraints have been verified.
- Source and license are recorded.
- Product usage has been approved.

### Deprecated

- Asset is no longer approved for new use.
- Existing references must be reviewed and migrated or removed.

## 9. Review Checklist

### Visual review

- [ ] Correct visual family: pixel or editorial.
- [ ] Consistent palette and visual identity.
- [ ] Appropriate proportions and perspective.
- [ ] No unwanted artifacts or inconsistent outlines.
- [ ] Legible at actual mobile display size.

### Technical review

- [ ] Correct format and dimensions.
- [ ] Correct transparency and canvas bounds.
- [ ] Correct sprite alignment and animation frame order.
- [ ] Correct file path.
- [ ] Reasonable file size.

### Provenance review

- [ ] Source recorded.
- [ ] Creator or provider recorded.
- [ ] License and usage permission verified.
- [ ] No unapproved third-party brand assets or copyrighted characters.

### Catalog review

- [ ] Unique ID.
- [ ] Catalog entry matches actual file.
- [ ] Status correctly set.
- [ ] Usage context recorded.
- [ ] No application references to non-approved assets.

## 10. First Production Batch

### Batch 01 — Garden Starter Kit

Goal: create one small, playable garden map using a cohesive pixel-art set.

Deliverables:

- Grass tiles
- Path tiles
- Three flower variants
- Two tree variants
- Bushes and fence pieces
- Bench
- Wedding arch

Acceptance criteria:

1. Tiles connect without visible seams.
2. Objects align to the same grid.
3. The garden reads clearly at mobile scale.
4. Walkable paths remain visually distinguishable.
5. The map can be assembled without unregistered assets.
6. Every approved file has a catalog entry.

### Batch 02 — Hybrid Avatar Starter Kit

Goal: establish the reusable guest character system.

Deliverables:

- Base avatar prototypes
- Hair and face layers
- Outfit variations
- Idle and walking animations
- Four-direction movement test

Acceptance criteria:

1. Layers align without gaps.
2. Character proportions remain consistent.
3. Movement is visually stable.
4. Customization combinations render correctly.
5. Sprite dimensions and frame metadata are documented.

### Batch 03 — Interaction and UI

Goal: support the core guest participation loop.

Deliverables:

- Flower items
- Speech bubbles
- Heart and sparkle feedback
- Core UI icons
- Participation badges

Acceptance criteria:

1. Feedback is visible but not distracting.
2. UI icons are distinguishable on mobile.
3. Interactive states are consistent.
4. All production assets are approved in the catalog.

### Batch 04 — Festival Presentation

Goal: support the wedding-day Festival experience.

Deliverables:

- Welcome background
- Celebration message background
- Photo frames

Acceptance criteria:

1. Text remains readable.
2. Both mobile and display layouts are considered.
3. Backgrounds do not compete with guest photos or messages.
4. Assets are approved and registered.

## 11. Governance

- The asset catalog is the source of truth.
- No unregistered asset may be used.
- No planned or draft asset may be used in production.
- AI-generated output must be reviewed before approval.
- Any asset replacement must update its catalog entry.
- Product Owner and Technical Lead review major visual-system changes together.
- The first production batch must be reviewed before expanding the asset inventory.

## 12. Open Decisions

The following remain unresolved until reviewed:

- Final font families and font licenses.
- Final pixel palette and color values.
- Final tile and avatar dimensions.
- Sprite animation frame counts and timing.
- Runtime avatar layer compositing versus pre-composed sprites.
- Exact garden map size and camera behavior.
- Festival display aspect ratios.
- Final asset creation toolchain and source workflow.

Do not silently turn proposed values into approved standards.
