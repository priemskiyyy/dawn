# Changelog

## Unreleased

- A time of 25 days or more is refused, as `"-5s"` is: in `within`, `optional`, `endsWithin`, `dispose` and `run`. No timer can wait that long. It fired at once instead, so a part with `within: "25d"` was given up while it started, and `dispose("365d")` did not wait for anybody. For a part that may take as long as it needs, write `"24d"`.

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
