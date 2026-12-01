import { act, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WardrobeItem } from "@slay/data";

import { LocaleProvider, useLocalePreference } from "~/lib/locale";

import { WardrobeScreen } from "./WardrobeScreen";

const storage = vi.hoisted(() => ({
  readSecureItem: vi.fn(),
  writeSecureItem: vi.fn(async () => {}),
  deleteSecureItem: vi.fn(async () => {}),
}));

vi.mock("~/lib/imageSource", () => ({ imageSource: () => null }));
vi.mock("~/lib/secure-storage", () => storage);

const items: WardrobeItem[] = [
  {
    id: "cap",
    name: "White Cap",
    description: null,
    category: "hat",
    imageUrl: null,
    cost: 0,
    unlockLevel: null,
    isDefault: false,
    owned: true,
    equipped: false,
  },
  {
    id: "beanie",
    name: "Winter Beanie",
    description: null,
    category: "hat",
    imageUrl: null,
    cost: 90,
    unlockLevel: null,
    isDefault: false,
    owned: false,
    equipped: false,
  },
];

/** Lets a test switch language the way the profile's picker does. */
const picker: { choose?: ReturnType<typeof useLocalePreference>["choose"] } = {};
function Picker() {
  const { choose } = useLocalePreference();
  // Captured in an effect, not during render: the provider owns this value.
  useEffect(() => {
    picker.choose = choose;
  }, [choose]);
  return null;
}

beforeEach(() => {
  vi.clearAllMocks();
  storage.readSecureItem.mockResolvedValue(null);
});

/*
 * The wardrobe was one of the screens that stayed English after a language
 * switch. Its chrome — the title, the category headings, Equip and the empty
 * state — is the shop speaking, so it follows the student. An item's name is
 * authored in the database and is shown as written, in any language.
 */
describe("the wardrobe in the student's language", () => {
  it("translates its chrome and leaves item names as authored", async () => {
    render(
      <LocaleProvider>
        <Picker />
        <WardrobeScreen items={items} coins={93} level={1} mascotImageUrl="/wardrobe/slay-base.webp" onAction={vi.fn()} />
      </LocaleProvider>,
    );
    await waitFor(() => expect(picker.choose).toBeDefined());

    expect(screen.getByRole("heading", { name: "Wardrobe" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Hats" })).toBeTruthy();

    await act(async () => void (await picker.choose!("uk")));

    expect(screen.getByRole("heading", { name: "Гардероб" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Головні убори" })).toBeTruthy();
    expect(screen.getByText("Твій образ")).toBeTruthy();
    expect(screen.getByText("Вдягнути")).toBeTruthy();
    expect(screen.getByLabelText("Вдягнути White Cap")).toBeTruthy();
    expect(screen.getByLabelText("Купити Winter Beanie за 90 монет")).toBeTruthy();

    // Authored names are never translated.
    expect(screen.getByText("White Cap")).toBeTruthy();
    expect(screen.getByText("Winter Beanie")).toBeTruthy();
  });

  it("translates the empty shop", async () => {
    render(
      <LocaleProvider>
        <Picker />
        <WardrobeScreen items={[]} coins={0} level={1} mascotImageUrl="/wardrobe/slay-base.webp" onAction={vi.fn()} />
      </LocaleProvider>,
    );
    await waitFor(() => expect(picker.choose).toBeDefined());
    await act(async () => void (await picker.choose!("ru")));

    expect(screen.getByText("В магазине пока нет вещей. Загляни позже!")).toBeTruthy();
  });
});
