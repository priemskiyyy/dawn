import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import { attack } from "@priemskiyyy/dawn/testing";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as SplashScreen from "expo-splash-screen";
import { createApp } from "src/createApp";
import { Root } from "src/Root";

// These have a native half, which only a phone has.
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual(
    "@react-native-async-storage/async-storage/jest/async-storage-mock",
  ),
);
jest.mock("expo-splash-screen", () => ({ hide: jest.fn() }));
jest.mock("expo-network", () => ({
  addNetworkStateListener: () => ({ remove: () => {} }),
  getNetworkStateAsync: async () => ({ type: "WIFI", isConnected: true }),
}));

const press = (name: string) =>
  act(async () => {
    fireEvent.press(screen.getByRole("button", { name }));
  });

const pass = (length: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(length);
  });

/** As index.tsx does it: the start first, and then React. */
const open = async () => {
  const app = createApp();
  const start = app.start();

  render(<Root app={app} />);

  return { app, start };
};

/** Only a phone lays anything out. */
const layOut = () => {
  fireEvent(screen.getByTestId("first screen"), "layout");
};

const isSplashThere = () =>
  jest.mocked(SplashScreen.hide).mock.calls.length === 0;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(console, "error").mockImplementation(() => {});
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

test("the native splash is there until the first screen is, and whoever signs in stays", async () => {
  const first = await open();

  expect(screen.queryByTestId("first screen")).toBeNull();
  await pass(0);
  expect(isSplashThere()).toBe(true);
  layOut();
  expect(isSplashThere()).toBe(false);
  expect(screen.getByText("Good morning, ios")).toBeTruthy();
  expect(screen.getByText("Everything is there.")).toBeTruthy();
  expect(screen.getByText("The network is connected.")).toBeTruthy();
  expect(screen.getByText("Nobody is signed in.")).toBeTruthy();

  await press("I am Ada");
  await pass(0);
  expect(screen.getByText("Hello Ada")).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Draft"), "Dear Bob");
  expect(screen.getByDisplayValue("Dear Bob")).toBeTruthy();
  await press("I am Bob");
  await pass(0);
  expect(screen.queryByDisplayValue("Dear Bob")).toBeNull();
  expect(
    screen.getByText(/ada came.*ada ended.*draft is gone.*bob came/s),
  ).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText("Draft"), "Dear Ada");
  await pass(0);
  screen.unmount();
  expect(await first.app.dispose()).toEqual([]);

  // The next day. The end of the app was no sign out.
  await open();
  await pass(0);
  expect(screen.getByText("Hello Bob")).toBeTruthy();
  expect(screen.getByDisplayValue("Dear Ada")).toBeTruthy();
});

test("a disk that hangs is a screen after five seconds, and no splash for ever", async () => {
  await AsyncStorage.setItem("trial", "disk hangs");

  const { start } = await open();

  await pass(4_999);
  expect(screen.queryByTestId("first screen")).toBeNull();
  await pass(1);
  expect((await start).status).toBe("failed");
  layOut();
  expect(isSplashThere()).toBe(false);
  expect(
    screen.getByText(
      'session: Error: Dawn: "session" took longer than 5000 ms.',
    ),
  ).toBeTruthy();
});

test("a disk that fails is on the screen with its reason, and one press is enough when it is back", async () => {
  await AsyncStorage.setItem("trial", "disk fails twice");
  await open();
  await pass(0);
  layOut();
  expect(isSplashThere()).toBe(false);
  expect(
    screen.getByText(
      "session: AnchorError: The adapter could not read the session.",
    ),
  ).toBeTruthy();
  await press("Try again");
  await pass(0);
  expect(screen.getByText("Nobody is signed in.")).toBeTruthy();
  expect(screen.getByText("Everything is there.")).toBeTruthy();
});

test("a second try that hangs has words, because the native splash is gone by then", async () => {
  await AsyncStorage.setItem("trial", "disk hangs");
  await open();
  await pass(5_000);
  await press("Try again");
  expect(screen.getByText("One moment")).toBeTruthy();
});

test("flags that hang cost one second, and their words are the ones for that case", async () => {
  await AsyncStorage.setItem("trial", "flags hang");
  await open();
  await pass(999);
  expect(screen.queryByTestId("first screen")).toBeNull();
  await pass(1);
  expect(screen.getByText("Good morning")).toBeTruthy();
  expect(screen.getByText("Without flags.")).toBeTruthy();
});

test("nothing that a single part does keeps somebody at the splash", async () => {
  jest.useRealTimers();
  expect(await attack(createApp, { slow: 20, patience: 300 })).toEqual([]);
});
