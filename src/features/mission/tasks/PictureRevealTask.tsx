import { useState } from "react";
import { Image } from "expo-image";
import { Platform, StyleSheet, View } from "react-native";

import type { PictureRevealContent } from "@slay/core";
import { alpha, radii } from "@slay/tokens";

import { SlayButton, SlayText } from "~/components/ui";
import { imageSource } from "~/lib/imageSource";

import type { TaskProps } from "../taskContract";
import { ChoiceTask } from "./ChoiceTask";
import { TaskPrompt } from "./TaskText";

/**
 * The blur at each hint step. Upstream's CSS steps are 20/12/6px, but
 * `blurRadius` means a different thing on each platform: iOS halves it, while
 * Android downsamples the picture 4× before blurring, so 20 there leaves a
 * smear nobody can name. Android gets gentler steps that read about as blurry
 * as iOS does — hard to be sure at first, easy by the last hint.
 */
const BLUR_STAGES = Platform.OS === "android" ? [10, 5, 2] : [20, 12, 6];
const MAX_HINT_STAGE = BLUR_STAGES.length - 1;
/** Edge of the square picture frame. */
const FRAME_SIZE = 240;

/**
 * Port of upstream's `PictureRevealTask`: a blurred picture sharpens with each
 * "Reveal more". The student can guess at any point; answering shows it whole.
 */
export function PictureRevealTask({ content, onComplete, actionLabel }: TaskProps<PictureRevealContent>) {
  const { prompt, imageUrl, options, correctIndex } = content;
  const [stage, setStage] = useState(0);
  const image = imageSource(imageUrl);

  return (
    <ChoiceTask
      layout="list"
      options={options}
      correctIndex={correctIndex}
      successText="Sharp eyes! 🎉"
      onComplete={onComplete}
      actionLabel={actionLabel}
      header={(answered) => (
        <View style={styles.header}>
          <TaskPrompt>{prompt}</TaskPrompt>
          <View style={styles.frame}>
            {image ? (
              <Image
                source={image}
                blurRadius={answered ? 0 : BLUR_STAGES[stage]}
                style={styles.image}
                contentFit="cover"
                accessible={false}
              />
            ) : null}
          </View>
          {!answered && stage < MAX_HINT_STAGE ? (
            <View style={styles.reveal}>
              <SlayButton
                variant="ghost"
                size="md"
                accessibilityLabel="Reveal more"
                iconLeft={<SlayText variant="bodyStrong">🔍</SlayText>}
                onPress={() => setStage((s) => Math.min(MAX_HINT_STAGE, s + 1))}
              >
                Reveal more
              </SlayButton>
              <SlayText variant="small" color={alpha.white50}>
                {MAX_HINT_STAGE - stage === 1 ? "1 hint left" : `${MAX_HINT_STAGE - stage} hints left`}
              </SlayText>
            </View>
          ) : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 24,
  },
  frame: {
    alignSelf: "center",
    width: FRAME_SIZE,
    height: FRAME_SIZE,
    borderRadius: radii.lg,
    overflow: "hidden",
    backgroundColor: alpha.white5,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  reveal: {
    alignItems: "center",
    gap: 6,
  },
});
