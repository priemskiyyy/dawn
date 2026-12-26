import type { Markup } from "src/types/Markup";

/**
 * What a provider wraps, and what it gives back. A `ReactNode` as soon as the app has `@priemskiyyy/dawn-react`.
 *
 * @example
 * ```tsx
 * const wrap = (children: Child) => <ThemeProvider>{children}</ThemeProvider>;
 * ```
 */
export type Child = Markup extends { child: infer Node } ? Node : unknown;
