````markdown
# DevSense

A behaviour-aware coding assistant for VS Code that observes how you work, estimates when you are focused or struggling, and aims to adapt its help to match.

**Status:** In active development. Phase 1 (telemetry collection) complete.

![DevSense logging events](docs/demo.png)

## Why

When a developer gets stuck on a bug, they might repeatedly edit and delete code, pause frequently, or trigger the same errors, but conventional coding tools don't recognise these patterns as signs of difficulty. They only respond when explicitly asked for help, often missing the struggle happening in the background. DevSense aims to detect these moments early and adapt its assistance before the developer has to ask for help.

## What it does

- **Records coding activity locally (built):** tracks edits, saves, diagnostics, file switches, and task executions inside VS Code.
- **Self-reported labels (in progress):** lets you tag how you feel while coding, so behaviour can be linked to experience.
- **Working-state estimation (planned):** uses behavioural patterns to identify states such as flow, stuck, frustrated, tired, or neutral.
- **Contextual error insight (planned):** uses recent edits and error information to explain likely causes.
- **Adaptive assistance (planned):** adjusts the type and level of help based on the estimated state.
- **Optional webcam signal (planned):** explores an additional visual signal, only with explicit user consent.

## Example event

Each event is one line of JSON. This is a real event from the log, taken from a test file:

```json
{"timestamp":1798307681755,"file":"e:\\New folder\\test.py","language":"python","type":"insertion","text":"p","rangeLength":0}

```

## Privacy

- **Local storage:** telemetry is stored on your machine in VS Code's extension global storage, in a file named `devsense-log.jsonl`.
- **No external transmission:** the current telemetry code does not send events to any server or API.
- **Typed text is recorded:** insertion and replacement events store the actual changed text. Deletion events store the number of deleted characters, and inferred replacement events store the inserted text.
- **Other data collected:** file paths, programming languages, timestamps, diagnostic messages, and task information.
- **Sensitive content:** because code text and diagnostics are recorded, the log may contain sensitive information. Protect the file accordingly, and delete it at any time to remove your data.
- **Future features:** anything involving external AI services or webcam signals will need separate privacy decisions, documented here before release.

## Roadmap

| Phase | Status |
|---|---|
| Telemetry collection | Done |
| Self-labeling | In progress |
| Feature engineering | Planned |
| Rule-based state inference | Planned |
| ML classifier | Planned |
| LLM error insight | Planned |
| Webcam fusion (optional) | Planned |

## Getting started

**Requirements:** Node.js, npm, Git, and Visual Studio Code.

1. Clone the repository: `git clone https://github.com/RehatVault/DevSense.git`
2. Move into the folder and install dependencies: `cd DevSense` then `npm install`
3. Open the folder in VS Code
4. Press `F5` to launch the Extension Development Host
5. In the new window, open a project folder (needed for task tracking), then start editing files
6. Find `devsense-log.jsonl` in the extension's global storage folder to see your events

## Limitations

- Inferred replacements are heuristic estimates, not guaranteed user intent.
- Event ordering is guaranteed within each write batch, not across the whole log.
- Telemetry alone does not establish anyone's emotional or cognitive state.
- Early development: data comes from a single developer, so results will not generalise to others.

## Development log

See [docs/development-log.md](docs/development-log.md).
````