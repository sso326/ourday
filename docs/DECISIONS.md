# Decision log

| ID | Topic | Current position | Status |
|---|---|---|---|
| D-001 | Product name | OUR DAY — A Wedding Journey | Decided |
| D-002 | First use case | Own wedding, 2027-02-27 | Decided |
| D-003 | Development model | Solo project with AI assistance | Decided |
| D-004 | Guest onboarding | Shared link; no mandatory guest signup | Direction |
| D-005 | Realtime chat | Excluded from first MVP | Decided |
| D-006 | Garden theme | Botanical Garden initial candidate | Proposed |
| D-007 | Game implementation | Phaser candidate; compare platform option | Open |
| D-008 | Backend | Supabase candidate | Open |
| D-009 | Hosting | Vercel candidate | Open |
| D-010 | Wedding-day mode | Admin-started OUR DAY Festival | Direction |
| D-011 | Development environment | Web | Decided |
| D-012 | Repository visibility | Public | Decided |
| D-013 | Source material | No separate planning PDF or full PRD v1.1; repository docs are the baseline (2026-12-08) | Decided |
| D-014 | Mobile invitation | Served by a separate invitation service; OUR DAY starts at the garden link inside it (2026-12-08) | Decided |

## Decision records

### D-014 — Mobile invitation is a separate service
- Date: 2026-12-08
- Status: Accepted (Product Owner and Technical Lead, jointly)
- Context: The PRD listed a responsive mobile invitation as an MVP candidate. The garden entry brief (`.impeccable/surfaces/garden-entry.md`) proposed that guests arrive from a garden link in the couple's invitation and enter in front of the wedding arch, with no separate entry screen.
- Options: build the invitation inside OUR DAY; use a separate invitation service and start OUR DAY at its garden link.
- Decision: the invitation, its wedding information and its editing live in a separate invitation service. OUR DAY starts at the garden link and keeps the wedding date, venue and a link back to the invitation reachable outside the game canvas.
- Consequences: the invitation landing, wedding information and garden introduction steps leave OUR DAY's screen flow; invitation content management leaves the admin journey; editorial invitation assets leave the asset plan; critique finding F1 is out of scope and F2 narrows to the moment the invitation link opens the garden.
- Validation required: which invitation service, and whether its button text and share preview (for example the KakaoTalk thumbnail) can be customised.

## Decision record template
### D-XXX — Title
- Date:
- Status: Proposed / Accepted / Rejected / Superseded
- Context:
- Options:
- Decision:
- Consequences:
- Validation required:
