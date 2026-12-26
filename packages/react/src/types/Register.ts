/**
 * Tells the hooks which app this is, so that they know the names of its parts. Extend it once, next to the app.
 *
 * @example
 * ```ts
 * declare module "@priemskiyyy/dawn-react" {
 *   interface Register {
 *     app: typeof app;
 *   }
 * }
 * ```
 */
export interface Register {}
