import type { FaultKind } from "src/types/internal/FaultKind";

/** One thing that is wrong with one part. */
export type Fault = { part: string; kind: FaultKind };
