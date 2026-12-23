# Privacy Statement

MagicSpec is an open-source skill of Markdown workflows and Node.js scripts that runs inside your AI coding agent, on your machine. This statement covers the engine as published in this repository, installed as a plugin or as a folder.

## What the maintainers collect

Nothing. MagicSpec has no telemetry, no analytics, no account and no server of its own.

## What stays on your machine

Specifications, plans, tasks, live state, settings and diagnostics are files in your project's `.magicspec/` folder. You can read, change and delete them. They are shared only as far as you share your repository.

## When text leaves your machine

- **Your AI agent.** The agent that runs MagicSpec sends what it reads to its model provider. That provider's privacy terms apply.
- **Reports about the engine.** `feedback submit` creates a public issue in `cronusio/magicspec` through your own signed-in GitHub CLI. It publishes only a draft you were shown in full and approved. The setting `feedback.channel` limits the channel to drafts or turns it off. MagicSpec stores no credential. GitHub's privacy terms apply to what you publish.
- **Semantic search.** It is off by default. If you set `memory.embeddings` in `.magicspec/workspace.json`, sections of your project's records and your search queries are sent to the address you set. The API key is read from an environment variable and is never written to a project file.
- **Updating the engine.** `update` asks GitHub for the published version of MagicSpec and downloads it, only when you run it. The request carries nothing about you or your project; GitHub sees your network address, as with any download. GitHub's privacy terms apply.
- **Git and release commands.** Commands such as `ship` push to the remote your repository already uses, when you ask for it.

## Retention and age

The maintainers hold no personal data about users of the engine, apart from what you publish yourself in the repository's issues and pull requests. MagicSpec is a developer tool and is not intended for people under 18.

## Contact

Open an issue at <https://github.com/cronusio/magicspec/issues>. Report a security problem as [SECURITY.md](SECURITY.md) describes.
