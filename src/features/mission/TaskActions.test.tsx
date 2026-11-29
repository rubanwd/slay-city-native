import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { describe, expect, it, vi } from "vitest";

import { TaskActions, TaskActionsHost, TaskActionsProvider } from "./TaskActions";

function Counter({ onDone }: { onDone: (n: number) => void }) {
  const [count, setCount] = useState(0);
  return (
    <View testID="task">
      <Pressable accessibilityRole="button" onPress={() => setCount((c) => c + 1)}>
        <Text>Add</Text>
      </Pressable>
      <TaskActions>
        <Pressable accessibilityRole="button" onPress={() => onDone(count)}>
          <Text>Done {count}</Text>
        </Pressable>
      </TaskActions>
    </View>
  );
}

describe("TaskActions", () => {
  it("draws in place when no host is around", () => {
    render(<Counter onDone={vi.fn()} />);
    expect(screen.getByTestId("task").textContent).toContain("Done 0");
  });

  it("draws in the host, outside the task, and keeps its latest handler", () => {
    const onDone = vi.fn();
    render(
      <TaskActionsProvider>
        <Counter onDone={onDone} />
        <View testID="footer">
          <TaskActionsHost />
        </View>
      </TaskActionsProvider>,
    );

    expect(screen.getByTestId("task").textContent).not.toContain("Done");
    expect(screen.getByTestId("footer").textContent).toContain("Done 0");

    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: "Done 1" }));
    expect(onDone).toHaveBeenCalledWith(1);
  });

  it("empties the host when the task goes away", () => {
    const { rerender } = render(
      <TaskActionsProvider>
        <Counter onDone={vi.fn()} />
        <View testID="footer">
          <TaskActionsHost />
        </View>
      </TaskActionsProvider>,
    );
    rerender(
      <TaskActionsProvider>
        <View testID="footer">
          <TaskActionsHost />
        </View>
      </TaskActionsProvider>,
    );
    expect(screen.getByTestId("footer").textContent).toBe("");
  });
});
