# Contributing

Use Node 22.18, 24.11 or 26 and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile`, then `pnpm check` before you submit a change, and read its output.

`pnpm check` is everything that the CI runs, except for the browsers. [What was checked](docs/verification.md#what-each-check-proves) says what each command proves. These need more than this repository, so nobody runs them for you:

| Command              | Needs                                                                             |
| -------------------- | --------------------------------------------------------------------------------- |
| `pnpm test:browser`  | Chromium for Playwright. The CI runs it, and Firefox and WebKit too               |
| `pnpm test:siblings` | Checkouts of `chime`, `gloss`, `iris`, `perk`, `shift` and `tact` beside this one |
| `pnpm test:server`   | A checkout of `relay` beside this one, and the programs of PostgreSQL             |
| `pnpm test:hermes`   | Hermes, which you build yourself. `scripts/verify-hermes.mjs` says how            |

A change of the rules is made twice: in `packages/core/src/utils`, and in the arithmetic of `packages/core/src/laws`, which has no events. A new check is seen failing once, with a planted bug in `scripts/mutants.mjs`.
