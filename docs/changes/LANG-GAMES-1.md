# LANG-GAMES-1: three language-practice games (Listen & Catch, Error Detective, Role Play)

> Type: feature · Date: 2026-11-29

## Context

The 32 existing task types are almost all **recognition**: see some options and
tap the right one. They practise little **listening**, **production** or
**conversation**, and those are the skills that actually build a language. The
product owner asked for more modern, interactive games that are genuinely useful
for learning. These three came first because they need no new permission (the
microphone stays off, see `PRIVACY-DATA.md`) and no new table. They also cover
the two biggest gaps: listening, and language used in context.

## The games

| Type | The student… | Teaches |
| --- | --- | --- |
| `listen_catch` 🎧 | hears a sentence they never see, and builds it from word tiles with distractors mixed in. 🐢 plays it slowly. After 2 wrong attempts the text appears as a hint | listening, word order |
| `error_detective` 🕵️ | taps the one wrong word in a sentence, then picks or types the fix. Sees the rule and can hear the fixed sentence | grammar by correction |
| `role_play` 🎭 | holds an authored, **branching** conversation with a character (café, shop…). A reply that doesn't fit gets the character's reaction and another try. Every line can be heard | conversation, politeness, listening |

All three report plain completion, so rewards stay entirely server-side
(AGENTS.md). Role Play is authored content, not AI. The upstream manual lists
"conversational AI" under *Do not build yet*.

## Where the code lives

The enum, parsers and **shared play rules** (`languageTasks.ts`: what counts as
solved, the role-play state machine) were written **upstream first** and synced
here as tracked copies with restamped hashes. They are not local edits. The
upstream half merged as
[rubanwd/slay-city#132](https://github.com/rubanwd/slay-city/pull/132) (`3e6973a`);
a record of it is in
[`docs/migrations/language-games/`](../migrations/language-games/README.md).

Native only:

- `src/features/mission/tasks/{ListenCatch,ErrorDetective,RolePlay}Task.tsx`,
  `SpeakerButtons.tsx`, plus their entries in `taskRegistry.ts` and `taskGoals.ts`
- `src/features/mission/useSpeaker.ts`: says any line at normal or slow speed,
  from an authored clip or speech synthesis. `useSpokenWord` is now a thin
  wrapper over it, with no change in behaviour: the existing spelling-bee and
  study-card tests pass unchanged.
- `src/features/dev/missionFixtures.ts`: one fixture per new type for `/dev/mission`
- `src/features/mission/tasks/languageTasks.test.tsx`: 14 component tests

## Merge order

1. ✅ Upstream merged (#132), `packages/core/.upstream.json` restamped to `3e6973a`.
2. This branch merged and released (OTA: JavaScript only, no native-code change).
3. Admin publishes the three templates (seeded unpublished).
