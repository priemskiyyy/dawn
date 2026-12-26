import type { ReadRegistered } from "src/types/internal/ReadRegistered";
import type { Register } from "src/types/Register";

/**
 * The app that you registered. Without one every string is the name of a part.
 *
 * @example
 * ```ts
 * type Now = ReturnType<RegisteredDawn["now"]>;
 * ```
 */
export type RegisteredDawn = ReadRegistered<Register>;
