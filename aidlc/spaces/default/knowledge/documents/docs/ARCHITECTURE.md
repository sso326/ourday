# Architecture

**Status:** Candidate architecture, not yet approved.

## Constraints
Solo-maintainable web app, mobile-first guest experience, link-based guest access, shared realtime garden, private guest media and an initial single-wedding deployment.

## Candidate stack
- Web: Next.js + TypeScript
- Styling: Tailwind CSS
- 2D game: Phaser
- Backend / database: Supabase (Postgres, Auth where needed, Realtime, Storage)
- Hosting: Vercel
- Source control: GitHub

## Alternatives to validate
- Custom Phaser garden versus an embedded/off-the-shelf platform such as ZEP.
- Supabase Realtime suitability for avatar movement and expected concurrency.
- Whether a dedicated realtime server such as Socket.IO is justified.
- Hosting and operations complexity for a solo maintainer.

## Logical components
1. Public guest web experience, entered from the separate invitation's garden link (D-014).
2. Garden renderer and input layer.
3. Realtime presence and movement channel.
4. Persistent application API and database.
5. Media upload and private delivery.
6. Admin tools and event-mode controls.

## Security principles
- Never expose service-role keys or server secrets in browser code.
- Treat nicknames, messages and media as untrusted input.
- Validate and rate-limit persistent actions server-side.
- Scope wedding-owned records by wedding identifier.
- Apply row-level authorization policies.
- Store private media in non-public storage and use signed access where appropriate.

## Decisions required
Game platform, realtime transport and authority model, guest session/token design, admin authentication, media retention, monitoring, backup and recovery.
