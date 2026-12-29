# Development Log

## Phase 1: Telemetry Collection Foundation

**Status:** Completed (December 2026)

### Objective

Build the telemetry infrastructure needed to observe and record developer activity inside Visual Studio Code, without interrupting the developer's workflow.

### Implemented features

1. **Text activity tracking:** captures insertion, deletion, and replacement events, with file, language, timestamp, and change information.
2. **Inferred replacement detection:** uses deletion followed by insertion patterns, with inactivity-based timing, to identify likely replacements. Raw events are preserved alongside inferred ones.
3. **File save tracking:** records when a file is saved.
4. **Diagnostic tracking:** captures severity, message, file, and source range.
5. **Active editor tracking:** records transitions between files and suppresses duplicate events when the active file has not changed.
6. **Task execution tracking:** captures task start and completion, with task name and exit code when available.
7. **Event buffering and JSONL logging:** events are buffered, flushed periodically to a JSONL file, preserved on write failure for the next flush, flushed once more on deactivation, and sorted chronologically within each batch.

### Data storage

Telemetry is stored locally as JSON Lines. Each line is one event, which suits later processing with Python and Pandas.

### Testing and validation

Tested: insertion, deletion, replacement, inferred replacement, saves, diagnostics, editor transitions, task start and completion, periodic flushing, final flush on shutdown, and TypeScript compilation.

### Known limitations

- Inferred replacements are heuristic estimates, not guaranteed representations of user intent.
- Ordering is guaranteed within each write batch, not necessarily across the whole log.
- The telemetry does not independently establish emotional or cognitive state.

## Phase 2: Self-Labeling System

**Status:** In progress

### Session Identification

DevSense now assigns a unique UUID to every VS Code Extension Host session using `crypto.randomUUID()`.

**Implemented:**
- Generates a new `sessionId` whenever the extension activates.
- Attaches the same ID to every telemetry event.
- Supports grouping events by coding session during data analysis.
- Generates a new ID after restarting the Extension Host.

**Tested:**
- Verified session IDs across all seven telemetry event types.
- Confirmed that events within one session share the same ID.
- Confirmed that restarting the Extension Host generates a different ID.

This enables session-based analysis and helps prevent events from separate coding sessions from being treated as one continuous sequence.

### Self-Labeling

DevSense includes a self-labeling system that collects subjective feedback about the developer's current coding experience.

#### 1. Self-Reported Labels

Five labels are available:

| Label | Meaning |
|---|---|
| `flow` | Deeply focused and making progress. |
| `stuck` | Unable to figure out the next step or solve the current problem. |
| `frustrated` | Feeling irritated due to repeated attempts, errors, or unexpected behaviour. |
| `tired` | Experiencing mental or physical fatigue while coding. |
| `neutral` | Having an ordinary coding experience without significant difficulty or unusually high focus. |

Label definitions and usage guidelines are maintained in [`docs/labels.md`](docs/labels.md).

#### 2. Automatic Self-Labeling

- DevSense periodically checks developer activity.
- A label prompt is displayed after at least one minute of inactivity.
- The activity check runs every 30 seconds.
- Developers can select a label or dismiss the prompt without recording a label.

#### 3. Manual Self-Labeling

A DevSense status bar button allows developers to report their current state at any time.

Clicking the button opens the same five-option label selection menu used by the automatic prompt.

#### 4. Data Collection

Self-reported labels are stored as JSONL events alongside existing telemetry.

Each label event contains:
- Timestamp
- Session ID
- Event type (`label`)
- Selected label

**Important:** These labels represent subjective self-reports. They are reference signals for later analysis, not objective measurements of a developer's emotional or cognitive state.