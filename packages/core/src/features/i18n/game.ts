import type { FeedbackKind } from "@/features/feedback/feedback";
import type { MissionTaskType } from "@/features/mission/types";
import type { KnowledgeLevel } from "@/types";
import type { WardrobeCategory } from "@/features/wardrobe/categories";

import { enGame } from "./game/en";
import { ruGame } from "./game/ru";
import { ukGame } from "./game/uk";
import { DEFAULT_LOCALE, type Locale } from "./locales";

/**
 * Every string the **student game** puts on screen that {@link Messages} does
 * not already cover — the map, a mission run and all 34 task types, the
 * wardrobe, the reward screen, homework, the level test, and the loaders and
 * error cards they share.
 *
 * ## Why this lives beside `Messages` rather than inside it
 *
 * `messages.ts` and `messages/{en,uk,ru}.ts` are **tracked copies** of the web
 * repository (`packages/core/.upstream.json`, docs/SYNC.md): editing one here
 * is how the two copies stop being copies. The web app also scopes translation
 * differently — it ships the parent console plus the student's profile and tab
 * bar, and nothing else. This file is the native app's own surface, so it is a
 * new module rather than a local edit, and `npm run upstream:check` stays
 * green. If the web app ever translates its game too, this module is what moves
 * upstream, whole.
 *
 * ## What is *not* here, on purpose
 *
 * - **Mission content.** Words, sentences, questions, options, clues and
 *   example sentences come from the database in English. The English is the
 *   lesson (AGENTS.md § Language); only the chrome around it speaks the
 *   student's language.
 * - **Authored names.** District, location, mission, topic and wardrobe-item
 *   names are written once in the database and shown verbatim.
 * - **Knowledge-level names** (`Beginner`, `Elementary`, …). They are the
 *   ladder's own terminology and read the same in every language.
 *
 * Counts arrive as functions rather than templates with placeholders, so each
 * language puts the number where its grammar wants it and picks its own plural
 * form (see {@link file://./plural.ts}).
 */
export interface GameMessages {
  /** Words that appear on buttons across several screens. */
  common: {
    next: string;
    back: string;
    cancel: string;
    close: string;
    done: string;
    start: string;
    skip: string;
    /** A loader's retry, under an error message. */
    tryAgain: string;
    /** The in-game retry, on a task or a failed save — a louder button. */
    retry: string;
    check: string;
    clear: string;
    loading: string;
    somethingWrong: string;
    send: string;
    delete: string;
    settings: string;
  };

  /** The start-up loader and the route-level crash card. */
  boot: {
    loading: string;
    hissHint: string;
    drawingCity: string;
    crashTitle: string;
    crashBody: string;
    crashRetry: string;
    crashHome: string;
  };

  map: {
    loading: string;
    loadFailed: string;
    /** The HUD pill: "Lvl 3 · 1650 XP". */
    hud: (level: number, xp: number) => string;
    coins: (count: number) => string;
    districtCleared: string;
    /** Milestone banners shown on arrival from a reward screen. */
    bannerLevel: (levelName: string) => string;
    bannerLevelPlain: string;
    bannerDistrict: (districtName: string) => string;
    bannerDistrictFallback: string;
    bannerLocation: (locationName: string) => string;
    bannerLocationFallback: string;
    missionsOf: (completed: number, total: number) => string;
    earned: string;
    start: string;
    completed: string;
    comingSoon: string;
    restartLocation: string;
    restartTitle: (locationName: string) => string;
    restartBody: string;
    restartAction: string;
    replayTitle: (levelName: string) => string;
    replayBody: string;
    replayAction: string;
    levelClearedTitle: (levelName: string) => string;
    levelClearedNext: (nextLevelName: string) => string;
    levelClearedLast: string;
    replayLevel: string;
  };

  mission: {
    loading: string;
    loadFailed: string;
    unavailable: string;
    backToMap: string;
    back: string;
    exit: string;
    progress: string;
    howToPlay: string;
    next: string;
    finish: string;
    finishReview: string;
    skipTask: string;
    skipConfirm: string;
    skipAction: string;
    leaveConfirm: string;
    leaveAction: string;
    saving: string;
    noTasks: string;
    reviewOver: string;
    reviewBadge: string;
    reviewBadgeLabel: string;
    playAgain: string;
    nextMission: (title: string) => string;
    unsupportedTask: string;
  };

  /** Everything inside a task, including the banner above it. */
  task: {
    /** The banner headline — what this kind of game asks for. */
    goals: Record<MissionTaskType, string>;
    /** The how-to-play line, under the headline and behind the "i" button. */
    instructions: Record<MissionTaskType, string>;

    /** Shared verdicts. A task with its own praise overrides `correct`. */
    correct: string;
    wrongHighlighted: string;

    /** Sound warnings above a speaker button; `what` names what would be played. */
    soundMuted: (what: string) => string;
    soundLow: string;
    /** Volume is unknown and something has been played — a gentle nudge. */
    soundUnknown: string;
    play: (what: string) => string;
    playSlowly: (what: string) => string;
    theWord: string;
    theSentence: string;

    analogySuccess: string;
    analogyIsTo: string;
    antonymSuccess: string;
    antonymPrompt: string;
    bubblePopSuccess: string;
    categorySortSuccess: string;
    categorySortPutIn: (category: string) => string;
    categorySortEmpty: string;
    causeEffectSuccess: string;
    causeEffectIf: string;
    causeEffectThen: string;
    clockSuccess: string;
    clockFace: string;
    countingSuccess: string;
    countingFail: (count: number) => string;
    countingPrompt: (emoji: string) => string;
    crosswordAcross: string;
    crosswordDown: string;
    crosswordFail: string;
    crosswordSuccess: string;
    crosswordCell: (number: string, row: number, column: number) => string;
    dialogueSuccess: string;
    dialogueFail: string;
    emojiSuccess: (translation: string) => string;
    emojiSuccessPlain: string;
    emojiQuestion: string;
    emojiHint: string;
    errorDetectiveFind: string;
    errorDetectiveFix: string;
    errorDetectiveFixed: string;
    errorDetectiveLook: string;
    errorDetectiveFine: string;
    errorDetectiveLabel: string;
    errorDetectivePlaceholder: string;
    errorDetectiveFail: string;
    errorDetectiveSuccessWord: string;
    errorDetectiveSuccess: string;
    fillBlankLabel: string;
    fillBlankPlaceholder: string;
    fillBlankFail: (word: string) => string;
    flashcardFlip: string;
    flashcardAnswer: string;
    flashcardNext: string;
    flashcardShowAnswer: (front: string) => string;
    flashcardShowFront: (back: string) => string;
    hangmanClue: string;
    hangmanWord: (spelled: string) => string;
    hangmanFound: (found: number, toFind: number) => string;
    hangmanHit: (letter: string, hits: number, found: number, toFind: number) => string;
    hangmanMiss: (letter: string) => string;
    hangmanSuccess: string;
    hangmanLost: string;
    letterFillHint: string;
    letterFillPlace: (letter: string) => string;
    letterFillSuccess: string;
    letterFillFail: string;
    listenCatchHint: (sentence: string) => string;
    /** Speech is unavailable, so the sentence is shown to read instead. */
    listenCatchSilent: (sentence: string) => string;
    listenCatchFail: string;
    listenCatchEmpty: string;
    listenCatchSuccess: string;
    listenCatchSuccessAlt: string;
    matchingPicture: (index: number) => string;
    memoryPicture: (index: number) => string;
    memoryCard: (index: number) => string;
    memorySuccess: string;
    oddOneOutSuccess: string;
    oddOneOutFail: string;
    quizSuccess: string;
    reactionSuccess: string;
    reactionLeft: (seconds: number) => string;
    reactionTimeUp: string;
    rhymeSuccess: string;
    rolePlayYourReplies: string;
    rolePlayRetry: string;
    rolePlaySuccess: string;
    rolePlaySuccessAlt: string;
    rolePlayHear: (line: string) => string;
    sentenceBuilderEmpty: string;
    sentenceBuilderSuccess: string;
    simonWatch: string;
    simonYourTurn: (step: number, total: number) => string;
    simonFail: string;
    simonSuccess: string;
    simonWatchAgain: string;
    sizeOrderEmpty: string;
    sizeOrderSuccess: string;
    snakeNextLetter: (letter: string) => string;
    /** Spoken in place of a letter once every one has been eaten. */
    snakeNoLetter: string;
    snakeBoard: string;
    snakeBoardHint: string;
    snakeReady: string;
    snakeIntro: string;
    snakeStart: string;
    snakePaused: string;
    snakeResume: string;
    snakeOver: string;
    snakeCleared: string;
    spellingBeeLabel: string;
    spellingBeePlaceholder: string;
    spellingBeeAgain: string;
    spellingBeeSuccess: (translation: string) => string;
    spellingBeeFail: (word: string) => string;
    spotDifferenceSuccess: string;
    storyMoveUp: string;
    storyMoveDown: string;
    storyCheck: string;
    storySuccess: string;
    storyFail: string;
    trueLabel: string;
    falseLabel: string;
    trueFalseFail: (isTrue: boolean) => string;
    wordScrambleRemove: (char: string) => string;
    wordScramblePlace: (char: string) => string;
    wordScrambleSuccess: string;
    wordSearchCell: (letter: string, row: number, column: number) => string;
    wordSearchFound: (word: string) => string;
    wordSearchSuccess: string;
    wordSearchProgress: (actionLabel: string, found: number, total: number) => string;
    remove: (what: string) => string;

    wordMatchCollect: string;
    wordMatchMoves: string;
    wordMatchHearWord: string;
    wordMatchBoard: string;
    wordMatchBoardHint: string;
    wordMatchCombo: (streak: number) => string;
    wordMatchShuffle: string;
    wordMatchWon: string;
    wordMatchOutOfMoves: string;
    wordMatchKeepGoing: string;
    wordMatchExtraMoves: (moves: number) => string;
  };

  wardrobe: {
    title: string;
    loading: string;
    loadFailed: string;
    yourLook: string;
    mascot: string;
    empty: string;
    categories: Record<WardrobeCategory, string>;
    equip: string;
    unequip: string;
    on: string;
    lockedAt: (level: number) => string;
    wear: (itemName: string) => string;
    takeOff: (itemName: string) => string;
    buy: (itemName: string, cost: number) => string;
    lockedLabel: (itemName: string, level: number) => string;
    coins: (count: number) => string;
  };

  reward: {
    loading: string;
    loadFailed: string;
    unavailable: string;
    backToMap: string;
    /** The rotating shout above the reward — one is picked per mission. */
    praise: readonly string[];
    missionComplete: string;
    mascotLabel: string;
    alreadyCompleted: string;
    replayBody: string;
    coins: string;
    xp: string;
    coinsLabel: (count: number) => string;
    xpLabel: (amount: number) => string;
    claim: string;
    levelClearedTitle: (levelName: string) => string;
    levelClearedNext: (levelName: string, nextLevelName: string) => string;
    levelClearedAdvanced: (levelName: string, nextLevelName: string) => string;
    levelClearedLast: (levelName: string) => string;
    districtClearedTitle: string;
    districtClearedBody: string;
    locationClearedTitle: (locationName: string) => string;
    locationClearedBody: string;
    /** The in-between case: more missions left at this stop. */
    missionsDoneAt: (completed: number, total: number, locationName: string) => string;
    modalTitle: string;
    modalClose: string;
    modalContinue: string;
  };

  homework: {
    title: string;
    subtitle: string;
    empty: string;
    loading: string;
    loadFailed: string;
    loadingTopic: string;
    loadTopicFailed: string;
    topicUnavailable: string;
    backToHomework: string;
    /** The breadcrumb at the top of a topic. */
    backLink: string;
    backToTopic: string;
    byTeacher: (teacherName: string) => string;
    /** The a11y summary of a topic card: title, author, status, unread. */
    topicCardLabel: (title: string, teacherName: string, status: string, unread: number) => string;
    moduleCardLabel: (title: string, subtitle: string, passed: boolean) => string;
    /** A module's subtitle: so many words (or rules) plus the test. */
    wordsPlusTest: (count: number) => string;
    rulesPlusTest: (count: number) => string;
    exit: string;
    nothingToStudy: string;
    nothingYet: string;
    completed: string;
    passedOf: (passed: number, total: number) => string;
    review: string;
    continue: string;
    start: string;
    passed: string;
    unread: (count: number) => string;
    words: (count: number) => string;
    rules: (count: number) => string;
    learnWords: string;
    learnGrammar: string;
    listen: string;
    listenTo: (word: string) => string;
    example: string;
    wordOf: (index: number, total: number) => string;
    ruleOf: (index: number, total: number) => string;
    wordTest: string;
    grammarTest: string;
    /** "12 words to study, then a 6-task test." */
    introWords: (cards: number, tasks: number) => string;
    introRules: (cards: number, tasks: number) => string;
    passedWords: string;
    passedGrammar: string;
    wordsPassed: string;
    wordsPassedBody: string;
    grammarPassed: string;
    grammarPassedBody: string;
    startTest: string;
    finish: string;
    studyAgain: string;
    saving: string;
    earnedXp: (xp: number) => string;
    earnedXpLabel: (xp: number) => string;
    qaTitle: string;
    qaHint: string;
    chatEmpty: string;
    chatShowEarlier: (hidden: number) => string;
    chatYou: string;
    chatTeacher: string;
    chatPlaceholder: string;
    chatLabel: string;
    chatLongPress: string;
    chatMessageLabel: (author: string, body: string) => string;
    chatDeleteConfirm: string;
    chatTooLong: (max: number) => string;
  };

  placement: {
    loading: string;
    loadFailed: string;
    backToProfile: string;
    notReadyTitle: string;
    notReadyBody: string;
    introTitle: string;
    introCount: (total: number) => string;
    introPick: string;
    introDontKnow: string;
    introFinish: string;
    startTest: string;
    finishNow: string;
    progress: (index: number, total: number) => string;
    answers: string;
    dontKnow: string;
    checking: string;
    answered: (count: number) => string;
    /** Spoken for the "___" gap in a prompt. */
    blank: string;
    backToProfileLink: string;
    resultTitle: string;
    score: (correct: number, total: number) => string;
    answersRight: (correct: number, total: number, percent: number) => string;
    passedAt: (percent: number) => string;
    /** The recommended level has no content yet, so the map starts lower. */
    noDistrictsYet: (recommendedLevel: string, startLevel: string) => string;
    goToMap: string;
    play: (levelName: string) => string;
    takeAgain: string;
    mascotLabel: string;
  };

  /** The parent console's loaders — its screens come from `Messages`. */
  parent: {
    dashboardFailed: string;
    mapFailed: string;
    profileFailed: string;
  };

  profile: {
    loading: string;
    loadFailed: string;
    hapticsTitle: string;
    hapticsHint: string;
    levelPickerTitle: string;
    /**
     * What each rung of the ladder teaches. The level *names* are never
     * translated — they are the ladder's own terminology — but the one-line
     * description under each is copy.
     */
    levelDescriptions: Record<KnowledgeLevel, string>;
    logOut: string;
    streak: (count: number) => string;
    streakHint: (count: number) => string;
  };

  auth: {
    signingIn: string;
    accountLoadFailed: string;
    logOut: string;
    loggingOut: string;
    /**
     * A screen's headline, split in two: `lead` in white, `accent` in pink.
     * Each language chooses its own split — English breaks a two-word title,
     * the others put the whole noun in the accent.
     */
    titleLogIn: { lead: string; accent: string };
    titleSignUp: { lead: string; accent: string };
    titleReset: { lead: string; accent: string };
    titleNewPassword: { lead: string; accent: string };
    logInCta: string;
    newHere: string;
    createAccount: string;
    createAccountCta: string;
    haveAccount: string;
    logInLink: string;
    email: string;
    password: string;
    confirmPassword: string;
    forgotPassword: string;
    iAm: string;
    roleStudent: string;
    roleParent: string;
    studentEmail: string;
    studentEmailHint: string;
    studentEmailPlaceholder: string;
    resetBody: string;
    sendResetLink: string;
    rememberedIt: string;
    newPassword: string;
    updatePassword: string;
    googleSignUp: string;
    googleContinue: string;
    appleNoToken: string;
    linkExpired: string;
    backToLogin: string;
    adminBadge: string;
    adminTitle: string;
    adminBody: string;
  };

  onboarding: {
    /** Split like the auth titles: `lead` white, `accent` pink. */
    title: { lead: string; accent: string };
    username: string;
    usernamePlaceholder: string;
    age: string;
    level: string;
    noLevels: string;
    enterCity: string;
    notYou: string;
    signingOut: string;
    loadingLevels: string;
  };

  feedback: {
    open: string;
    /** The two chips at the top of the report sheet. */
    kinds: Record<FeedbackKind, string>;
    close: string;
    title: string;
    reportType: string;
    bugPlaceholder: string;
    ideaPlaceholder: string;
    whatHappened: string;
    sent: string;
    sentBody: string;
    send: string;
    /** The field label above the thumbnails. */
    screenshotsLabel: (max: number) => string;
    addScreenshot: string;
    uploading: string;
    add: string;
    screenshot: (index: number) => string;
    removeScreenshot: (index: number) => string;
    tooManyImages: (max: number) => string;
    uploadFailed: string;
    photoPermission: string;
    openSettings: string;
  };
}

const GAME_MESSAGES: Record<Locale, GameMessages> = { en: enGame, uk: ukGame, ru: ruGame };

/**
 * The student game's dictionary for a locale, falling back to the language the
 * game is authored in when a code we do not speak reaches here.
 */
export function getGameMessages(locale: Locale): GameMessages {
  return GAME_MESSAGES[locale] ?? GAME_MESSAGES[DEFAULT_LOCALE];
}
