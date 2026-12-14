# MHealth Role-Based Workflows

## 1. Super Admin (`SUPER_ADMIN`) & Conference Admin (`TENANT_ADMIN`)
- **Why they log in**: Set up conference editions, manage users/roles, monitor operational bottlenecks, and ensure reviews finish on time.
- **First information needed**: Unassigned submissions, overdue reviews, articles awaiting committee decision, and conference setup completeness.
- **Primary actions**: Assign reviewers, oversee decisions, configure editions/forms, manage users & RBAC.
- **Should not see**: Reviewer-only evaluation submission (`review:submit` is not assigned).
- **Done criteria**: Zero overdue reviews, zero unassigned submitted articles, and all conference setup checklist items green.

## 2. Editor-in-Chief (`EDITOR_IN_CHIEF`)
- **Why they log in**: Oversee scientific quality, resolve reviewer disagreements, and record final committee decisions.
- **First information needed**: Articles awaiting final decision (`AWAITING_DECISION`), high-disagreement scores, and incomplete review rounds.
- **Primary actions**: Record final decision (`ACCEPT_ORAL`, `ACCEPT_POSTER`, `ACCEPT_WITH_REVISION`, `REJECT`), request revisions, assign editors/reviewers.
- **Should not see**: System-level infrastructure settings (`system:manage`, `rbac:manage`).
- **Done criteria**: Pending decision queue is empty.

## 3. Associate Editor (`ASSOCIATE_EDITOR`)
- **Why they log in**: Manage assigned manuscripts, invite qualified reviewers, and monitor review progress.
- **First information needed**: Articles awaiting reviewer assignment and pending/overdue reviewer invitations.
- **Primary actions**: Invite reviewers (`/assignments`), track review completion.
- **Should not see**: User/RBAC administration, global system settings, final committee decision locks.
- **Done criteria**: Every assigned article has active reviewers and completed reviews forwarded to EIC.

## 4. Technical Editor (`TECHNICAL_EDITOR`) & Translator (`TRANSLATOR`)
- **Why they log in**: Screen incoming and resubmitted manuscripts for formatting, blinded file compliance, and language quality.
- **First information needed**: Articles in `SUBMITTED`, `TECHNICAL_CHECK`, or `RESUBMITTED`.
- **Primary actions**: Approve technical check (`TECHNICAL_CHECK` -> `INITIAL_SCREENING`) or return to author (`MINOR_REVISION`).
- **Should not see**: Reviewer assignment matrix, committee decision center, admin settings.
- **Done criteria**: Screening queue is empty.

## 5. Reviewer (`REVIEWER`)
- **Why they log in**: Respond to review invitations, read anonymized manuscripts, and submit structured rubric evaluations.
- **First information needed**: Pending invitations (`PENDING`), accepted reviews in progress, and upcoming deadlines.
- **Primary actions**: Accept/decline invitations, save evaluation drafts, submit final review (`/reviewer`).
- **Should not see**: Author identities in double-blind mode, other reviewers' identities, admin panels.
- **Done criteria**: Zero pending invitations and zero incomplete accepted reviews.

## 6. Author (`AUTHOR`)
- **Why they log in**: Submit manuscripts, track review progress, and respond to revision requests.
- **First information needed**: Drafts, current workflow stage, revision requests (`MINOR_REVISION` / `MAJOR_REVISION`), and final results.
- **Primary actions**: Complete 4-step submission (`/submit`), upload revised manuscripts (`/articles/[id]`), view final decisions.
- **Should not see**: Reviewer identities, internal confidential comments, other authors' submissions, admin tools.
- **Done criteria**: All drafts submitted and any requested revisions uploaded.
