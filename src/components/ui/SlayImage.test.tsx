import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

/* Captures the latest `onDisplay` so a test can say "the picture has decoded". */
const displayed: { current: (() => void) | null } = { current: null };

vi.mock("expo-image", async () => {
  const { View } = await import("react-native");
  return {
    Image: ({ onDisplay, recyclingKey }: { onDisplay?: () => void; recyclingKey?: string }) => {
      displayed.current = onDisplay ?? null;
      return <View testID={`picture-${recyclingKey}`} />;
    },
  };
});

const { SlayImage } = await import("./SlayImage");

const source = { uri: "https://cdn.example/doctor.webp" };

describe("SlayImage", () => {
  it("shows the skeleton until the picture has displayed", () => {
    render(<SlayImage source={source} recyclingKey="a" />);
    expect(screen.getByTestId("slay-image-skeleton")).toBeTruthy();

    act(() => displayed.current?.());
    expect(screen.queryByTestId("slay-image-skeleton")).toBeNull();
  });

  it("goes back to the skeleton when it steps to another picture", () => {
    const { rerender } = render(<SlayImage source={source} recyclingKey="a" />);
    act(() => displayed.current?.());

    rerender(<SlayImage source={{ uri: "https://cdn.example/chef.webp" }} recyclingKey="b" />);
    expect(screen.getByTestId("slay-image-skeleton")).toBeTruthy();
    expect(screen.getByTestId("picture-b")).toBeTruthy();
  });
});
