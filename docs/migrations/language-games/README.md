# Language-practice task types: the upstream half (merged into `rubanwd/slay-city`)

> **Merged upstream as [rubanwd/slay-city#132](https://github.com/rubanwd/slay-city/pull/132)
> (`3e6973a`, 2026-11-29).** `packages/core/.upstream.json` is stamped from that
> commit. The patch is kept as a record of what the upstream half contained; it
> does not need applying again.
>
> It was the web-repository half of the three new mission task types
> (`listen_catch`, `error_detective`, `role_play`). The enum, the content parsers
> and the shared play rules had to land upstream first
> ([SYNC.md](../../SYNC.md) §2, [CONCEPT.md](../../CONCEPT.md) §4).

## What the patch contains

| File | What |
| --- | --- |
| `supabase/migrations/20261129000001_language_task_types.sql` | 3 `alter type … add value`. Additive and safe to re-run |
| `supabase/migrations/20261129000002_seed_language_task_type_templates.sql` | an example template per type, **unpublished** (see below) |
| `src/types/database.ts` | the 3 enum values, in the union and in `Constants` |
| `src/features/mission/types.ts` | labels, how-to-play text, content shapes, defensive parsers |
| `src/features/mission/taskUtils.ts` | `normalizeWord`: compares words ignoring case and edge punctuation |
| `src/features/mission/languageTasks.ts` | the play rules **both apps share**: tile layout, solved checks, the role-play state machine |
| `src/features/mission/{types,languageTasks}.test.ts` | parser and play-rule tests (26 cases) |
| `src/features/mission/speech.ts` (+ test) | web-only: speech synthesis and clip playback at normal or slow speed |
| `src/features/mission/{ListenCatch,ErrorDetective,RolePlay}Task.tsx` + `TaskRunner.tsx` | web renderers |
| `src/features/admin/taskEditors/languageEditors.tsx` + `index.ts` | guided admin editors: pick the wrong word by tapping it, build the conversation step by step |
| `src/features/admin/taskTypes.ts`, `src/features/parent/taskFamilies.ts` | the admin dropdown; all 3 count as **sentences** on the parent dashboard |

Nothing touches `complete_mission`, rewards, RLS or any RPC. Each task only
reports that it is done.

## Why the templates are seeded unpublished

Only published task types appear in the mission authoring dropdown. A native
build from before this work shows these types as "not available yet — skip
ahead", so the mission doesn't break, but the student skips the task. Rollout
order:

1. Merge upstream. The web plays all three; the admin tests them at `/admin/task-types`.
2. Ship the native build that plays them (this repository's branch).
3. Publish the three templates and start authoring missions with them.

## Verified

- Web: `npm run type-check` clean. `npm test` 404/404. `npm run lint` shows 0
  errors; its 4 warnings are pre-existing and in files this patch doesn't touch.
- Native, with `packages/core` synced from the patch: lint, type-check and
  `npm test` 955/955 (including the WCAG-AA text-contrast check).
  `check-upstream-drift --upstream <patched checkout>` reports all 58 files in sync.
- Native, rendered with Expo web at 390 pt via `/dev/mission?types=…`. Each game
  was played through, wrong answers included; see `screenshots/`.

**Not verified:** the two migrations were not run against a database. There is
no local Supabase here, and production is the only environment. They are the
same `add value` / `insert … on conflict do nothing` shapes as
`20260720000003` and `20260720000006`, which upstream CI applies on merge. The
web renderers were type-checked and their logic unit-tested, but they were not
opened in a browser.
