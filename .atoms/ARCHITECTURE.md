---
last_updated: 2026-08-30T06:29:00Z
---

# Architecture Design

## System Overview
ZakiLearn is a React SPA on Atoms Cloud. Teachers, students, parents and admins share one app with role-specific consoles. The homework module adds two tables and four screens on top of the existing class settings, students, lessons, mastery and activity-log data. All AI work runs through the frontend AI seam and always produces an editable draft, never a published artefact.

## Tech Stack
React 18 + Vite + TypeScript, Tailwind CSS with shadcn/ui, react-router-dom, sonner toasts, lucide-react icons. Backend is Atoms Cloud (PostgreSQL entities, auth, AI text generation via gpt-5.5). Alembic manages backend migrations.

## Module Design
| Module | Responsibility | Key Files |
|--------|---------------|-----------|
| Shared domain | Subjects, topics, students, Homework Mix, difficulty, mastery, activity logging | src/lib/zaki.ts |
| Homework domain | Question shape and metadata, mix-to-count maths, personalisation prompts, per-student snapshots, grading, printing, Timeline events | src/lib/homework.ts |
| Homework editing UI | Editable question list, metadata badges, target-vs-current mix, per-student preview | src/components/homework-editor.tsx |
| Homework Mix UI (Part 1) | Sliders, exact-100% validation, inheritance, overrides, difficulty | src/components/homework-mix.tsx |
| Teacher homework | Shelves plus the four-step creation flow and assignment freezing | src/pages/TeacherHomework.tsx |
| Teacher results | Per-student marking, AI-mark approval, paper result entry, returning work | src/pages/TeacherHomeworkResults.tsx |
| Student homework | To do / handed in / returned, resume, autosave, confirmed submission | src/pages/StudentHomework.tsx |
| Timeline | Existing teacher-only activity feed, now carrying homework events | src/pages/TeacherStudent.tsx |

## Tech Decisions
| Decision | Choice | Rationale |
|----------|--------|-----------|
| Historical accuracy | Freeze a full question snapshot per student in homework_versions.questions on assign | Later changes to class mix, overrides, difficulty or mastery must never rewrite homework a child already received |
| Mix to question counts | Largest-remainder rounding | 40/30/20/10 over 10 questions must be exactly 4/3/2/1, not a rounding accident |
| Mix drift after hand edits | Show target vs current and offer Rebalance to Target as a preview only | Silently restoring the target would overwrite a teacher's deliberate edit |
| Per-student generation | Generate students sequentially and isolate failures per child | One failed version must not discard the versions that succeeded |
| Grading split | auto for exact answers, ai for short written answers, teacher for open work | Only deterministic marks are instant; a human always settles judgement calls |
| AI mark approval | Class-level ai_grading_approval flag holds AI verdicts in Needs Review | Teacher keeps final authority over what a child is told |
| Paper homework | Teacher types the score in; no scanning or handwriting recognition | Explicitly out of scope, keeps the flow honest |
| Timeline | Reuse activity_logs with kind='homework' | One Timeline, no parallel homework feed and no new analytics surface |
| Printing | Build a standalone HTML sheet per student in a new window | Preserves personalisation in print and needs no PDF dependency |

## Isbar V1 Module
Zaki Isbar is a separate module with its own routes (/isbar, /isbar/session, /isbar/progress, /admin/isbar). It reuses existing Atoms auth, the shared design system and the account directory, and touches no kids' curriculum, teacher, parent or homework code. Six tables: isbar_learners, isbar_goals, isbar_skills, isbar_events, isbar_settings (one configurable row) and isbar_curriculum (shared, teacher-reviewable path template).

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Account type | Added `self` to PlatformRole and the account directory | Adults self-register with no invite code, no teacher and no parent; kids still cannot self-register |
| Self-signup | /isbar/signup verifies the email through existing Atoms auth first, then collects name, language, referral source and an adult confirmation | Atoms auth stays the only credential store; the form asks only for what changes how the product behaves |
| Existing roles | registerSelfLearner never overwrites a non-self role; it explains the account is kept and offers to open Isbar with it | Otherwise a child account could promote itself to an unsupervised self-learner by visiting one URL |
| Re-visits | A second signup visit updates the existing row instead of inserting a duplicate | Duplicate directory rows would corrupt every admin count |
| Missing account | An authenticated visitor with no directory row is redirected from /isbar to signup | Better than silently building half an account behind their back |
| Configuration | Review intervals, absence thresholds, alert thresholds, languages and pricing all live in isbar_settings | The spec requires these to be tunable, not hardcoded; adding Swahili is a data change |
| Placement | One AI-drafted 12-step ladder walked adaptively, stopping after two consecutive misses (min 5, max 15) | Adaptive without a fixed question count; output is a starting skill, never a grade label |
| Path grounding | Released isbar_curriculum rows are used when they exist; otherwise the AI drafts and the draft is saved for teacher review | The AI is a drafter, not the sole source of truth |
| Mastery | masteryStatusFor requires a fresh question, zero hints on the check, no reveal and no earlier help | Finishing a lesson can never earn Mastered Independently |
| Spaced review | review_stage indexes the configurable interval list; every recheck asks for a new context | Retention is the core differentiator, so a repeated question would prove nothing |
| Escalation | alternate explanation -> prerequisite repair -> retry -> Needs Support | Avoids infinite explanation loops and never fakes mastery |
| Pattern flag | 'stuck' events grouped by concept; past the configurable threshold the curriculum row is flagged | A skill that stalls many learners is a weak explanation, not weak learners |
| Session length | practiceBudget changes the number of items only | A short session lowers the amount attempted, never the standard |
| Executive panel | Six cards plus a short configurable alert list; curriculum release limited to verified teachers | Deeper analytics are explicitly out of V1 scope, but the events collected support them later |
| Monetization | isbar_settings holds pricing_mode / trial_days / price_cents with billing_enabled off | Pricing can be switched on later without a rebuild |

## AI Provider Routing
All text generation crosses one seam: `generateText` in src/lib/zaki.ts posts to `/api/v1/ai/gentxt`. Isbar, Homework and the shared tutoring helpers call that seam only, so no page knows or chooses a provider.

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Key handling | ANTHROPIC_API_KEY is read with os.environ inside services/ai_provider.py and never returned, logged or stored | A learner's browser must never be able to see or spend the school's key |
| Routing modes | AI_PROVIDER_MODE = platform / own / fallback, defaulting to fallback when a key exists | The school can run on platform credit, on its own key, or on the platform with the key as a safety net |
| Fallback trigger | Any platform failure in fallback mode is retried on the own key | The observed failure was an empty platform wallet, but a timeout or outage deserves the same rescue |
| Both failed | Errors from both providers are combined into one message | Hiding one of them would send an administrator to fix the wrong thing |
| Structured output | Provider replies return one complete payload; the existing extract-then-repair JSON path is unchanged | Placement ladders, questions, teaching and grading all validate the same way regardless of provider |
| Streaming | The tutoring stream now resolves in one update through the same endpoint | Keeping one server-side routing point matters more than partial-token display |
| Error wording | Anthropic cases are matched before the platform-balance case in friendlyReason | An Anthropic credit error also contains the word "balance" and must not be reported as the platform wallet |
| Admin surface | The executive panel shows mode, availability and model as read-only | Routing is a server setting; a UI toggle would imply the key is editable from the browser |

## File Tree Plan
app/frontend/src
  lib/zaki.ts, lib/homework.ts
  components/homework-mix.tsx, components/homework-editor.tsx, components/zaki-ui.tsx, components/exam-runner.tsx
  pages/TeacherHomework.tsx, pages/TeacherHomeworkResults.tsx, pages/StudentHomework.tsx
  App.tsx (routes /teacher/homework, /teacher/homework/:id, /student/homework)
app/backend
  data_models/, models/, services/, routers/ for homework_assignments and homework_versions

## Implementation Guide
Homework flows one way: assignment row holds the teacher's intention (title, subject, mode, common questions, target mix, difficulty, delivery, dates, attempts); version rows hold one child's frozen questions plus their answers, status and marks. Statuses move assigned -> in_progress -> submitted/needs_review -> graded. Student writes only to their own version; teacher writes marks, feedback and paper results. Every state change also appends one activity_logs row so the existing Timeline stays the single history.

