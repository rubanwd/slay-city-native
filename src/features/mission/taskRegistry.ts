import {
  parseAnalogyContent,
  parseAntonymMatchContent,
  parseBubblePopContent,
  parseCategorySortContent,
  parseCauseEffectContent,
  parseClockReadingContent,
  parseCountingGameContent,
  parseCrosswordContent,
  parseDialogueChoiceContent,
  parseEmojiDecodeContent,
  parseErrorDetectiveContent,
  parseFillBlankContent,
  parseFlashcardsContent,
  parseHangmanContent,
  parseLetterFillContent,
  parseListenCatchContent,
  parseMatchingContent,
  parseMemoryCardsContent,
  parseOddOneOutContent,
  parseQuizContent,
  parseReactionTapContent,
  parseRhymeMatchContent,
  parseRolePlayContent,
  parseSentenceBuilderContent,
  parseSimonSequenceContent,
  parseSizeOrderContent,
  parseSnakeGameContent,
  parseSpellingBeeContent,
  parseSpotTheDifferenceContent,
  parseStorySequencingContent,
  parseTrueFalseContent,
  parseVocabularyContent,
  parseWordMatchContent,
  parseWordScrambleContent,
  parseWordSearchContent,
  type MissionTaskType,
} from "@slay/core";

import { defineTask, type TaskRenderer } from "./taskContract";
import { AnalogyTask } from "./tasks/AnalogyTask";
import { AntonymMatchTask } from "./tasks/AntonymMatchTask";
import { BubblePopTask } from "./tasks/BubblePopTask";
import { CategorySortTask } from "./tasks/CategorySortTask";
import { CauseEffectTask } from "./tasks/CauseEffectTask";
import { ClockReadingTask } from "./tasks/ClockReadingTask";
import { CountingGameTask } from "./tasks/CountingGameTask";
import { CrosswordTask } from "./tasks/CrosswordTask";
import { DialogueChoiceTask } from "./tasks/DialogueChoiceTask";
import { EmojiDecodeTask } from "./tasks/EmojiDecodeTask";
import { ErrorDetectiveTask } from "./tasks/ErrorDetectiveTask";
import { FillBlankTask } from "./tasks/FillBlankTask";
import { FlashcardsTask } from "./tasks/FlashcardsTask";
import { HangmanTask } from "./tasks/HangmanTask";
import { LetterFillTask } from "./tasks/LetterFillTask";
import { ListenCatchTask } from "./tasks/ListenCatchTask";
import { MatchingTask } from "./tasks/MatchingTask";
import { MemoryCardsTask } from "./tasks/MemoryCardsTask";
import { OddOneOutTask } from "./tasks/OddOneOutTask";
import { QuizTask } from "./tasks/QuizTask";
import { ReactionTapTask } from "./tasks/ReactionTapTask";
import { RhymeMatchTask } from "./tasks/RhymeMatchTask";
import { RolePlayTask } from "./tasks/RolePlayTask";
import { SentenceBuilderTask } from "./tasks/SentenceBuilderTask";
import { SimonSequenceTask } from "./tasks/SimonSequenceTask";
import { SizeOrderTask } from "./tasks/SizeOrderTask";
import { SnakeGameTask } from "./tasks/SnakeGameTask";
import { SpellingBeeTask } from "./tasks/SpellingBeeTask";
import { SpotTheDifferenceTask } from "./tasks/SpotTheDifferenceTask";
import { StorySequencingTask } from "./tasks/StorySequencingTask";
import { TrueFalseTask } from "./tasks/TrueFalseTask";
import { VocabularyTask } from "./tasks/VocabularyTask";
import { WordMatchTask } from "./tasks/WordMatchTask";
import { WordScrambleTask } from "./tasks/WordScrambleTask";
import { WordSearchTask } from "./tasks/WordSearchTask";

/**
 * Every task type the app can play, keyed by `mission_task_type`. A type that
 * is missing here plays as upstream's "not available yet — skip ahead" card,
 * so a mission is never blocked by a task that hasn't been ported.
 *
 * All 32 types are here as of WP-3.6, plus the three language-practice types
 * (listen_catch, error_detective, role_play) and the word_match board; a type the database gains later adds one
 * line: `type: defineTask(parseTypeContent, TypeTask)`.
 */
export const TASKS: Partial<Record<MissionTaskType, TaskRenderer>> = {
  analogy: defineTask(parseAnalogyContent, AnalogyTask),
  antonym_match: defineTask(parseAntonymMatchContent, AntonymMatchTask),
  bubble_pop: defineTask(parseBubblePopContent, BubblePopTask),
  category_sort: defineTask(parseCategorySortContent, CategorySortTask),
  cause_effect: defineTask(parseCauseEffectContent, CauseEffectTask),
  clock_reading: defineTask(parseClockReadingContent, ClockReadingTask),
  counting_game: defineTask(parseCountingGameContent, CountingGameTask),
  crossword: defineTask(parseCrosswordContent, CrosswordTask),
  dialogue_choice: defineTask(parseDialogueChoiceContent, DialogueChoiceTask),
  emoji_decode: defineTask(parseEmojiDecodeContent, EmojiDecodeTask),
  error_detective: defineTask(parseErrorDetectiveContent, ErrorDetectiveTask),
  fill_blank: defineTask(parseFillBlankContent, FillBlankTask),
  flashcards: defineTask(parseFlashcardsContent, FlashcardsTask),
  hangman: defineTask(parseHangmanContent, HangmanTask),
  letter_fill: defineTask(parseLetterFillContent, LetterFillTask),
  listen_catch: defineTask(parseListenCatchContent, ListenCatchTask),
  matching: defineTask(parseMatchingContent, MatchingTask),
  memory_cards: defineTask(parseMemoryCardsContent, MemoryCardsTask),
  odd_one_out: defineTask(parseOddOneOutContent, OddOneOutTask),
  quiz: defineTask(parseQuizContent, QuizTask),
  reaction_tap: defineTask(parseReactionTapContent, ReactionTapTask),
  rhyme_match: defineTask(parseRhymeMatchContent, RhymeMatchTask),
  role_play: defineTask(parseRolePlayContent, RolePlayTask),
  sentence_builder: defineTask(parseSentenceBuilderContent, SentenceBuilderTask),
  simon_sequence: defineTask(parseSimonSequenceContent, SimonSequenceTask),
  size_order: defineTask(parseSizeOrderContent, SizeOrderTask),
  snake_game: defineTask(parseSnakeGameContent, SnakeGameTask),
  spelling_bee: defineTask(parseSpellingBeeContent, SpellingBeeTask),
  spot_the_difference: defineTask(parseSpotTheDifferenceContent, SpotTheDifferenceTask),
  story_sequencing: defineTask(parseStorySequencingContent, StorySequencingTask),
  true_false: defineTask(parseTrueFalseContent, TrueFalseTask),
  vocabulary: defineTask(parseVocabularyContent, VocabularyTask),
  word_match: defineTask(parseWordMatchContent, WordMatchTask),
  word_scramble: defineTask(parseWordScrambleContent, WordScrambleTask),
  word_search: defineTask(parseWordSearchContent, WordSearchTask),
};
