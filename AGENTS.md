# Agents

Piskel is a browser sprite editor written in TypeScript. Read these before
changing code:

- [docs/architecture.md](docs/architecture.md): code rules for `src/js` and
  the unit tests, and the tooling that enforces them.
- [docs/specs/README.md](docs/specs/README.md): how each feature behaves, and
  how specs, claim ids and tests fit together.
- [docs/known-issues.md](docs/known-issues.md): known bugs, and where to start
  when picking work.
- [tests/e2e/playwright/visual/README.md](tests/e2e/playwright/visual/README.md):
  visual tests and their baselines.
- `.claude/skills/`: the e2e test rules (`e2e-tests`) and the review
  checklist (`piskel-review`).

The commands are the `scripts` in [package.json](package.json): mainly
`npm run lint`, `npm run unit-tests` and `npm run e2e`.

## Guidelines

- No emoji, anywhere: code, comments, docs, commit messages, PR descriptions.
- No agent attribution in commits or PRs: no "Generated with ..." lines, no
  `Co-Authored-By` trailers for an agent.
- Comments describe the code as it is, not the change that produced it. A
  comment that only makes sense next to the previous version of the code
  belongs in the commit message. For example, "Browsers send at most one
  mousemove per display frame, so every move is applied" explains the code;
  adding "a throttle dropped moves on displays faster than 100Hz" describes
  code that no longer exists.
