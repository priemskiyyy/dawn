import type { Row } from "src/types/Row";
import type { Dawn } from "src/utils/Dawn";

const WAITED = "█";
const NOT_WAITED = "░";

const drawBar = (
  { from, took, isBlocking }: Row,
  { end, width }: { end: number; width: number },
) => {
  if (from === null) {
    return "";
  }

  const offset = Math.round((from / end) * width);
  const length = Math.round(((took ?? end - from) / end) * width);
  const sign = isBlocking ? WAITED : NOT_WAITED;

  // A part that took no time was there too.
  return " ".repeat(offset) + sign.repeat(Math.max(1, length));
};

const describeEnd = ({ status, took, why }: Row) => {
  const words = [took === null ? "" : `${took} ms`, why ?? ""];

  if (status === "starting") {
    words.push("still starting");
  }

  return words.filter((word) => word !== "").join(" ");
};

/**
 * Where the time went, for eyes. A `█` was waited for, and a `░` was not.
 *
 * @example
 * ```ts
 * await app.start();
 * console.log(waterfall(app));
 * // silo    ██ 20 ms
 * // session   ████████████████ 160 ms
 * // gloss     ░░░░ 40 ms
 * ```
 */
export const waterfall = (app: Pick<Dawn, "explain">, width = 40) => {
  const rows = app.explain();
  const wide = Math.max(0, ...rows.map(({ part }) => part.length));

  const end = Math.max(
    1,
    ...rows.map(({ from, took }) => (from ?? 0) + (took ?? 0)),
  );

  return rows
    .map((row) =>
      [
        row.part.padEnd(wide),
        drawBar(row, { end, width }),
        describeEnd(row),
      ].join(" "),
    )
    .join("\n");
};
