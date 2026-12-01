import type { MissionTaskType } from "@slay/core";

/**
 * The icon that shows each kind of game at a glance, in the banner above every
 * task (`TaskGoal`) — and nothing else.
 *
 * The banner's headline and the how-to-play line under it are copy, so they
 * live in the student's own language in `GameMessages.task.goals` and
 * `.instructions` (`@slay/core`). An emoji reads the same in every language,
 * so it stays here. Screen copy only either way: what the game is, never what
 * it asks — the lesson itself always comes from the task's content, in English.
 */
export const TASK_GOAL_ICONS: Record<MissionTaskType, string> = {
  vocabulary: "📖",
  matching: "🔗",
  quiz: "❓",
  snake_game: "🐍",
  word_scramble: "🔀",
  hangman: "🕵️",
  bubble_pop: "🫧",
  memory_cards: "🃏",
  emoji_decode: "🤔",
  word_search: "🔎",
  crossword: "✏️",
  category_sort: "🗂️",
  odd_one_out: "🙃",
  sentence_builder: "🧱",
  fill_blank: "✍️",
  spelling_bee: "🐝",
  true_false: "⚖️",
  flashcards: "🗒️",
  story_sequencing: "📚",
  counting_game: "🔢",
  simon_sequence: "🎵",
  reaction_tap: "⚡",
  rhyme_match: "🎤",
  letter_fill: "🔤",
  dialogue_choice: "💬",
  cause_effect: "➡️",
  analogy: "🧩",
  antonym_match: "↔️",
  size_order: "📏",
  spot_the_difference: "👀",
  clock_reading: "🕒",
  listen_catch: "🎧",
  error_detective: "🕵️",
  role_play: "🎭",
  word_match: "🧩",
};
