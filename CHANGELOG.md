# Changelog

## @priemskiyyy/dawn-react - Unreleased

- The docs say what to do with a provider that starts its library by itself. Simulcast's connects before the parts it needs are up, and once more when Dawn starts it: give it `session={{ enabled: false }}`. Beacon's ends the session of Dawn when React unmounts it: give it `start={false}`.

## @priemskiyyy/dawn 0.2.0 - 2026-12-30

- A time of 25 days or more is refused, as `"-5s"` is: in `within`, `optional`, `endsWithin`, `dispose` and `run`. No timer can wait that long. It fired at once instead, so a part with `within: "25d"` was given up while it started, and `dispose("365d")` did not wait for anybody. For a part that may take as long as it needs, write `"24d"`.
- Dawn reads a duration with [Noon](https://github.com/priemskiyyy/noon). Noon is built into the package with its license, so nothing more is installed. Texts such as `"2s"`, `"12h"` and `"7d"` mean what they did. Two things differ:
  - A length is in whole milliseconds. `"2.01s"` is 2010 and no longer 2009.9999999999998, `"0.5ms"` is 1, and `"0.4ms"` is 0.
  - JavaScript that gives a list with a text in it, as in `["2s"]`, is refused. It was read as the text.

## @priemskiyyy/dawn-react 0.2.0 - 2026-12-30

- No change of its own. It has the version of the others, and asks for `@priemskiyyy/dawn` 0.2.0 or later.

## @priemskiyyy/dawn-cli 0.2.0 - 2026-12-30

- No change of its own. It has the version of the others, and asks for `@priemskiyyy/dawn` 0.2.0 or later.

## @priemskiyyy/dawn-react 0.1.1 - 2026-12-29

- The docs say to give `splash` on a phone too. The native splash is gone after a failure, so without it the screen was empty while somebody tried again. Seen on an iPhone 12 Pro and a Samsung Galaxy A14.

## @priemskiyyy/dawn-cli 0.1.1 - 2026-12-29

- No change of its own. It has the version of the others.

## @priemskiyyy/dawn 0.1.1 - 2026-12-29

- No change of its own. It has the version of the others.

## @priemskiyyy/dawn 0.1.0 - 2026-12-28

The first version.

- `Dawn` starts parts in the order of what they need, at the same time where it can, and ends them in the other order.
- `endsWithin` says how long the end of one part may take, so that one that hangs does not take the time of all the others.
- `follow` starts parts for whoever is signed in, and ends them when that changes. It cleans up after somebody who signed out, also when that happened while the app was closed. `now` and `subscribe` say whose parts are up.
- `/node` has `run`, which ends a server in order when somebody asks the process to stop, and `listen`, which makes a part of a server, on a port that you know or that another part reads first.
- `/testing` has `attack`, `stress`, `createMockPart`, `createTestClock` and `waterfall`.

## @priemskiyyy/dawn-cli 0.1.0 - 2026-12-28

The first version.

- `dawn attack` and `dawn stress` break an app on purpose and say what does not hold, `dawn time` draws where the time of its start goes, and `dawn graph` who waits for whom.

## @priemskiyyy/dawn-react 0.1.0 - 2026-12-28

The first version.

- `DawnProvider` shows a splash, what failed, or the app, with every provider around whichever it is.
- `useDawn` is the app, and `useDawnStatus` says what it is now.
