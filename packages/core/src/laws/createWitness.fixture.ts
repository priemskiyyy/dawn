import { choosePatience } from "src/laws/choosePatience.fixture";
import type { Way } from "src/laws/Way.fixture";
import type { Clock } from "src/types/Clock";
import { Dawn } from "src/utils/Dawn";
import { hang } from "src/utils/hang.fixture";

/** How one part misbehaves. */
export type Nature = {
  /** How many of its first starts fail. */
  failures: number;
  /** Whether it ever ends when it is told to. */
  isEnding: boolean;
};

/** An app whose parts watch what is done to them, and write down whatever must not happen. */
export const createWitness = (
  ways: Way[],
  natures: { [name: string]: Nature },
  clock: Clock,
) => {
  const wrong: string[] = [];
  const up = new Set<string>();
  const downs: string[] = [];
  const starts = new Map<string, number>();
  /** What each part was told, and when. */
  const said: string[] = [];

  const findNature = (name: string): Nature =>
    natures[name] ?? { failures: 0, isEnding: true };

  const watch = ({ name, needs, does }: Way) => ({
    start: () => {
      const count = (starts.get(name) ?? 0) + 1;

      starts.set(name, count);
      said.push(`${clock.now()} start ${name}`);

      if (up.has(name)) {
        wrong.push(`${name} started twice`);
      }

      for (const need of needs) {
        if (!up.has(need)) {
          wrong.push(`${name} started before ${need} was up`);
        }
      }

      return new Promise<void>((resolve, reject) => {
        clock.after(does.after, () => {
          if (count <= findNature(name).failures) {
            reject(new Error(name));
          } else {
            up.add(name);
            resolve();
          }
        });
      });
    },
    dispose: () => {
      if (!up.delete(name)) {
        wrong.push(`${name} ended without being up`);
      }

      downs.push(name);
      said.push(`${clock.now()} end ${name}`);

      if (findNature(name).isEnding) {
        return undefined;
      }

      return hang();
    },
  });

  const app = new Dawn({
    clock,
    parts: Object.fromEntries(
      ways.map((way) => [
        way.name,
        {
          part: watch(way),
          needs: way.needs,
          ...choosePatience({ ...way, within: 50 }),
        },
      ]),
    ),
  });

  return { app, wrong, up, downs, starts, said };
};
