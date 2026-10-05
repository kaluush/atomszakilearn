---
last_updated: 2026-08-30T06:29:00Z
---

# Requirements & Progress

## Requirements Overview
ZakiLearn Homework Module (Part 2). Teacher-created, AI-personalised and hybrid homework: creation, per-student frozen snapshots, app/print/both delivery, student submission, automatic + AI + teacher grading, paper result entry, results views, and homework events inside the existing student Timeline. Part 1 (Homework Mix, overrides, difficulty, exact-100% validation) is already shipped and is reused as-is.

## User Stories
- As a teacher I create one common homework and assign it to a class, selected students or one student.
- As a teacher I generate AI-personalised homework from the Homework Mix and each child's own learning record.
- As a teacher I build hybrid homework: my common questions plus AI-added personalised questions.
- As a teacher I preview the exact version each student will receive before assigning.
- As a teacher I send through the app, print personalised worksheets, or both.
- As a teacher I grade automatically, review AI-proposed scores, mark open work, and enter paper results.
- As a student I see assigned / due soon / completed / returned homework, resume later, and submit safely.
- As a teacher I see homework activity in the existing Timeline and reopen the historical version each child got.

## Task Breakdown
- [x] Create homework_assignments + homework_versions tables and confirm they exist
- [x] Add homework domain layer to the frontend lib (types, AI drafting, snapshots, grading, timeline logging)
- [x] Build the teacher homework hub with Drafts / Assigned / Due / Submitted / Needs Review / Completed
- [x] Build the creation workflow for teacher-created, AI-personalised and hybrid modes
- [x] Add question editing: add, edit, delete, duplicate, reorder, AI improve, AI add, regenerate, metadata labels
- [x] Add target-vs-current mix display and optional Rebalance to Target
- [x] Add assignment settings, per-student preview and freeze exact snapshots on assign
- [x] Add printable worksheets incl. Print All personalised versions
- [x] Build the student homework area with resume, submission safety and attempts
- [x] Build teacher results, grading review and Enter Results for paper homework
- [x] Record homework events in the existing Timeline (assigned/started/resumed/revised/submitted/reviewed/returned)
- [x] Wire routes and navigation, then run lint + build and UI check

## Isbar V1 Task Breakdown
- [x] Create the isbar_* tables (learners, goals, skills, events, settings, curriculum) and seed one configurable settings row
- [x] Add the "self" account type without touching teacher/parent/student signup rules
- [x] Build the Isbar domain layer (settings, placement, path, teaching, practice, mastery, spaced review, escalation, events)
- [x] Build goal setup + adaptive placement check with "I already know this"
- [x] Build the Isbar home: Continue Learning, levels, session length picker, smart-return check
- [x] Build the session screen: AI teacher controls, hint ladder, practice, mistake correction, independent mastery check
- [x] Build the learner progress screen (one simple screen, no analytics)
- [x] Build the executive panel Isbar section: six cards, configurable alerts, curriculum review for verified teachers
- [x] Wire routes and entry points, then run lint + build and UI check

## Progress Log
- Restored the alembic chain, stamped the live database, and created homework_assignments + homework_versions via BackendManager.
- Added the homework domain layer, teacher creation/results pages, student homework area, printable worksheets and Timeline events; lint and build pass.
- Diagnosed the "status code 500" on per-student generation: the AI endpoint returns "AI balance is insufficient"; errors now surface the real reason and a clear next step instead of a raw HTTP code.
- Built Isbar V1 (self role, six isbar_* tables, placement, path, sessions, mastery, spaced review, progress, executive panel); lint and build pass.
- Isbar placement failed only because the platform AI balance is empty; errorText is now audience-aware (teacher / learner / admin) so Isbar no longer shows the homework "Rebuild all versions" wording to an adult learner.
- Added server-side provider routing: the saved Anthropic key is read from the environment inside the backend only, every frontend text call now goes through /api/v1/ai/gentxt, and modes platform / own / fallback are supported; lint and build pass.

## Isbar Self-Signup Task Breakdown
- [x] Add registerSelfLearner / findAccountProfile so an adult creates their own directory row plus learner record
- [x] Build /isbar/signup: verify email, then name, teaching language, referral source and adult confirmation
- [x] Never rewrite an existing role — a teacher/parent/student/admin account is kept as-is and told so
- [x] Send an authenticated visitor with no account from /isbar to the signup page instead of half-creating one
- [x] Add signup entries on the landing card and the Isbar sign-in panel
- [x] Run lint + build

## AI Provider Task Breakdown
- [x] Add the backend provider router (platform, own Anthropic key, platform-then-own fallback) reading the key from the environment only
- [x] Expose one authenticated internal endpoint plus a non-secret provider-status endpoint
- [x] Route every frontend AI seam (Isbar, Homework, shared) through that endpoint instead of calling a provider directly
- [x] Add provider-specific, audience-aware error wording ahead of the platform-balance wording
- [x] Show the active routing read-only in the executive panel without exposing the key
- [x] Run lint + build


## Production Audit (2026-10-05)
- Live DB at alembic head 38aee47e1afc; all 26 tables present; no migration needed.
- Added dependencies/permissions.py (require_admin, is_admin via users.role or active admin profile).
- account_profiles: auth required; non-admins see/edit only their own row, cannot change role/teacher_verified/status/link/email, may self-create only role=self once; batch + delete admin-only.
- Auth now required on students, homework_*, class_settings, curriculum_drafts, isbar_curriculum, isbar_settings, mistake_resolutions; ad_spend, ai_costs, security_flags, engagement_events admin-only.
- AI routing live-tested: platform, own Anthropic, fallback, both-fail 502; no key in responses or logs.
- OPEN: per-row ownership on students/homework/class data (any signed-in user can still read/write them).
