
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

const LABEL_INTERVAL = 5* 60 * 1000;
const IDLE_THRESHOLD = 60 * 1000;

interface TextChangeEvent {
    timestamp: number;
    sessionId: string;
    file: string;
    language: string;
    type: 'insertion' | 'deletion' | 'replacement';
    text: string;
    rangeLength: number;
}

interface SaveEvent {
    timestamp: number;
    sessionId: string;
    file: string;
    language: string;
    type: 'save';
}

interface DiagnosticEvent {
    timestamp: number;
    sessionId: string;
    file: string;
    language?: string;
    type: 'diagnostic';
    severity: number;
    message: string;
    range: {
        start: {
            line: number;
            character: number;
        };
        end: {
            line: number;
            character: number;
        };
    };
}

interface ActiveEditorChangeEvent {
    timestamp: number;
    sessionId: string;
    previousFile?: string;
    file: string;
    language: string;
    type: 'activeEditorChange';
}

interface InferredReplacementEvent {
    timestamp: number;
    sessionId: string;
    file: string;
    language: string;
    type: 'inferredReplacement';
    deletedLength: number;
    insertedText: string;
}

interface TaskStartEvent {
    timestamp: number;
    sessionId: string;
    type: 'taskStart';
    taskName: string;
}

interface TaskEndEvent {
    timestamp: number;
    sessionId: string;
    type: 'taskEnd';
    taskName: string;
    exitCode: number | undefined;
}

interface LabelEvent {
    timestamp: number;
    sessionId: string;
    type: "label";
    label: string;
}

type DevSenseEvent =
    | TextChangeEvent
    | SaveEvent
    | DiagnosticEvent
    | ActiveEditorChangeEvent
    | InferredReplacementEvent
    | TaskStartEvent
    | TaskEndEvent
    | LabelEvent;


// Shared variables

let isFlushing = false;
let flushTimer: NodeJS.Timeout | undefined;
let flushPromise: Promise<void> | undefined;

let eventBuffer: DevSenseEvent[] = [];
let logFilePath: string | undefined;
let sessionId: string;

let pendingDeletion: {
    timestamp: number;
    file: string;
    language: string;
    deletedLength: number;
    insertedText: string;
} | undefined;

let replacementTimer: NodeJS.Timeout | undefined;
let labelTimer: NodeJS.Timeout | undefined;
let lastActivityTime = Date.now();
let popupOpen = false;

// Finalize inferred replacement

function finalizeInferredReplacement() {
    if (!pendingDeletion) {
        return;
    }

    if (pendingDeletion.insertedText.length > 0) {
        const inferredEvent: InferredReplacementEvent = {
            timestamp: Date.now(),
            file: pendingDeletion.file,
            language: pendingDeletion.language,
            type: 'inferredReplacement',
            deletedLength: pendingDeletion.deletedLength,
            insertedText: pendingDeletion.insertedText,
            sessionId: sessionId
        };

        eventBuffer.push(inferredEvent);

        console.log("Inferred replacement:", inferredEvent);
    }

    pendingDeletion = undefined;
    replacementTimer = undefined;
}

async function showLabelQuickPick(): Promise<string | undefined> {
    const label = await vscode.window.showQuickPick(
        ["flow", "stuck", "frustrated", "tired", "neutral"],
        {
            placeHolder: "How are you feeling right now?"
        }
    );

    if (label === undefined) {
        return;
    }

    const eventData: LabelEvent = {
        timestamp: Date.now(),
        sessionId: sessionId,
        type: "label",
        label: label
    };

    eventBuffer.push(eventData);
}


function startLabelTimer() {
    labelTimer = setInterval(async () => {
        if (popupOpen) {
            return;
        }

        const idleTime = Date.now() - lastActivityTime;

        if (idleTime < IDLE_THRESHOLD) {
            return;
        }

        popupOpen = true;

        try {
            await showLabelQuickPick();
        } finally {
            popupOpen = false;
        }

    }, 30 * 1000);
}



// Extension activation

export function activate(context: vscode.ExtensionContext) {
    sessionId = crypto.randomUUID();
    console.log("DevSense Session ID:", sessionId);
    startLabelTimer();

    const labelCommand = vscode.commands.registerCommand(
    'devsense.labelNow',
    async () => {
        if (popupOpen) {
            return;
        }

        popupOpen = true;

        try {
            await showLabelQuickPick();
        } finally {
            popupOpen = false;
        }
    }
);

const statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    100
);

statusBarItem.text = "$(pulse) DevSense";
statusBarItem.tooltip = "Click to label your current coding state";
statusBarItem.command = "devsense.labelNow";

statusBarItem.show();

context.subscriptions.push(statusBarItem);

context.subscriptions.push(labelCommand);

    const storagePath = context.globalStorageUri.fsPath;

    fs.mkdirSync(storagePath, { recursive: true });

    logFilePath = path.join(storagePath, 'devsense-log.jsonl');

    console.log("Log file path:", logFilePath);
    console.log('Congratulations, your extension "devsense" is now active!');


    // Periodic event flushing

    flushTimer = setInterval(() => {

        console.log("Flush timer running");

        if (isFlushing || eventBuffer.length === 0) {
            return;
        }

        if (!logFilePath) {
            console.log("Log file path is not initialized");
            return;
        }

        console.log("Buffer has events:", eventBuffer.length);

        isFlushing = true;

        const batch = eventBuffer.splice(0, eventBuffer.length);

        // Write events in chronological order
        batch.sort((a, b) => a.timestamp - b.timestamp);

        const jsonData = batch
            .map(event => JSON.stringify(event))
            .join('\n') + '\n';

        flushPromise = fs.promises.appendFile(
            logFilePath,
            jsonData,
            { encoding: 'utf8' }
        )
            .then(() => {
                console.log("Events flushed to file");
            })
            .catch((error) => {
                console.log("Failed to flush events:", error);
                eventBuffer.unshift(...batch);
            })
            .finally(() => {
                isFlushing = false;
                flushPromise = undefined;
            });

    }, 2000);


    // Hello World command

    const disposable = vscode.commands.registerCommand(
        'devsense.helloWorld',
        () => {
            vscode.window.showInformationMessage('Hello World from DevSense!');
        }
    );

    context.subscriptions.push(disposable);


    // Text change listener

    const changeListener = vscode.workspace.onDidChangeTextDocument((event) => {
        lastActivityTime = Date.now();

        const timestamp = Date.now();

        console.log('Document changed at:', timestamp);
        console.log('content changes:', event.contentChanges);

        for (const change of event.contentChanges) {

            const file = event.document.fileName;
            const language = event.document.languageId;

            console.log('Document:', file);
            console.log('Language ID:', language);

            // Do not combine edits from different files

            if (pendingDeletion && pendingDeletion.file !== file) {
                if (replacementTimer) {
                    clearTimeout(replacementTimer);
                }

                finalizeInferredReplacement();
            }

            let type: 'insertion' | 'deletion' | 'replacement';

            if (change.rangeLength === 0 && change.text.length > 0) {

                type = 'insertion';

                console.log('INSERTION PERFORMED', change.text);

            } else if (change.rangeLength > 0 && change.text.length === 0) {

                type = 'deletion';

                console.log('DELETION PERFORMED', change.rangeLength);

                // Combine consecutive deletions in the same file

                if (pendingDeletion && pendingDeletion.file === file && pendingDeletion.insertedText.length === 0) {
                    pendingDeletion.deletedLength += change.rangeLength;
                } else {
                    if (pendingDeletion) {
                        if (replacementTimer) {
                            clearTimeout(replacementTimer);
                        }
                        finalizeInferredReplacement();
                    }

                    pendingDeletion = {
                        timestamp: timestamp,
                        file: file,
                        language: language,
                        deletedLength: change.rangeLength,
                        insertedText: ''
                    };
                }

                // Allow time for replacement typing to begin

                if (replacementTimer) {
                    clearTimeout(replacementTimer);
                }

                replacementTimer = setTimeout(() => {
                    finalizeInferredReplacement();
                }, 3000);

            } else if (change.rangeLength > 0 && change.text.length > 0) {

                type = 'replacement';

                console.log(
                    'REPLACEMENT PERFORMED',
                    change.rangeLength,
                    change.text
                );

            } else {
                continue;
            }

            // Preserve the original raw event

            const eventData: TextChangeEvent = {
                timestamp: timestamp,
                sessionId: sessionId,
                file: file,
                language: language,
                type: type,
                text: change.text,
                rangeLength: change.rangeLength
            };

            eventBuffer.push(eventData);


            // Accumulate insertions following a deletion

            if (type === 'insertion' && pendingDeletion) {

                pendingDeletion.insertedText += change.text;

                if (replacementTimer) {
                    clearTimeout(replacementTimer);
                }

                // Finalize after 700 ms of inactivity

                replacementTimer = setTimeout(() => {
                    finalizeInferredReplacement();
                }, 700);

            } else if (type === 'replacement' && pendingDeletion) {

                pendingDeletion.insertedText += change.text;

                if (replacementTimer) {
                    clearTimeout(replacementTimer);
                }

                replacementTimer = setTimeout(() => {
                    finalizeInferredReplacement();
                }, 700);
            }
        }
    });

    context.subscriptions.push(changeListener);


    // Diagnostics listener

    const diagnostixListener = vscode.languages.onDidChangeDiagnostics((event) => {

        console.log("Diagnostics URI:", event.uris);

        for (const uri of event.uris) {

            const diagnostics = vscode.languages.getDiagnostics(uri);

            console.log("Diagnostics for URI:", uri.fsPath, diagnostics);

            for (const diagnostic of diagnostics) {

                console.log("Diagnostic message:", diagnostic.message);
                console.log("Diagnostic severity:", diagnostic.severity);
                console.log("Diagnostic range:", diagnostic.range);

                const document = vscode.workspace.textDocuments.find(
                    document => document.uri.toString() === uri.toString()
                );

                const eventData: DiagnosticEvent = {
                    timestamp: Date.now(),
                    sessionId: sessionId,
                    file: uri.fsPath,
                    language: document?.languageId,
                    type: 'diagnostic',
                    severity: diagnostic.severity,
                    message: diagnostic.message,
                    range: {
                        start: {
                            line: diagnostic.range.start.line,
                            character: diagnostic.range.start.character
                        },
                        end: {
                            line: diagnostic.range.end.line,
                            character: diagnostic.range.end.character
                        }
                    }
                };

                eventBuffer.push(eventData);
            }
        }
    });

    context.subscriptions.push(diagnostixListener);


    // Save listener

    const textSaveListener = vscode.workspace.onDidSaveTextDocument((document) => {

        console.log("Document saved:", document.fileName);
        console.log("path:", document.uri.fsPath);

        const eventData: SaveEvent = {
            timestamp: Date.now(),
            sessionId: sessionId,
            file: document.uri.fsPath,
            type: 'save',
            language: document.languageId
        };

        eventBuffer.push(eventData);
    });

    context.subscriptions.push(textSaveListener);


    // Workspace and active editor tracking

    const folder = vscode.workspace.workspaceFolders;

    console.log("Workspace folders:", folder);

    let previousEditor = vscode.window.activeTextEditor;

    const activeEditorListener = vscode.window.onDidChangeActiveTextEditor((editor) => {

        console.log("previous editor:", previousEditor?.document.fileName);
        console.log("Active editor:", editor?.document.fileName);

        if (editor) {

            const previousFile = previousEditor?.document.uri.fsPath;
            const currentFile = editor.document.uri.fsPath;

            // Record only actual file changes

            if (previousFile !== currentFile) {

                const eventData: ActiveEditorChangeEvent = {
                    timestamp: Date.now(),
                    sessionId: sessionId,
                    previousFile: previousFile,
                    file: currentFile,
                    language: editor.document.languageId,
                    type: 'activeEditorChange'
                };

                eventBuffer.push(eventData);
            }

            previousEditor = editor;
        }
    });

    context.subscriptions.push(activeEditorListener);


    // Task process start and end listeners

    const taskStartListener = vscode.tasks.onDidStartTaskProcess((event) => {

        const taskEvent: TaskStartEvent = {
            timestamp: Date.now(),
            type: 'taskStart',
            taskName: event.execution.task.name,
            sessionId: sessionId
        };

        eventBuffer.push(taskEvent);

        console.log("Task process started:", taskEvent);
    });

    const taskEndListener = vscode.tasks.onDidEndTaskProcess((event) => {

        const taskEvent: TaskEndEvent = {
            timestamp: Date.now(),
            sessionId: sessionId,
            type: 'taskEnd',
            taskName: event.execution.task.name,
            exitCode: event.exitCode
        };

        eventBuffer.push(taskEvent);

        console.log("Task process ended:", taskEvent);
    });

    context.subscriptions.push(taskStartListener, taskEndListener);
}


// Extension deactivation

export async function deactivate() {

    // Stop periodic flushing

    if (flushTimer) {
        clearInterval(flushTimer);
    }

    // Finish any pending replacement tracking

    if (replacementTimer) {
        clearTimeout(replacementTimer);
    }

    finalizeInferredReplacement();

    // Wait for any ongoing file write

    if (flushPromise) {
        await flushPromise;
    }

    if (labelTimer) {
    clearInterval(labelTimer);
    labelTimer = undefined;
}

    // Flush remaining events

    if (eventBuffer.length > 0 && logFilePath) {

        const batch = eventBuffer.splice(0, eventBuffer.length);

        // Write events in chronological order
        batch.sort((a, b) => a.timestamp - b.timestamp);

        const jsonData = batch
            .map(event => JSON.stringify(event))
            .join('\n') + '\n';

        try {
            await fs.promises.appendFile(
                logFilePath,
                jsonData,
                { encoding: 'utf8' }
            );

            console.log("Final events flushed to file");

        } catch (error) {

            eventBuffer.unshift(...batch);

            console.log("Final flush failed:", error);
        }
    }
}
