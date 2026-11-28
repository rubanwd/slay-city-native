import { Image, type ImageProps } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { alpha } from "@slay/tokens";

import { useReducedMotion } from "~/hooks/useReducedMotion";

/** One pass of the highlight across the placeholder. */
const SHIMMER_MS = 1100;
/** Fade from placeholder to picture once it has decoded. */
const FADE_MS = 180;

export interface SlayImageProps extends Pick<ImageProps, "contentFit" | "accessible" | "accessibilityLabel"> {
  source: ImageSourcePropType;
  /**
   * Identifies what the image shows. When it changes, the view is cleared to
   * the placeholder at once instead of holding the previous picture until the
   * new one arrives — set it whenever one mounted image steps through several
   * pictures (a deck of cards, a list of questions).
   */
  recyclingKey: string;
  /** Size, radius and margins. The placeholder takes the same box. */
  style?: StyleProp<ViewStyle>;
}

/**
 * Remote artwork with a loading state: a shimmering skeleton fills the box
 * until the picture has decoded, then the picture fades in over it. Without
 * one, `expo-image` keeps drawing the *previous* source while the next one
 * downloads, so the rest of the card changes a beat before its picture does.
 *
 * Reduce Motion stops the shimmer (design/SCN-56 G10) and drops the fade.
 */
export function SlayImage({ source, recyclingKey, style, contentFit = "cover", ...rest }: SlayImageProps) {
  const reduced = useReducedMotion();
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const loaded = loadedKey === recyclingKey;

  return (
    <View style={[styles.box, style]}>
      {loaded ? null : <Shimmer reduced={reduced} />}
      <Image
        source={source}
        recyclingKey={recyclingKey}
        contentFit={contentFit}
        cachePolicy="memory-disk"
        transition={reduced ? null : FADE_MS}
        onDisplay={() => setLoadedKey(recyclingKey)}
        onError={() => setLoadedKey(recyclingKey)}
        style={StyleSheet.absoluteFill}
        {...rest}
      />
    </View>
  );
}

function Shimmer({ reduced }: { reduced: boolean }) {
  const [width, setWidth] = useState(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduced || width === 0) return;
    sweep.value = 0;
    sweep.value = withRepeat(withTiming(1, { duration: SHIMMER_MS, easing: Easing.inOut(Easing.ease) }), -1);
    return () => cancelAnimation(sweep);
  }, [reduced, width, sweep]);

  const band = useAnimatedStyle(() => ({
    transform: [{ translateX: -width + sweep.value * width * 2 }],
  }));

  return (
    <View
      testID="slay-image-skeleton"
      style={[StyleSheet.absoluteFill, styles.skeleton]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {reduced ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, band]}>
          <LinearGradient
            colors={["transparent", alpha.white15, "transparent"]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: "hidden", backgroundColor: alpha.white5 },
  skeleton: { backgroundColor: alpha.white10 },
});
