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

Adds session identification and developer self-reported labels, so observed behaviour can be associated with perceived experience.