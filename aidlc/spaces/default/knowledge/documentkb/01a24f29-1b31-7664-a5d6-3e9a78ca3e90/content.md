# Initial data model

**Status:** Conceptual draft; validate before migrations.

| Entity | Purpose |
|---|---|
| users | Authenticated administrator identities |
| weddings | Wedding configuration and tenant boundary |
| wedding_members | Admin/member relationship |
| wedding_profiles | Couple and display profile |
| wedding_info | Date, venue and the external invitation link shown in OUR DAY (the invitation itself is a separate service, D-014) |
| themes | Garden theme definitions |
| guests | Guest identity and activity profile |
| guest_access_tokens | Guest link/session access |
| guestbook_messages | Guest-submitted messages |
| photos | Media metadata and storage references |
| garden_states | Persistent garden state |
| garden_actions | Guest action history |
| missions | Mission definitions |
| guest_missions | Guest mission progress |
| badges | Badge definitions |
| guest_badges | Earned badges |
| memory_cards | Post-wedding memory cards |
| event_logs | Administrative and important system events |

## Data principles
- Use wedding_id as the scope boundary for wedding-owned records.
- Define explicit ownership and access rules for every table.
- Enable row-level security where supported.
- Keep media in private buckets and use signed URLs for controlled delivery.
- Avoid unnecessary personal data.
- Define expiry and revocation behavior for guest access tokens.

## Before implementation
Add columns, types, relationships, indexes, constraints, retention, deletion behavior and RLS policies. The entity list is an initial draft, not a finalized schema.
