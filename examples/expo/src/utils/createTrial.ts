import type { Fault } from "src/types/Fault";
import type { Storage } from "src/types/Storage";
import { FAULTS } from "src/utils/constants/faults";
import { match } from "ts-pattern";

const KEY = "trial";

const wait = (length: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, length);
  });

/** A phone that never answers. */
const hang = () => new Promise<void>(() => {});

/** Breaks the phone as somebody chose on the last screen. An app of yours has nothing like it. */
export const createTrial = (storage: Storage) => {
  const chosen = storage
    .getItem(KEY)
    .then((kept) => FAULTS.find((fault) => fault === kept) ?? "nothing");

  let failures = 0;

  // Twice, because the start asks a second time by itself, and then somebody presses the button.
  const failTwice = () => {
    if (failures === 2) {
      return;
    }

    failures += 1;
    throw new Error("The disk did not answer.");
  };

  const breakDisk = async () =>
    match(await chosen)
      .with("disk is slow", () => wait(2_000))
      .with("disk hangs", hang)
      .with("disk fails twice", failTwice)
      .with("nothing", "flags hang", () => undefined)
      .exhaustive();

  const breakFlags = async () =>
    match(await chosen)
      .with("flags hang", hang)
      .with(
        "nothing",
        "disk is slow",
        "disk hangs",
        "disk fails twice",
        () => undefined,
      )
      .exhaustive();

  return {
    breakFlags,
    choose: (fault: Fault) => storage.setItem(KEY, fault),
    storage: {
      ...storage,
      getItem: async (key: string) => {
        await breakDisk();

        return storage.getItem(key);
      },
    },
  };
};
