# Auran Clinic UI/UX Improvement Sprint — 5 December 2026

## Scope and architecture

The shipping frontend is React 19, TypeScript, Vite, PrimeReact, React Query, and CSS variables, not Angular. The backend is .NET 10. The approved prototype remains the visual reference. Clinic routes live in `src/app/App.tsx`; shell and theme in `src/app/ClinicShell.*` and `src/theme.css`; the five reviewed areas are `features/dashboard`, `patients` (list and details), `queue`, and `clinicalSessions/ClinicalWorkspace`. Language changes set `html[dir]`; theme changes set `html[data-theme]`. Synthetic demo records are created by `scripts/seed-local-demo.mjs`; historical dashboard records and queue timestamps are refreshed by backend `scripts/seed-dashboard-history.sql` through its local-only PowerShell wrapper.

The original request is larger than a short polish pass. An honest full implementation and manual QA estimate is 25–48 engineer hours: discovery 2–4, wait investigation 2–4, demo data 4–8, design/shared layer 6–10, screens 8–16, full QA 3–6. The sprint used the requested Plan B order. No new dependencies or clinical workflow rewrites were introduced.

## Step results and commits

| Step | Result | Commit(s) |
| --- | --- | --- |
| 0 Discovery | Mapped the screens, theme, RTL, shared components, and seed paths. Baseline: frontend build and 143 unit tests passed; backend build passed, 149/151 unit tests passed, with two existing Windows file-storage failures. | Read-only |
| 1 Wait investigation | Found stale demo visits as the main cause of large waits and zero current-day visits. Corrected a real queue timestamp parsing mismatch and excluded exited entries from the dashboard average. Added normal, zero, missing, completed, cancelled, future, offset, midnight, and prior-day tests. | `5c890a0` |
| 2 Demo data | The local API seed now creates at most one visit per synthetic patient per Cairo clinic day, retires only prior-day synthetic queue entries through configured transitions, and includes Arabic names and a long-name case. The local SQL history script sets new open demo queue and visit arrivals to relative 5–45 minute times, bounded by clinic midnight, shifts their status history equally, and skips already-retimed entries. The seed ran twice against an isolated mock with no duplicate patients, visits, or follow-ups. SQL passed `PARSEONLY`; no database seed was run. | FE `080f6f4`, `62f11e6`; BE `cb9ca83`, `66d8ddd` |
| 3 Design system | Added restrained teal/slate primary, accent, semantic status, radius, and shadow tokens. Light remains the default; saved dark preference remains. | `4f4ff9d` |
| 4 Shared layer | Refined shell, page headers, panels, tables, KPI cards, and shared filter dialog spacing and type. Checked all consumer files before edits and ran the full frontend suite afterward. | `917cb22` |
| 5 Dashboard and Patients | Dashboard now leads with visits today and active queue; average wait and completion remain supporting detail. Empty charts collapse to a compact message. Patients has one page title, inline scoped search, 20 rows by default, 10/20/50 options, and subdued gender badges. | `dec8e47` |
| 6 Queue, profile, clinical | Bounded board height, independent lane scrolling, clearer card hierarchy, and duplicate drag guard. Applied limited spacing and context accents to patient profile and clinical session. Failed queue moves leave the previous cached state and already show an error. | `53d626e` |
| 7 QA | Fixed clipped page-size control, reversed LTR pagination arrows, tablet top-bar overflow, and mobile metric density. Visual checks covered mocked English desktop, Arabic mobile, tablet, dark ultrawide, patient profile, clinical workspace, empty Patients, and Patients HTTP 500. | `941c36e`, `3110068` |

## Step 1 evidence

`dashboardData.ts` computes elapsed minutes from active queue `entryAtUtc`; the backend queue API returns entries with `ExitAtUtc == null` by default, including prior-day entries until moved to a final status. The dashboard summary counts `VisitsToday` only inside the clinic-local current-day window, so old visits legitimately produce zero today. The former seed reused the first visit found in history and only retired two named old demo queue entries. That combination explains extreme wait figures and zero visits without a backend unit-conversion error. The Live Queue additionally parsed offsetless API UTC timestamps with `new Date`, which depends on browser timezone; the dashboard parser already appended `Z`. This was a real frontend bug, fixed in `features/queue/waitTime.ts` with shared UTC parsing. Exited entries are now excluded from the dashboard average as a defensive measure. An old genuinely open entry still reports its true elapsed time; only synthetic local seed entries are retired automatically.

## Shared component usage audit

These are consumer-file counts, excluding the component definition itself. Full consumer lists were inspected with `rg -l` before shared edits.

| Component | Consumers |
| --- | ---: |
| `DataTable` | 7: Patients, Employees, Queue, FollowUps, PendingDocumentation, Visits, Reporting |
| `SectionPanel` | 6: Employees, FollowUps, Patients, Visits, PendingDocumentation, Queue |
| `PageHeader` | 11: Employees, Settings, FollowUps, PendingDocumentation, Dashboard, Patients, Visits, Queue, Profile, Platform, Reporting |
| `KpiCard` | 7: FollowUps, Visits, Platform, Queue, Dashboard, PendingDocumentation, Reporting |
| `FilterDialog` | 9: Dashboard, FollowUps, Employees, Patients, PendingDocumentation, Queue, Visits, Reporting and ReportFilterDialog |
| `SelectField` | 9: ClinicalOrderConfig, ClinicalMeasurements, ClinicalFieldAdmin, ClinicalOrderAttachments, DocumentationPolicies, Platform, PatientProfile, PatientProfileAdmin, Profile |
| `DateField` | 7: ClinicalMeasurements, PatientProfile, Dashboard, FollowUpCreate, Visits, Reporting and a Reporting test |
| `CheckboxField` | 8: ClinicalMeasurements, WorkflowSettings, WorkflowConfiguration, ClinicalFieldAdmin, DocumentationPolicies, ClinicalOrderConfig, PatientProfile, PatientProfileAdmin |

Only the first five components' styles were changed. All frontend unit tests, build, lint, and formatting checks were rerun after those edits. Browser verification sampled their uses on Dashboard, Patients, and Queue; it was not a visual review of every consumer screen.

## DECISIONS log

| Decision | Alternatives considered | Reason |
| --- | --- | --- |
| Use React code and prototype contract | Follow the prompt's Angular label | Repository and prototype explicitly identify React 19 as shipping architecture. |
| Branch from `origin/main` in each repo | Stack on the open security-review branches | Keeps this sprint reviewable without including unmerged security PR changes. |
| Merge the newly advanced `main` into both sprint branches | Leave the PRs behind current security fixes or force-rebase published commits | Preserves the small sprint commits and verifies them against the security baseline merged during this work. |
| Keep light default | Force a new theme default | Existing preference logic and prototype already set light; saved dark remains useful. |
| Fix queue UTC parsing | Change backend serialization or hide large waits | Frontend inconsistency was proven; one shared parser is the smallest correction. |
| Retire only stale synthetic queue records | Auto-close every prior-day clinic visit | Real clinic state may be valid and must not be changed by presentation work. |
| Use existing PrimeReact and CSS | Add UI/chart dependencies or rebuild pages | Existing architecture has the necessary controls and shared seams. |
| Keep form search explicit on submit | Fire an API request per keystroke | Avoids unnecessary search requests, including long or mixed-direction input. |
| Run seed twice against isolated API mock | Use local Docker clinic or production-like data | User chose mock-only verification; no real or persistent patient data was touched. |
| Use local-only SQL wrapper for realistic waits | Add a public timestamp-edit API | A production API to alter check-in times would be unsafe; SQL script is scoped to synthetic demo names and doctors. |
| Leave phone required | Insert a missing-phone row directly in SQL or relax validation | `PatientValidator` requires phone; changing that business rule is outside this sprint. |
| Defer appointments/revenue/schedule widgets | Fabricate dashboard numbers | No verified model or API for these values was found in this flow. |
| Limit clinical/profile edits to CSS | Redesign the doctor workflow in place | A structural change needs workflow research and dedicated user testing. |

### Token before/after

| Role | Before (light) | After (light) |
| --- | --- | --- |
| Page background | `#e4e7ee` | `#f5f8f9` |
| Surface soft | `#f2f5fa` | `#f1f6f8` |
| Border | `#e1e7ef` | `#d8e2e7` |
| Main text | `#0f172a` | `#153247` |
| Secondary text | `#64748b` | `#526476` |
| Primary | `#2563eb` | `#17687a` |
| Accent/status/radius/shadow | Scattered or absent | Named semantic variables |

Secondary text contrast is about 6.1:1 on white and 5.6:1 on the soft surface; white text on the primary button is about 6.4:1. This checks the token pairs, not every hard-coded color in the app.

## Scenario results and limits

**Passed:** frontend build; Vitest suite (151 tests after the final wait case); four Node seed tests including two consecutive mock runs; lint with the existing AuthContext warning; formatting; backend build; SQL `PARSEONLY`. Browser mock checks showed a single Patients title, 20-row control, Arabic 390 px layout without page overflow, queue board height 529 px on mobile and 740 px on ultrawide, independent lane scrolling with 102 cards, Dashboard counts and populated chart, Patient Profile and Clinical Workspace context, empty Patients message, and HTTP 500 retry alert. A 768 px top-bar overflow was found and corrected, then rechecked without overflow. The login connection-retry state was observed before the health endpoint was mocked.

After both security PRs merged into `main`, each sprint branch merged its current `main` and the frontend build, 151 tests, four Node tests, lint, and formatting, plus backend build, were rerun successfully. The backend unit suite still reported the same two baseline failures.

**Not fully verified:** SQL seed execution/idempotency on a disposable SQL database; authenticated real API flows; actual 401/403, timeout, partial-data, reconnect, failed queue move, and double-click browser flows; all pagination boundaries, page-size changes, special-character search, all sort choices, all roles, all RTL pages, every viewport, and WCAG AA across every hard-coded color. The queue uses 30-second polling, not a push transport. The browser mock produced console errors from deliberately unmocked ancillary endpoints, so its screenshots are layout evidence, not a clean end-to-end run. Backend full unit suite remains 149 passed / 2 failed, exactly as at baseline: Windows symlink privilege and open-file deletion in `LocalFileStorageServiceTests`.

## Before / after by screen

| Screen | Before | After |
| --- | --- | --- |
| Dashboard | Equal-weight metrics; very large stale-demo wait; empty chart space | Today/queue counts lead, average wait supports queue count, compact empty chart, refined shared hierarchy |
| Patients | Duplicate title, nested page frame, five rows, search hidden in filter modal | One title, flatter frame, 20 rows, nearby explicit search, subtle gender badge |
| Live Queue | Columns could grow with entries; small card text/actions | Bounded board and independently scrolling lanes; clearer wait/status/doctor/action order |
| Patient Profile | Generic spacing and low-contrast labels | Denser profile facts, token-based secondary text and patient accent |
| Clinical Workspace | Generic spacing and session separation | Tighter form spacing and clearer session context accent |

## Deliberately deferred proposals

For the doctor workflow, consider a persistent current-patient strip, keyboard shortcuts for moving between examination fields, and a dedicated save-state indicator after observing real clinicians. For Patient Profile, consider a compact cross-tab summary of allergies, recent visits, and active medications only after clinical prioritization and permissions review. Missing-phone demo records require a product decision to relax validation. Appointment schedule and revenue widgets require verified domain/API support. These were not fabricated or implemented.

## How to verify

Frontend, from the sprint branch:

```powershell
npm run build
npm test
node --test scripts/demo-plan.check.mjs scripts/seed-local-demo.check.mjs
npm run lint
npm run format:check
```

Backend, from its sprint branch:

```powershell
dotnet build Auran.Clinic.sln --no-restore
dotnet test tests/Auran.Clinic.UnitTests/Auran.Clinic.UnitTests.csproj --no-build
```

For a disposable local clinic only, set `AURAN_DEMO_EMAIL` and `AURAN_DEMO_PASSWORD`, then run `node scripts/seed-local-demo.mjs --confirm-local` twice and compare its counters. The SQL history and wait refresh is `scripts/seed-dashboard-history.ps1 -ConfirmLocal` from the backend; inspect its target Docker clinic and backup before running. This sprint did not execute either script against a database. Review `/dashboard`, `/patients`, `/queue`, `/patients/:patientId` and its Visits tab in English/Arabic, light/dark, and at 390, 768, 1280, and 1920 px. Use only synthetic records.
