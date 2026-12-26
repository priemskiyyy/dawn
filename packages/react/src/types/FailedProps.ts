import type { RegisteredStatus } from "src/types/RegisteredStatus";

/**
 * What the screen for failures gets: each needed part that did not start, and the way out.
 *
 * @example
 * ```tsx
 * const Failed = ({ problems, retry }: FailedProps) => (
 *   <button onClick={retry}>Without {problems.map(({ part }) => part).join(", ")} there is nothing to show. Try again</button>
 * );
 * ```
 */
export type FailedProps = {
  problems: Extract<RegisteredStatus, { status: "failed" }>["problems"];
  /** Starts what failed again, and leaves alone what is up. */
  retry: () => void;
};
