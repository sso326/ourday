# Garden game design

## Concept
A shared 2D garden where wedding guests appear as lightweight avatars and make small persistent contributions to a garden that grows over time.

## Art direction
- Initial theme candidate: Botanical Garden.
- Luxury wedding editorial + cute, friendly garden game.
- Mobile-first controls and readable UI.
- Interactions should be discoverable without a long tutorial.

## Core loop
1. Enter through the wedding link.
2. Choose a nickname and avatar.
3. Explore the shared garden and encounter other guests.
4. Plant a flower and optionally attach a message.
5. Complete optional missions and earn badges.
6. Return later to see the garden evolve.

## Candidate interactions
- Avatar movement and presence.
- Flower planting at permitted locations.
- Short guest messages.
- Photo sharing, subject to consent and moderation.
- Lightweight missions and badges.
- Garden state changes as guest contributions accumulate.

## Multiplayer requirements
- Multiple guests share one wedding garden.
- Presence and movement update in near real time.
- Reconnect restores a valid guest session.
- Persistent actions are validated by trusted server-side logic.
- Movement events are rate-limited and validated.

## Explicit exclusion
No real-time chat.

## Open design questions
Map size, camera, collision, spawn points, expected avatar count, interpolation, network update rate, flower placement rules, photo presentation, moderation, accessibility and reduced-motion support.
