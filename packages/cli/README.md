# @priemskiyyy/dawn-cli

The `dawn` command: breaks an app of [Dawn](https://github.com/priemskiyyy/dawn) on purpose and says what does not hold, shows where the time of its start goes, and draws who waits for whom.

> Not published yet.

```sh
pnpm add -D @priemskiyyy/dawn-cli
```

Give it a file that exports what makes a new app, as `createApp` or as its default:

```ts
// src/createApp.ts
import { Dawn } from "@priemskiyyy/dawn";

const createDisk = () => {
  const values = new Map<string, string>();

  return {
    start: async () => {
      values.set("user", "ada");
    },
    read: () => {
      if (values.size === 0) {
        throw new Error("the disk is not open");
      }

      return values.get("user");
    },
  };
};

export const createApp = () => {
  const disk = createDisk();

  return new Dawn({
    parts: {
      disk: { part: disk },
      session: { part: { start: disk.read }, needs: ["disk"] },
      offers: { part: {}, needs: ["session"], optional: "500ms" },
    },
  });
};
```

```text
$ dawn attack src/createApp.ts
3 parts, with one thing wrong at a time.

No problem was found.
```

Without its `needs: ["disk"]`, it goes with 1 and says `"session" breaks when "disk" is slow. Does it need "disk"?`

| Command       | Does                                                                                               |
| ------------- | -------------------------------------------------------------------------------------------------- |
| `dawn attack` | Starts the app again and again, each time with one thing wrong: slow, failed, late, ended too soon |
| `dawn stress` | The same with several things wrong at once                                                         |
| `dawn time`   | Starts it once, draws where the time went, and ends it                                             |
| `dawn graph`  | Draws who waits for whom, for Mermaid. It starts nothing                                           |

| Option       | Says                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `--slow`     | How many milliseconds late a slow part is. `30`                                                                            |
| `--patience` | After how many milliseconds something hangs. `2000`                                                                        |
| `--runs`     | How often `stress` starts the app. `100`. Every pair of mistakes takes 78 for four parts, 300 for eight and 666 for twelve |
| `--seed`     | The same seed does the same again. `1`                                                                                     |
| `--json`     | For a program                                                                                                              |

It goes with 0 when it found nothing, with 1 when it did, and with 2 when it could not do it. So it is a check for a CI as it is. For every night, `dawn stress src/createApp.ts --runs 2000 --seed $RANDOM` does another thing each time, and each sentence says its seed.

`dawn graph` for the app above. What the app can do without has round ends and a dotted line:

```mermaid
flowchart LR
  p0["disk"]
  p1["session"]
  p2(["offers"])
  p0 --> p1
  p1 -.-> p2
```

- **It starts the parts that are in the file.** Give it one with mocks for whatever costs money or writes somewhere.
- **It reads what Node reads,** TypeScript included, and finds `src/…` from the folder that you are in. For JSX it needs [tsx](https://tsx.is), and `NODE_OPTIONS="--import tsx"` in front of the command. In a test, [`attack`](https://github.com/priemskiyyy/dawn/blob/main/docs/testing.md#break-it-on-purpose) reads it without that.
- **`--json` is alone in the output,** whatever the app logs. Only a program that the app starts, and that writes into the same terminal, still gets in between.
- It needs Node 22.18 or newer, and `@priemskiyyy/dawn` beside it.
