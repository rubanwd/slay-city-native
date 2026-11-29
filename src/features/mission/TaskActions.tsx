import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";

/**
 * A task's action buttons — "Next", "Finish Mission", "Try again" — pinned to
 * the bottom of the mission screen instead of scrolled with the task. On a
 * small phone a task's content runs past the fold, and a button the student
 * has to find by scrolling reads as "the game is stuck".
 *
 * A task wraps its buttons in `<TaskActions>`; `MissionScreen` renders a
 * `<TaskActionsHost>` below its scroll view, and the buttons draw there. With
 * no host around (a task rendered on its own, as in the tests) they draw in
 * place, at the end of the task, as before.
 *
 * One `<TaskActions>` per task: the last one rendered owns the slot.
 */

interface Slot {
  get: () => ReactNode;
  set: (node: ReactNode) => void;
  subscribe: (listener: () => void) => () => void;
}

function createSlot(): Slot {
  let node: ReactNode = null;
  const listeners = new Set<() => void>();
  return {
    get: () => node,
    set: (next) => {
      node = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const SlotContext = createContext<Slot | null>(null);

/**
 * Provides the slot. The slot is a tiny store rather than state on the screen,
 * so a task handing over its buttons re-renders only the host — never the
 * task itself, which would hand them over again.
 */
export function TaskActionsProvider({ children }: { children: ReactNode }) {
  const [slot] = useState(createSlot);
  return <SlotContext.Provider value={slot}>{children}</SlotContext.Provider>;
}

/** Where the current task's buttons draw. Renders nothing while the task has none. */
export function TaskActionsHost() {
  const slot = useContext(SlotContext);
  const node = useSyncExternalStore(
    slot?.subscribe ?? noopSubscribe,
    slot?.get ?? getNull,
    slot?.get ?? getNull,
  );
  if (node === null || node === undefined || node === false) return null;
  return <View style={styles.host}>{node}</View>;
}

/** Wrap a task's bottom buttons in this. */
export function TaskActions({ children }: { children: ReactNode }) {
  const slot = useContext(SlotContext);

  // Hand the latest buttons (and their latest handlers) over on every render.
  useLayoutEffect(() => {
    slot?.set(children);
  });
  // ...and take them back when the task goes, so the next task starts clean.
  useLayoutEffect(() => () => slot?.set(null), [slot]);

  if (slot) return null;
  return <View style={styles.inline}>{children}</View>;
}

const noopSubscribe = () => () => {};
const getNull = () => null;

const styles = StyleSheet.create({
  host: {
    alignSelf: "stretch",
    gap: 12,
  },
  inline: {
    alignSelf: "stretch",
    gap: 12,
  },
});
