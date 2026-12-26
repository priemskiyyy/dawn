import type { Row } from "@priemskiyyy/dawn";

/** Quotes end a name in Mermaid, and `#` begins a code. */
const escape = (name: string) =>
  name.replaceAll("#", "#35;").replaceAll('"', "#quot;");

const drawPart = ({ part, isOptional }: Row, index: number) => {
  // Not by its name: `end` is a word of Mermaid, and a name may have anything in it.
  if (isOptional) {
    return `  p${index}(["${escape(part)}"])`;
  }

  return `  p${index}["${escape(part)}"]`;
};

/** Who waits for whom, as a flowchart in Mermaid. What is optional has round ends and a dashed line. */
export const drawGraph = (rows: Row[]) => {
  const names = rows.map(({ part }) => part);

  const lines = rows.flatMap(({ needs, isOptional }, index) =>
    needs.map((need) => {
      const line = isOptional ? "-.->" : "-->";

      return `  p${names.indexOf(need)} ${line} p${index}`;
    }),
  );

  return ["flowchart LR", ...rows.map(drawPart), ...lines].join("\n");
};
