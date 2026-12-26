/**
 * Says what a provider wraps and gives back. `@priemskiyyy/dawn-react` fills it in with `ReactNode`, so nobody else has to. Without a framework it stays `unknown`.
 *
 * @example
 * ```ts
 * declare module "@priemskiyyy/dawn" {
 *   interface Markup {
 *     child: ReactNode;
 *   }
 * }
 * ```
 */
export interface Markup {}
