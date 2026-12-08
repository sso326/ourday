# Product Requirements Document — OUR DAY

- Status: Draft baseline
- Product: OUR DAY — A Wedding Journey
- Wedding date: 2027-02-27
- Venue: 마리아쥬스퀘어
- Product owner: Solo builder

## 1. Overview
OUR DAY extends a traditional mobile wedding invitation into a connected journey: interactive garden, wedding-day event, and post-wedding memory archive. The invitation itself is a separate service; guests reach OUR DAY from the garden link inside it (D-014).

## 2. Vision
하객이 단순히 초대장을 확인하는 데서 끝나지 않고, 함께 정원을 가꾸며 결혼식의 이야기를 만들어가는 경험을 제공합니다.

## 3. Users
- Couple / administrators: configure wedding information, garden experience and event mode; manage guest contributions.
- Guests: enter using a shared link without mandatory account creation.
- Future customers: other couples, if the product later expands into a SaaS. Commercial SaaS operations are not the first delivery target.

## 4. Lifecycle
1. Before wedding — the mobile invitation and essential event information, served by a separate invitation service (D-014). Its garden link is the way into OUR DAY.
2. Before wedding — shared 2D garden with nickname/avatar, realtime presence and movement, flowers, messages, photos and lightweight missions.
3. Wedding day — administrator-started OUR DAY Festival special mode.
4. After wedding — Memory Garden archive and personal guest memory cards.

## 5. MVP capability candidates
- Wedding date, venue and a link back to the invitation, reachable outside the game canvas (D-014).
- Guest entry without required signup.
- Nickname and avatar selection.
- Realtime avatar presence and movement.
- Shared garden scene.
- Flower planting and visible garden growth.
- Guest messages and photo contributions.
- Lightweight missions and badges, subject to schedule.
- Admin controls for event mode and content moderation.
- Post-event archive and memory cards, prioritized after wedding-day reliability.

## 6. Non-goals
- Real-time chat.
- Full commercial multi-tenant SaaS operations.
- Complex economy, inventory or advanced game progression.
- Native mobile applications.

## 7. Experience direction
Luxury wedding editorial combined with a cute, welcoming garden game. Botanical Garden is the initial theme candidate. The experience should be mobile-first, polished and understandable without lengthy onboarding.

## 8. Constraints
- Wedding date is 2027-02-27.
- One-person development with AI assistance.
- Must work reliably on varied mobile devices and network conditions.
- Guest data and uploaded media require access control, moderation and retention decisions.
- Guests should not be forced to create accounts.

## 9. Success criteria to define
- Guests can tap the garden link in the invitation and reach the garden with minimal friction.
- Multiple guests can be present and see one another move with acceptable responsiveness.
- Persistent guest actions appear consistently.
- Admin can activate wedding-day mode safely.
- Core experience remains usable on common mobile browsers.

Numeric targets, guest volume, concurrency, supported browsers, performance budgets, photo limits and retention periods remain open.

## 10. Open decisions
- Final MVP cut and must-have garden interactions.
- Build-versus-platform decision for the 2D garden, including evaluation of ZEP versus a custom embedded game.
- Guest identity, access-token and duplicate-entry behavior.
- Moderation, photo consent and reporting.
- Memory archive availability and deletion policy.
- Which invitation service to use, and whether its button text and share preview can be customised (D-014).

## 11. Baseline note
This initial draft captures currently available project context. There is no separate planning PDF or full PRD v1.1 text to import, so this draft is the requirements baseline; Inception fills its gaps and the couple approves it before implementation commitments.
