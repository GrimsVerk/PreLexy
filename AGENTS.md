# prelexy: rules for agents

Learn a language (Dutch first) from podcasts: a Python compiler makes word packs, a browser engine schedules them, and very different games sit on top.

## Every session

- Read `next-steps.md` first. Write your task there before you start; delete it when done. Nothing may live only in chat: the next session starts fresh with only these files.
- One feature per session.
- When unsure, pick a reasonable default, note the assumption (in `docs/DECISIONS.md` if it will matter later), and keep going.

## Files

- `docs/DESIGN.md`: the parts. `web/engine/README.md`: the contract between engine and interfaces.
- `docs/DECISIONS.md`: numbered owner rulings and why, newest at the bottom. Don't relitigate; to change one, ask the owner and add a superseding entry.
- `docs/research/`: evidence on learning and fun. A design choice that goes against it says why.

## Working

- Non-trivial work: plan it in plan mode first. `/adversarial-review` attacks a plan before you build it (optional).
- A feature too big for one context: `/orchestrate`.
- Work on a branch, never on `main`. Run the checks below locally, then open a PR and merge it (`gh pr merge --rebase --delete-branch`). CI runs only on `main`; a red `main` is the next task.
- Never force-push, rewrite pushed history, or skip hooks (`--no-verify`).
- Paths in repo files are relative, so any computer can resume the work. Machine-specific values go in one gitignored local file with a committed `.example`.

## Project rules

- Two goals, equally: fun and learning.
- Podcast text, audio and packs never enter the repo (DECISIONS 033): only `data/local/` and private artifacts.
- Interfaces own what the player sees; the engine owns what is practised and what an answer means. No scheduling in an interface, no screen in `session.js`.
- Free and offline-first for building packs. New runtime dependencies must be MIT-compatible.
- Try interfaces for real with `web/tools/look.mjs` (headless Chromium, desktop and phone) before calling them done.

## Checks

```sh
uv sync && uv run ruff check . && uv run ruff format --check . && uv run mypy && uv run pytest && npm test
```

## Tests

- Test behaviour, not implementation. Keep tests that protect what matters: core user flows, anything that can lose data, payments.
- Tests run offline and deterministically: no real network, clock or randomness.
- For logic with a clear interface, the `test-writer` subagent can write tests from the spec while you write the code.

## Processes and agents

- Never stop processes or agents by name pattern (`pkill -f`, `killall`): other agents run identical commands. Stop only what you started, by its own ID.
- Before a big fan-out of subagents, check remaining usage; hitting the limit mid-run kills them all.

## Licensing

MIT (see `LICENSE`), chosen by the owner. Don't change it or add another license.
