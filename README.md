# Streamer Factory

A software factory for stream tools. A person writes a request, AI agents build it, fixed rules and tests check it, a second agent reviews it, and it merges.

**Experimental.** The factory has not built anything yet. `tools/countdown` and `shared/chat.js` were made first, as the pattern to follow.

## Use a tool

Download this repo. In OBS, add a Browser Source with this address, changing the path and settings:

`file:///C:/path/to/streamer-factory/tools/countdown/index.html?minutes=10`

Each tool's README lists its settings.

## Run the factory

It uses [Repo Harness](https://github.com/thornbrambles/test-harness/tree/main/harness). The builder runs code it wrote, so use a throwaway machine or container, and a clean clone of this repo.

1. Copy `factory.env` from this repo to `config.env` in the harness folder.
2. From this repo, run `python /path/to/harness/scripts/run.py`.
3. File a request as an issue, and add the label `state:ready` when you want it built. Nothing is built without that label, and only people with write access can add it.

It stops after 40 Claude calls a day (`MAX_DAILY_CLAUDE_CALLS`).

`npm test` runs every tool's tests.
