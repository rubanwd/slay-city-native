import type { MissionTaskType, MissionTaskViewModel } from "@slay/core";
import type { Json } from "@slay/core/types";

/**
 * Made-up content for one task of each type the app plays, in the database's
 * own JSON shape — for `/dev/mission`, which runs them with no backend.
 * Add a row when a task type is ported.
 */
const CONTENT: [MissionTaskType, Json][] = [
  [
    "word_match",
    {
      prompt: "Match the pictures and collect the words!",
      words: [
        { word: "Doctor", translation: "лікар", emoji: "🩺" },
        { word: "Nurse", translation: "медсестра", emoji: "💉" },
        { word: "Teacher", translation: "вчитель", emoji: "🧑‍🏫" },
        { word: "Driver", translation: "водій", emoji: "🚌" },
        { word: "Cook", translation: "кухар", emoji: "🧑‍🍳" },
      ],
    },
  ],
  [
    "word_match",
    {
      prompt: "Find the English words for the goals!",
      goalMode: "translation",
      words: [
        { word: "Hello", translation: "привіт" },
        { word: "Goodbye", translation: "до побачення" },
        { word: "Friend", translation: "друг" },
        { word: "Please", translation: "будь ласка" },
      ],
      perTarget: 4,
      moves: 6,
    },
  ],
  [
    "listen_catch",
    { sentence: "Can I have a glass of water, please?", distractors: ["cup", "milk"], translation: "Можна мені склянку води, будь ласка?" },
  ],
  [
    "error_detective",
    {
      sentence: "She don't like apples.",
      errorIndex: 1,
      correction: "doesn't",
      options: ["doesn't", "isn't", "not"],
      explanation: "With he, she or it we say doesn't, not don't.",
      translation: "Вона не любить яблука.",
    },
  ],
  ["error_detective", { sentence: "Yesterday I goed to the park.", errorWord: "goed", correction: "went" }],
  [
    "role_play",
    {
      prompt: "Order a drink at the café",
      scene: "At the café",
      character: "Barista",
      characterEmoji: "🧑‍🍳",
      nodes: [
        {
          id: "hello",
          line: "Hi there! What can I get you?",
          translation: "Привіт! Що вам подати?",
          replies: [
            { text: "Can I have a hot chocolate, please?", next: "size" },
            { text: "Give me chocolate.", ok: false, feedback: "Hmm, that sounds a bit rude. Try asking politely!" },
            { text: "I am fine, thank you.", ok: false, feedback: "I'm glad! But what would you like to drink?" },
          ],
        },
        {
          id: "size",
          line: "Sure! Small or large?",
          translation: "Звісно! Маленький чи великий?",
          replies: [
            { text: "Large, please.", next: "bye" },
            { text: "Small, please.", next: "bye" },
            { text: "Yes, please.", ok: false, feedback: "Sorry — small or large?" },
          ],
        },
        { id: "bye", line: "Here you are. Have a nice day!", translation: "Тримайте. Гарного дня!" },
      ],
    },
  ],
  ["vocabulary", { word: "Apple", translation: "Яблуко", exampleSentence: "I eat an apple every day." }],
  ["quiz", { question: "Which one is a fruit?", options: ["Apple", "Chair", "Shoe"], correctIndex: 0 }],
  ["true_false", { statement: "Fish can swim.", isTrue: true }],
  ["analogy", { wordA: "Hot", wordB: "Cold", wordC: "Up", options: ["Down", "Left", "High", "Fast"], correctIndex: 0 }],
  ["antonym_match", { word: "Big", options: ["Huge", "Small", "Tall", "Wide"], correctIndex: 1 }],
  ["rhyme_match", { targetWord: "Cat", options: ["Hat", "Dog", "Cup", "Sun"], correctIndex: 0 }],
  ["odd_one_out", { words: ["Cat", "Dog", "Car", "Cow"], oddIndex: 2 }],
  ["cause_effect", { cause: "It starts to rain.", options: ["The ground gets wet.", "The sun gets hotter.", "Fish fly."], correctIndex: 0 }],
  [
    "dialogue_choice",
    { prompt: "Hi! How are you?", speaker: "Mia", options: ["I'm fine, thanks!", "Blue.", "At five."], correctIndex: 0, translation: "Привіт! Як справи?" },
  ],
  ["emoji_decode", { emojis: "☀️🌻", options: ["Sunflower", "Moonlight", "Rainbow"], correctIndex: 0 }],
  ["counting_game", { emoji: "🍎", count: 5, options: [3, 4, 5, 6] }],
  ["clock_reading", { hour: 3, minute: 30, options: ["3:30", "6:15", "12:00", "9:45"], correctIndex: 0 }],
  ["spot_the_difference", { emoji: "🐱", oddEmoji: "🐶", gridSize: 16, oddIndex: 9 }],
  ["matching", { prompt: "Match the words", pairs: [{ word: "Cat", match: "Кіт" }, { word: "Dog", match: "Пес" }, { word: "Bird", match: "Птах" }] }],
  ["sentence_builder", { words: ["I", "like", "green", "apples"], translation: "Я люблю зелені яблука" }],
  ["size_order", { items: ["Ant", "Cat", "Horse", "Whale"] }],
  ["word_scramble", { word: "APPLE", translation: "яблуко", hint: "A red or green fruit" }],
  ["letter_fill", { word: "BREAD", translation: "хліб" }],
  [
    "category_sort",
    {
      categories: ["Fruit", "Animals"],
      items: [
        { text: "Apple", categoryIndex: 0 },
        { text: "Cat", categoryIndex: 1 },
        { text: "Banana", categoryIndex: 0 },
        { text: "Dog", categoryIndex: 1 },
      ],
    },
  ],
  ["story_sequencing", { steps: [{ text: "Wake up" }, { text: "Brush your teeth" }, { text: "Eat breakfast" }, { text: "Go to school" }] }],
  ["flashcards", { cards: [{ front: "Apple", back: "Яблуко" }, { front: "Bread", back: "Хліб" }] }],
  [
    "memory_cards",
    { pairs: [{ word: "Cat", match: "Кіт" }, { word: "Dog", match: "Пес" }, { word: "Sun", match: "Сонце" }, { word: "Moon", match: "Місяць" }] },
  ],
  ["bubble_pop", { prompt: "Pop the fruits", correct: ["Apple", "Pear", "Plum"], distractors: ["Chair", "Bus", "Shoe"] }],
  ["reaction_tap", { prompt: "Tap every animal!", correct: ["Cat", "Dog", "Fox"], distractors: ["Cup", "Pen", "Hat"], roundSeconds: 20 }],
  ["simon_sequence", { colors: ["Red", "Blue", "Green", "Purple"], sequence: [0, 2, 1, 3] }],
  ["hangman", { word: "BREAD", hint: "You make toast from it", translation: "хліб" }],
  ["spelling_bee", { word: "bread", translation: "хліб" }],
  ["fill_blank", { sentence: "I ___ to school every day.", answer: "go", translation: "Я ходжу до школи щодня." }],
  ["fill_blank", { sentence: "The cat is ___ the box.", answer: "in", options: ["in", "on", "at", "of"] }],
  [
    "crossword",
    {
      entries: [
        { answer: "CAT", clue: "It says meow", row: 0, col: 0, direction: "across" },
        { answer: "CUP", clue: "You drink tea from it", row: 0, col: 0, direction: "down" },
        { answer: "TEA", clue: "A hot drink", row: 0, col: 2, direction: "down" },
      ],
    },
  ],
  ["word_search", { prompt: "Find the animals", words: ["CAT", "DOG", "FOX", "OWL"] }],
  ["snake_game", { word: "CAT", translation: "кіт" }],
  // Malformed content — shows the skip card a broken task gets.
  ["quiz", { question: "No options" }],
];

export const DEV_MISSION_TASKS: MissionTaskViewModel[] = CONTENT.map(([taskType, content], orderIndex) => ({
  id: `${taskType}-${orderIndex}`,
  taskType,
  orderIndex,
  content,
}));
