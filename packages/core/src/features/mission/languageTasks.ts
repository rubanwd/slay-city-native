import { normalizeWord, shuffle } from "./taskUtils";
import type { ErrorDetectiveContent, ListenCatchContent, RolePlayContent } from "./types";

/*
 * Play rules for the language-practice task types (`listen_catch`,
 * `error_detective`, `role_play`). The web and native renderers both draw from
 * these, so the two platforms agree on what counts as solved. None of it
 * touches rewards: a task only ever reports that it is done.
 */

/* ── Listen & Catch ─────────────────────────────────────────────────────── */

export interface ListenTile {
  id: number;
  text: string;
}

/**
 * The tiles a `listen_catch` task lays out: one per answer word (ids
 * `0…words.length - 1`, in sentence order) plus one per distractor, shuffled
 * so they never already read as the answer.
 */
export function listenCatchTiles(content: ListenCatchContent): ListenTile[] {
  const tiles = [...content.words, ...content.distractors].map((text, id) => ({ id, text }));
  const answer = content.words.join(" ");
  const reads = (list: ListenTile[]) =>
    list
      .slice(0, content.words.length)
      .map((t) => t.text)
      .join(" ");
  let out = shuffle(tiles);
  for (let i = 0; i < 8 && reads(out) === answer; i++) out = shuffle(tiles);
  return out;
}

/**
 * Whether the placed tiles spell the sentence. Compared by text, not id, so a
 * sentence repeating a word ("the cat and the dog") accepts either "the".
 */
export function isListenCatchSolved(
  content: ListenCatchContent,
  tiles: readonly ListenTile[],
  placedIds: readonly number[]
): boolean {
  if (placedIds.length !== content.words.length) return false;
  return placedIds.every(
    (id, index) => tiles.find((t) => t.id === id)?.text === content.words[index]
  );
}

/** Wrong full attempts after which the sentence's text is shown as a hint. */
export const LISTEN_CATCH_HINT_AFTER = 2;

/* ── Error Detective ────────────────────────────────────────────────────── */

/** Whether `candidate` is the right fix, forgiving case and edge punctuation. */
export function isErrorFix(content: ErrorDetectiveContent, candidate: string): boolean {
  return (
    normalizeWord(candidate) !== "" &&
    normalizeWord(candidate) === normalizeWord(content.correction)
  );
}

/**
 * The sentence with its mistake fixed. Punctuation stuck to the wrong word
 * ("goed.") stays with the fix when the authored correction has none of its
 * own ("went" → "went.").
 */
export function errorDetectiveFixedWords(content: ErrorDetectiveContent): string[] {
  const wrong = content.words[content.errorIndex];
  const lead = /^[^\p{L}\p{N}]*/u.exec(wrong)?.[0] ?? "";
  const trail = /[^\p{L}\p{N}]*$/u.exec(wrong)?.[0] ?? "";
  const bare = !/^[^\p{L}\p{N}]|[^\p{L}\p{N}]$/u.test(content.correction);
  const fix = bare ? `${lead}${content.correction}${trail}` : content.correction;
  return content.words.map((word, index) => (index === content.errorIndex ? fix : word));
}

/** Wrong taps after which the wrong word is pointed out. */
export const ERROR_DETECTIVE_HINT_AFTER = 2;

/* ── Role Play ──────────────────────────────────────────────────────────── */

export interface RolePlayLine {
  from: "character" | "student";
  text: string;
  translation: string | null;
  /** Student lines only: whether the reply fitted. */
  ok: boolean;
}

export interface RolePlayState {
  /** The node whose replies are on offer; `null` once the conversation is over. */
  nodeId: string | null;
  transcript: RolePlayLine[];
  /** Replies picked that didn't fit. */
  misses: number;
}

function characterLine(text: string, translation: string | null): RolePlayLine {
  return { from: "character", text, translation, ok: true };
}

function afterArriving(
  content: RolePlayContent,
  nodeId: string,
  transcript: RolePlayLine[],
  misses: number
) {
  const node = content.nodes[nodeId];
  const lines = [...transcript, characterLine(node.line, node.translation)];
  return { nodeId: node.replies.length > 0 ? nodeId : null, transcript: lines, misses };
}

/** The conversation's opening: the character's first line. */
export function startRolePlay(content: RolePlayContent): RolePlayState {
  return afterArriving(content, content.startId, [], 0);
}

/**
 * The student picks reply `index` at the current node. A reply that fits moves
 * the conversation on (or ends it); one that doesn't gets the character's
 * reaction and leaves the same replies on offer. A finished conversation, or
 * an index out of range, returns the state unchanged.
 */
export function chooseRolePlayReply(
  content: RolePlayContent,
  state: RolePlayState,
  index: number
): RolePlayState {
  if (state.nodeId === null) return state;
  const reply = content.nodes[state.nodeId].replies[index];
  if (!reply) return state;

  const said: RolePlayLine = { from: "student", text: reply.text, translation: null, ok: reply.ok };
  if (!reply.ok) {
    return {
      nodeId: state.nodeId,
      transcript: [...state.transcript, said, characterLine(reply.feedback, null)],
      misses: state.misses + 1,
    };
  }
  if (reply.next === null) {
    return { nodeId: null, transcript: [...state.transcript, said], misses: state.misses };
  }
  return afterArriving(content, reply.next, [...state.transcript, said], state.misses);
}

export function isRolePlayOver(state: RolePlayState): boolean {
  return state.nodeId === null;
}
