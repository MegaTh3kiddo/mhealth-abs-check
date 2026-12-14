# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (Editorial & Admin)**: Super Admins, Tenant Admins, Editors-in-Chief, Associate Editors, Technical Editors, and Translators managing multi-conference academic peer review.
- **Secondary (Contributors)**: Peer Reviewers evaluating blinded manuscripts and Authors submitting abstracts/manuscripts and tracking revision status.

## Product Purpose

MHealth provides an auditable, multi-tenant academic article submission, blind peer-review, and scientific committee decision workflow for medical conferences, journals, and research institutes.

## Positioning

Combines bilingual Persian (RTL + Jalali) and English (LTR + Gregorian) academic editorial workflows with normalized cross-study-type scoring (`100/80/75/71` ceilings), 19-state lifecycle enforcement, and strict tenant + RBAC isolation.

## Operating Context

Used on desktop and mobile browsers in hospital, university, and conference-committee environments across light and dark ambient lighting. Core surfaces include `frontend/src/app/` (`/`, `/articles`, `/submit`, `/assignments`, `/reviewer`, `/decisions`, `/admin`, `/settings`).

## Capabilities and Constraints

- Preserve all NestJS backend APIs, Prisma database records, scientific scoring normalization rules, 19-state workflow, Argon2id/JWT/2FA auth, dynamic RBAC, and tenant isolation.
- Bilingual support: `fa` (`dir="rtl"`, `Vazirmatn`) and `en` (`dir="ltr"`, `Inter`), with `dir="auto"` on user-authored titles/abstracts.

## Brand Commitments

- Name: **MHealth · PeerReview** (`سامانه داوری علمی MHealth`).
- Clinical-academic authority: calm medical teal primary, ink neutrals, zero decorative clutter.

## Evidence on Hand

- Seeded PostgreSQL database and live Next.js 15 + NestJS 10 workspace in `/root/mhealth-abs-check`.
- Existing design tokens and live documentation in `frontend/src/styles/tokens.css` and `/design-system`.

## Product Principles

1. **Auditability over novelty**: Every status transition, reviewer assignment, and committee decision is explicit and traceable.
2. **Bilingual parity**: Persian RTL and English LTR share equal typographic clarity, tabular numbers, and isolated LTR codes.
3. **Role-scoped clarity**: Surface the primary action for the active role without multi-row toolbar clutter.

## Accessibility & Inclusion

- WCAG AA contrast (≥ 4.5:1 body text), keyboard-accessible navigation/modals (`⌘K` command palette), visible focus rings, and `prefers-reduced-motion` support.
