# OUR DAY — AI-DLC Inception Kickoff

- Status: Proposed kickoff brief; not an approved requirements baseline
- Product: OUR DAY — A Wedding Journey
- Wedding date: 2027-02-27
- Venue: 마리아쥬스퀘어
- Product goal: deliver a reliable wedding MVP first, then evolve toward a reusable SaaS
- Team: two-person couple team
- Product Owner: Bride
- Technical Lead: Groom
- AI development environment: Claude Code with the AWS AI-DLC workflow
- Repository: https://github.com/sso326/ourday

## 1. Source-of-truth hierarchy

1. Approved AI-DLC Inception artifacts — approved requirements, scope, acceptance criteria, architecture and plan
2. Repository planning documents — `README.md`, `docs/*.md`, `PRODUCT.md`, `DESIGN.md` and `docs/ASSET_PRODUCTION_GUIDE.md`; working baseline drafts to reconcile and approve during Inception
3. New AI recommendations — proposals only until accepted by the couple

There is no separate wedding-planning source PDF and no full PRD v1.1 text (decided 2026-12-08). The repository planning documents are the only source material. Do not wait for or request a source PDF, and do not fabricate content beyond these documents; record gaps as Unresolved questions for the couple.

`docs/PRD.md` is a draft baseline derived from available context, not an approved requirements baseline. `PRODUCT.md` and `DESIGN.md` were drafted before Inception and remain Proposed until the couple approves them.

Preserve source wording and intent. Separate source-supported facts, inference, recommendations and unresolved questions.

## 2. Product outcome

Build a mobile-first wedding journey platform that guests can use from a shared link without installing an app or being forced to create an account.

The product journey currently described in repository context:
- Entry from the separate invitation's garden link (D-014), with essential wedding information kept reachable
- Shared garden experience with nicknames, avatars, realtime presence and movement
- Guest contributions such as flowers, messages and photos
- Admin-started OUR DAY Festival wedding-day mode
- Post-wedding Memory Garden and personal memory cards

Treat detailed capability scope and sequencing as items to validate with the couple during Inception.

## 3. Delivery strategy

Use a wedding-first MVP with a SaaS-compatible foundation:
- First prove the real wedding experience is reliable by 2027-02-27.
- Avoid implementing full commercial SaaS operations before the wedding.
- Avoid architecture decisions that unnecessarily block future multi-wedding support.
- Evaluate whether the 2D garden should be custom-built or use a platform option (existing repository notes mention ZEP vs custom); do not assume Phaser or any backend/hosting candidate is approved.
- Keep realtime chat outside the initial MVP unless the couple explicitly changes that decision.

## 4. Inception objectives

Complete AI-DLC Inception before application implementation:
1. Initialization and repository/environment health check
2. Knowledge onboarding of the repository planning documents
3. Ideation and product intent/scope confirmation
4. Requirements analysis (functional and non-functional)
5. User journeys, user stories and acceptance criteria
6. Domain, data, security and architecture design
7. Build-versus-platform and technology evaluations
8. Unit of Work decomposition and dependency mapping
9. Delivery plan, validation strategy and operational readiness
10. Human approval gate by both Product Owner and Technical Lead

Do not start Construction or generate production application code until the couple approves the Inception outputs.

## 5. Personas and decision rights

- Guests: frictionless entry from the invitation and participation
- Couple / administrators: configure wedding experience and moderate contributions
- Wedding operators: operate wedding-day display and event mode

Product Owner (Bride):
- guest experience, wedding journey, priority and scope acceptance

Technical Lead (Groom):
- architecture, data, security, implementation feasibility and technical validation

Joint approval required for:
- MVP boundary and material scope changes
- guest identity and privacy model
- media consent/moderation/retention policy
- garden build-vs-platform decision
- architecture baseline and Construction entry

Claude may analyze, draft, challenge assumptions and propose options. Claude must not mark a proposal as an accepted decision without human approval.

## 6. Inception questions to resolve

- Which ideas in the repository planning documents are essential on the wedding day
- Guest access, identity, duplicate sessions and abuse prevention
- Guestbook/photo consent, moderation, reporting and deletion
- Media size/type limits, storage, retention and backup
- Expected guest count and peak concurrent users
- Supported mobile browsers and minimum device/network assumptions
- Live display count, content and fallback mode
- Admin authentication and permissions
- Garden build-vs-platform choice and realtime architecture
- Event start/stop and post-wedding archive transition
- SaaS-ready tenancy boundary, without building commercial billing/operations now
- Hosting, budget, monitoring, recovery and ownership of accounts

Numeric targets must be agreed by the couple, not invented by the AI.

## 7. Inception exit criteria

Construction may begin only when:
- Repository planning documents have been onboarded and key requirements traced to them.
- Every requirement is labeled source-derived, inferred, proposed or unresolved.
- MVP and non-goals are approved.
- User stories have testable acceptance criteria.
- Security/privacy and operational requirements are documented.
- Architecture and build-vs-platform decisions are recorded with rationale.
- Units of Work have dependencies, owners and validation plans.
- Delivery plan fits the wedding date with explicit buffer and feature cut-lines.
- Both Product Owner and Technical Lead approve the Inception baseline.

## 8. Initial instruction for Claude Code

Start by inspecting the current repository and checking the installed AI-DLC commands/version and Claude harness configuration. Do not modify or replace existing product documents during the initial inspection.

Then make sure the repository planning documents are onboarded through the documented AI-DLC Knowledge workflow. No source PDF exists, so do not stop to request one; where the documents are silent, raise Unresolved questions instead of filling the gap.

Use the supported AI-DLC workflow and its actual command syntax. Do not invent slash commands. Present the next Inception activity, its expected artifacts and questions for human review. Keep proposed items distinct from approved decisions.

Do not generate application code before the Inception approval gate.
