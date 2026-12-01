import { useEffect, useState } from "react";
import { Image } from "expo-image";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import type { RewardMilestone } from "@slay/data";
import { alpha, artwork, colors, radii, withAlpha } from "@slay/tokens";

import { AppContainer } from "~/components/layout";
import { CoinIcon, SlayButton, SlayText, XpIcon } from "~/components/ui";
import { haptic } from "~/lib/haptics";
import { useGameMessages } from "~/lib/locale";
import { playSfx } from "~/lib/sfx";

import { HERO_IMAGE } from "./assets";
import { RewardRain } from "./RewardRain";
import { useRewardPop, useRewardRise, useWiggle } from "./useRewardMotion";

export interface RewardScreenProps {
  /** Coins this completion granted — what `complete_mission` returned. */
  coins: number;
  /** XP this completion granted — what `complete_mission` returned. */
  xp: number;
  /**
   * The mission had been completed before, so `complete_mission` granted
   * nothing (WP-3.7 AC4): the screen says so instead of showing rewards.
   */
  alreadyCompleted?: boolean;
  missionTitle: string;
  /** Names of the mission's tasks, for the recap line. */
  taskNames: string[];
  onContinue: () => void;
  locationName?: string | null;
  /** How many of the location's missions are done now, including this one. */
  missionsCompletedAtLocation?: number;
  totalMissionsAtLocation?: number;
  milestone?: RewardMilestone | null;
  clearedLevelName?: string | null;
  nextLevelName?: string | null;
  advancedToLevelName?: string | null;
}

/**
 * The colours a festive headline wears. The word itself is copy and lives in
 * `GameMessages.reward.praise`, in the same order — a theme is picked by index
 * so the palette and the word stay paired in every language.
 */
interface GreetingTheme {
  color: string;
  frame: string;
}

const GREETING_THEMES: GreetingTheme[] = [
  { color: colors.neonPink, frame: colors.purple },
  { color: colors.limeGreen, frame: colors.cyan },
  { color: colors.cyan, frame: colors.purple },
  { color: colors.neonOrange, frame: colors.neonPink },
  { color: colors.purple, frame: colors.neonOrange },
  { color: artwork.reward.gold, frame: colors.limeGreen },
  { color: colors.limeGreen, frame: colors.neonPink },
  { color: colors.neonPink, frame: colors.cyan },
];

/**
 * The last theme shown, so back-to-back reward screens never look the same.
 * Upstream keeps it in localStorage; for a phone, the running app is enough.
 */
let lastThemeIndex = -1;

function pickGreetingThemeIndex(): number {
  let index = Math.floor(Math.random() * GREETING_THEMES.length);
  while (GREETING_THEMES.length > 1 && index === lastThemeIndex) {
    index = Math.floor(Math.random() * GREETING_THEMES.length);
  }
  lastThemeIndex = index;
  return index;
}

/**
 * The one payoff moment of the loop: a round of applause and the reward
 * haptic, once, as the screen lands — upstream plays `playRewardApplauseSfx`
 * on mount and never re-fires it. A cleared district or level, which unlocks
 * new ground, gets the bigger `levelUnlock` pattern instead.
 */
function useCelebration(milestone: RewardMilestone | null) {
  const unlocked = milestone === "district" || milestone === "level";
  useEffect(() => {
    haptic(unlocked ? "levelUnlock" : "reward");
    playSfx("rewardApplause");
    // Once, on landing — a later prop change is not a second celebration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function Milestone({ title, children, style }: { title: string; children: string; style: object }) {
  return (
    <Animated.View style={[styles.milestone, style]} accessibilityLiveRegion="polite">
      <SlayText variant="bodyStrong" weight="900" color={colors.limeGreen} style={styles.upper}>
        {title}
      </SlayText>
      <SlayText variant="small" color={alpha.white70}>
        {children}
      </SlayText>
    </Animated.View>
  );
}

/**
 * Port of upstream's `RewardScreen.tsx`: the celebration after a mission —
 * a themed headline that pops and pulses, the mascot wiggling in its frame,
 * coin and XP cards, the mission recap, what this completion means for the
 * location, district or level, and Claim Reward back to the map.
 *
 * The amounts are whatever `complete_mission` returned (AC3); this screen
 * computes nothing. A replay — the database grants nothing a second time —
 * says so in place of the reward cards (AC4).
 */
export function RewardScreen({
  coins,
  xp,
  alreadyCompleted = false,
  missionTitle,
  taskNames,
  onContinue,
  locationName = null,
  missionsCompletedAtLocation = 0,
  totalMissionsAtLocation = 0,
  milestone = null,
  clearedLevelName = null,
  nextLevelName = null,
  advancedToLevelName = null,
}: RewardScreenProps) {
  const messages = useGameMessages();
  const t = messages.reward;
  const [themeIndex] = useState(pickGreetingThemeIndex);
  const theme = GREETING_THEMES[themeIndex];
  // The praise list and the palette are the same length and the same order.
  const praise = t.praise[themeIndex] ?? t.praise[0];
  useCelebration(milestone);

  const headline = useRewardPop(0, 500, true);
  const mascot = useRewardPop(100, 600);
  const wiggle = useWiggle();
  const cards = useRewardRise(250);
  const recap = useRewardRise(350);
  const tasks = useRewardRise(450);
  const progress = useRewardRise(500);
  const action = useRewardRise(550);

  return (
    <AppContainer>
      <RewardRain />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Animated.View style={headline}>
          <SlayText
            variant="display"
            weight="900"
            color={theme.color}
            accessibilityRole="header"
            style={[styles.headline, { textShadowColor: withAlpha(theme.color, 0.9) }]}
          >
            {praise}
          </SlayText>
        </Animated.View>

        <Animated.View
          style={[
            styles.frame,
            { borderColor: withAlpha(theme.color, 0.35), backgroundColor: withAlpha(theme.frame, 0.2) },
            mascot,
          ]}
        >
          <Animated.View style={wiggle}>
            <Image source={HERO_IMAGE} style={styles.hero} contentFit="contain" accessibilityLabel={t.mascotLabel} />
          </Animated.View>
        </Animated.View>

        {alreadyCompleted ? (
          <Animated.View style={[styles.replay, cards]} accessibilityLiveRegion="polite">
            <SlayText variant="bodyStrong" weight="900" style={styles.upper}>
              {t.alreadyCompleted}
            </SlayText>
            <SlayText variant="small" color={alpha.white70} style={styles.center}>
              {t.replayBody}
            </SlayText>
          </Animated.View>
        ) : (
          <Animated.View style={[styles.cards, cards]}>
            <View style={styles.card} accessible accessibilityLabel={t.coinsLabel(coins)}>
              <CoinIcon size={40} />
              <SlayText variant="h2" weight="900" color={artwork.coin.text}>
                +{coins}
              </SlayText>
              <SlayText variant="small" weight="700" color={alpha.white50} style={styles.upper}>
                {t.coins}
              </SlayText>
            </View>
            <View style={styles.card} accessible accessibilityLabel={t.xpLabel(xp)}>
              <XpIcon size={40} color={colors.cyan} />
              <SlayText variant="h2" weight="900" color={colors.cyan}>
                +{xp}
              </SlayText>
              <SlayText variant="small" weight="700" color={alpha.white50} style={styles.upper}>
                {t.xp}
              </SlayText>
            </View>
          </Animated.View>
        )}

        <Animated.View style={[styles.recap, recap]}>
          <SlayText variant="small" weight="700" color={alpha.white50} style={styles.upper}>
            {t.missionComplete}
          </SlayText>
          <SlayText variant="h3" weight="900" style={styles.center}>
            {missionTitle}
          </SlayText>
        </Animated.View>

        {taskNames.length > 0 ? (
          <Animated.View style={tasks}>
            <SlayText variant="body" color={alpha.white60} style={styles.center}>
              {taskNames.join(" · ")}
            </SlayText>
          </Animated.View>
        ) : null}

        {milestone === "level" ? (
          <Milestone title={t.levelClearedTitle(clearedLevelName ?? "")} style={progress}>
            {advancedToLevelName
              ? t.levelClearedAdvanced(clearedLevelName ?? "", advancedToLevelName)
              : nextLevelName
                ? t.levelClearedNext(clearedLevelName ?? "", nextLevelName)
                : t.levelClearedLast(clearedLevelName ?? "")}
          </Milestone>
        ) : milestone === "district" ? (
          <Milestone title={t.districtClearedTitle} style={progress}>
            {t.districtClearedBody}
          </Milestone>
        ) : milestone === "location" ? (
          <Milestone title={t.locationClearedTitle(locationName ?? "")} style={progress}>
            {t.locationClearedBody}
          </Milestone>
        ) : locationName && totalMissionsAtLocation > 0 ? (
          <Animated.View style={progress}>
            <SlayText variant="small" weight="700" color={alpha.white60} style={styles.center}>
              {t.missionsDoneAt(missionsCompletedAtLocation, totalMissionsAtLocation, locationName)}
            </SlayText>
          </Animated.View>
        ) : null}

        <Animated.View style={[styles.action, action]}>
          <SlayButton variant="green" size="lg" onPress={onContinue}>
            {alreadyCompleted ? t.backToMap : t.claim}
          </SlayButton>
        </Animated.View>
      </ScrollView>
    </AppContainer>
  );
}

const styles = StyleSheet.create({
  // Above the rain, as upstream's `z-10` content sits over its `z-0` drops.
  scroll: { flex: 1, zIndex: 1 },
  content: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 24, paddingVertical: 32 },
  center: { textAlign: "center" },
  upper: { textTransform: "uppercase", letterSpacing: 0.6, textAlign: "center" },
  headline: { textTransform: "uppercase", textAlign: "center", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 16 },
  frame: { borderRadius: radii.card, borderWidth: 2, padding: 12 },
  hero: { width: 200, height: 200 },
  cards: { flexDirection: "row", gap: 12, alignSelf: "stretch" },
  card: { flex: 1, alignItems: "center", gap: 6, borderRadius: radii.lg, backgroundColor: alpha.white5, paddingVertical: 20 },
  replay: {
    alignSelf: "stretch",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: alpha.white15,
    backgroundColor: alpha.white5,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  recap: { alignItems: "center", gap: 4 },
  milestone: {
    alignSelf: "stretch",
    gap: 4,
    borderRadius: radii.lg,
    borderWidth: 2,
    borderColor: colors.limeGreen,
    backgroundColor: withAlpha(colors.limeGreen, 0.1),
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  action: { alignSelf: "stretch" },
});
