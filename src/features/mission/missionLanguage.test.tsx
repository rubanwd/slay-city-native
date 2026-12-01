import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MissionTaskViewModel } from "@slay/core";

import { LocaleProvider, useLocalePreference } from "~/lib/locale";

import { MissionScreen } from "./MissionScreen";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
const storage = vi.hoisted(() => ({
  readSecureItem: vi.fn(),
  writeSecureItem: vi.fn(async () => {}),
  deleteSecureItem: vi.fn(async () => {}),
}));

vi.mock("expo-router", () => ({ useRouter: () => nav }));
vi.mock("~/lib/supabase", () => ({ supabase: {} }));
vi.mock("~/lib/imageSource", () => ({ imageSource: () => null }));
vi.mock("@slay/data", () => ({ submitMissionCompletion: vi.fn() }));
vi.mock("~/lib/haptics", () => ({ haptic: vi.fn() }));
vi.mock("~/lib/secure-storage", () => storage);

const mission = { id: "m1", title: "Market Day", description: null, xpReward: 30, coinReward: 10 };
const tasks: MissionTaskViewModel[] = [
  {
    id: "t1",
    orderIndex: 0,
    taskType: "quiz",
    content: { question: "Which is a fruit?", imageUrl: null, options: ["Apple", "Chair"], correctIndex: 0 },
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

function Harness({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return (
    <QueryClientProvider client={client}>
      <LocaleProvider>
        <Picker />
        {children}
      </LocaleProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  storage.readSecureItem.mockResolvedValue(null);
});

/*
 * The bug this covers: switching language on the profile changed the tab bar
 * and the profile, and left the game in English — the task banner, the
 * how-to-play line and the buttons. Everything the mission frame says is the
 * game speaking, so all of it follows the student's choice. What a task
 * *teaches* does not: the question and its options are the English lesson and
 * come from the database.
 */
describe("a mission in the student's language", () => {
  it("starts in English and switches the whole frame when the student picks another", async () => {
    render(
      <Harness>
        <MissionScreen mission={mission} location={{ name: "Market", iconUrl: null }} tasks={tasks} />
      </Harness>,
    );
    await waitFor(() => expect(picker.choose).toBeDefined());

    expect(screen.getByRole("heading", { name: "Pick the right answer" })).toBeTruthy();
    expect(screen.getByText("Read the question and tap the answer you think is correct.")).toBeTruthy();
    expect(screen.getByText("Skip this task")).toBeTruthy();

    await act(async () => void (await picker.choose!("uk")));

    expect(screen.getByRole("heading", { name: "Обери правильну відповідь" })).toBeTruthy();
    expect(screen.getByText("Прочитай запитання й натисни відповідь, яку вважаєш правильною.")).toBeTruthy();
    expect(screen.getByText("Пропустити завдання")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Завершити місію" })).toBeTruthy();
    expect(screen.getByLabelText("Вийти з місії")).toBeTruthy();

    // The lesson itself is untouched: the question and its options stay English.
    expect(screen.getByText("Which is a fruit?")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Apple" })).toBeTruthy();
  });

  it("says a wrong answer in the student's language too", async () => {
    render(
      <Harness>
        <MissionScreen mission={mission} location={{ name: "Market", iconUrl: null }} tasks={tasks} />
      </Harness>,
    );
    await waitFor(() => expect(picker.choose).toBeDefined());
    await act(async () => void (await picker.choose!("ru")));

    fireEvent.click(screen.getByRole("radio", { name: "Chair" }));
    expect(screen.getByText("Не совсем — правильный ответ подсвечен.")).toBeTruthy();
  });

  it("restores English when the student switches back", async () => {
    storage.readSecureItem.mockResolvedValue("uk");
    render(
      <Harness>
        <MissionScreen mission={mission} location={{ name: "Market", iconUrl: null }} tasks={tasks} />
      </Harness>,
    );
    await waitFor(() => expect(screen.queryByText("Пропустити завдання")).toBeTruthy());

    await act(async () => void (await picker.choose!("en")));
    expect(screen.getByText("Skip this task")).toBeTruthy();
  });
});
