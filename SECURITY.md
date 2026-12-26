# Security

Report a vulnerability privately through [GitHub's private vulnerability reporting](https://github.com/priemskiyyy/dawn/security/advisories/new), not in a public issue. Include the version and the smallest example that shows the problem, with personal data removed.

Dawn sends nothing anywhere and stores nothing. It calls `start` and `dispose` of what you give it, and hands every error to your `onError`. What such an error says comes from your parts, so look at it before you write it to a log that others can read.

`explain()` holds the text of each error too. Do not answer a public request with it.
