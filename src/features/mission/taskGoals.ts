import type { MissionTaskType } from "@slay/core";

/**
 * The goal of each task type, said as an order a student can act on, with an
 * icon that shows the kind of game at a glance. Shown in the banner above
 * every task (`TaskGoal`), above the fuller how-to-play line from
 * `taskTypeInstructions`. Screen copy only — what the game is, never what it
 * asks: the lesson itself always comes from the task's content.
 */
export const TASK_GOALS: Record<MissionTaskType, { icon: string; title: string }> = {
  vocabulary: { icon: "📖", title: "Learn a new word" },
  matching: { icon: "🔗", title: "Match the pairs" },
  quiz: { icon: "❓", title: "Pick the right answer" },
  snake_game: { icon: "🐍", title: "Eat the letters in order" },
  word_scramble: { icon: "🔀", title: "Unscramble the word" },
  hangman: { icon: "🕵️", title: "Guess the word" },
  bubble_pop: { icon: "🫧", title: "Pop the right bubbles" },
  memory_cards: { icon: "🃏", title: "Find the matching pairs" },
  emoji_decode: { icon: "🤔", title: "Decode the emojis" },
  word_search: { icon: "🔎", title: "Find the hidden words" },
  crossword: { icon: "✏️", title: "Fill in the crossword" },
  category_sort: { icon: "🗂️", title: "Sort into groups" },
  odd_one_out: { icon: "🙃", title: "Find the odd one out" },
  sentence_builder: { icon: "🧱", title: "Build the sentence" },
  fill_blank: { icon: "✍️", title: "Fill the gap" },
  spelling_bee: { icon: "🐝", title: "Listen and spell" },
  true_false: { icon: "⚖️", title: "True or false?" },
  flashcards: { icon: "🗒️", title: "Flip the cards" },
  story_sequencing: { icon: "📚", title: "Put the story in order" },
  counting_game: { icon: "🔢", title: "Count them up" },
  simon_sequence: { icon: "🎵", title: "Repeat the pattern" },
  reaction_tap: { icon: "⚡", title: "Tap fast!" },
  rhyme_match: { icon: "🎤", title: "Find the rhyme" },
  letter_fill: { icon: "🔤", title: "Add the missing letters" },
  dialogue_choice: { icon: "💬", title: "Pick the best reply" },
  cause_effect: { icon: "➡️", title: "What happens next?" },
  analogy: { icon: "🧩", title: "Complete the pattern" },
  antonym_match: { icon: "↔️", title: "Find the opposite" },
  size_order: { icon: "📏", title: "Smallest to largest" },
  spot_the_difference: { icon: "👀", title: "Spot the different one" },
  clock_reading: { icon: "🕒", title: "What time is it?" },
  listen_catch: { icon: "🎧", title: "Listen and build it" },
  error_detective: { icon: "🕵️", title: "Find the mistake" },
  role_play: { icon: "🎭", title: "Have a conversation" },
  word_match: { icon: "🧩", title: "Match three and collect the words" },
};
