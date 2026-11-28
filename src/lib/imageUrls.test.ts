import { describe, expect, it, vi } from "vitest";

vi.mock("./imageSource", () => ({
  imageSource: (url: string | null) => (url && /^https?:\/\//.test(url) ? { uri: url } : null),
}));

const { collectImageUris } = await import("./imageUrls");

describe("collectImageUris", () => {
  it("finds artwork at any depth, under either key spelling, once each", () => {
    const content = [
      { prompt: "Flip", cards: [{ front: "Doctor", imageUrl: "https://cdn/a.webp" }, { image_url: "https://cdn/b.webp" }] },
      { question: "?", imageUrl: "https://cdn/a.webp", options: [{ text: "x", iconUrl: "https://cdn/c.webp" }] },
    ];
    expect(collectImageUris(content)).toEqual(["https://cdn/a.webp", "https://cdn/b.webp", "https://cdn/c.webp"]);
  });

  it("ignores text fields, empty values and paths with nowhere to resolve", () => {
    expect(collectImageUris({ front: "https://not-a-picture", imageUrl: null, image_url: "/wardrobe/x.webp" })).toEqual([]);
  });
});
