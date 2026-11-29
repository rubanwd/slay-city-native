# Language-practice task types: the upstream half, staged for `rubanwd/slay-city`

> **This patch does not apply to this repository.** It is the web-repository half
> of the three new mission task types: `listen_catch`, `error_detective` and
> `role_play`. The enum, the content parsers and the shared play rules have to
> land upstream first ([SYNC.md](../../SYNC.md) §2, [CONCEPT.md](../../CONCEPT.md) §4).
> The native half is already in this repository. It is unusable until upstream
> merges, because the database won't accept tasks of these types before then.
>
> Base: upstream `c88ee45` ("Auth emails: Slay City branding (#128)").
> Commit in the patch: `afea318`. This is also the `syncedFrom` recorded in
> `packages/core/.upstream.json`.

## Apply

```bash
cd slay-city                        # the web repository, on a fresh main
git switch -c feat/language-games
git am path/to/0001-language-task-types.patch
npm run type-check && npm run lint && npm test
```

Once it merges, the squash commit gets a new SHA. Restamp the manifest here with
`node scripts/generate-upstream-manifest.mjs --upstream ./upstream`. Until then,
**`npm run drift:check` against upstream `main` fails** for the 6 files this
work changed (`types/database.ts`, `mission/types.ts`, `mission/types.test.ts`,
`mission/taskUtils.ts`, `parent/taskFamilies.ts`, `admin/taskTypes.ts`). It
also fails for the 2 new ones (`mission/languageTasks.ts` and its test). That
is the expected state between the two merges, and it is the check working.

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
