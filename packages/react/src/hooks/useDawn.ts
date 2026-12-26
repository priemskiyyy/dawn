import { useProvidedDawn } from "src/hooks/useProvidedDawn";
import type { RegisteredDawn } from "src/types/RegisteredDawn";

/**
 * Your app, for a button that starts again what is missing. It never renders because of a change.
 *
 * @example
 * ```tsx
 * const { start } = useDawn();
 *
 * return <button onClick={start}>Try the offers again</button>;
 * ```
 */
// Without its name, the build would write down what is registered in here, which is nothing.
export const useDawn = (): RegisteredDawn => useProvidedDawn("useDawn");
