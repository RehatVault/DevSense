// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {
	const storagePath = context.globalStorageUri.fsPath;
	fs.mkdirSync(storagePath, { recursive: true });
	console.log ("storagePath:", storagePath);
	// Create the log file path
	const logFilePath = path.join(storagePath, 'devsense-log.jsonl');
	const eventBuffer: any[] = [];
	const flushTimer = setInterval(() => {
		console.log("Flush timer running");
		if (eventBuffer.length ===0) {
			return;
		} else {
			console.log("Buffer has events:", eventBuffer.length);

			const jsonData = eventBuffer
				.map(event => JSON.stringify(event))
				.join('\n') + '\n';

			fs.promises.appendFile(logFilePath, jsonData, { encoding: 'utf8' })
			.then(() => {
				console.log("Events flushed to file");
				eventBuffer.length = 0; // Clear the buffer after successful flush
			})
			.catch((error) => {
				console.log("Failed to flush events:", error);
			});
		}
	},2000);

	console.log('Log file path:', logFilePath);
	// Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('Congratulations, your extension "devsense" is now active!');

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const disposable = vscode.commands.registerCommand('devsense.helloWorld', () => {
		// The code you place here will be executed every time your command is executed
		// Display a message box to the user
		vscode.window.showInformationMessage('Hello World from DevSense!');
	});

	context.subscriptions.push(disposable);

	const changeListener = vscode.workspace.onDidChangeTextDocument((event) => {
		const timestamp = Date.now();

		console.log('Document changed at:', timestamp);
		console.log('content changes:',  event.contentChanges);

		for(const change of event.contentChanges) {
			console.log('Document:', event.document.fileName)
			console.log('Language ID:', event.document.languageId);

			// Determine the type of change
			let type = '';

			if (change.rangeLength===0 && change.text!==''){
				type = 'insertion';
				console.log('INSERTION PERFORMED', change.text);
			}else if (change.rangeLength>0&& change.text===''){
				type = 'deletion';
				console.log('DELETION PERFORMED', change.rangeLength);
			}else{
				type = 'replacement';
				console.log('REPLACEMENT PERFORMED', change.rangeLength, change.text);
			}

			const eventData = {
				timestamp: timestamp,
				file: event.document.fileName,
				language: event.document.languageId,
				type: type,
				text: change.text,
				rangeLength: change.rangeLength
			};

			eventBuffer.push(eventData);
		}
	});

	context.subscriptions.push(changeListener);

	const diagnostixListener = vscode.languages.onDidChangeDiagnostics((event) => {
		console.log("Diagnostics URI:", event.uris);

		for(const uri of event.uris) {
			const diagnostics =vscode.languages.getDiagnostics(uri);//api call to get diagnostics for the given URI
			console.log("Diagnostics for URi:", uri.fsPath, diagnostics);

			for (const diagnostic of diagnostics) {
				console.log("Diagnostic message:", diagnostic.message);
				console.log("Diagnostic severity:", diagnostic.severity);
				console.log("Diagnostic range:", diagnostic.range);

				const eventData = {
					timestamp: Date.now(),
					file: uri.fsPath,
					type: 'diagnostic',
					severity: diagnostic.severity,
					message: diagnostic.message,
					range: diagnostic.range
				};

				eventBuffer.push(eventData);
			}
		}
	});

	context.subscriptions.push(diagnostixListener);

	const textSaveListener = vscode.workspace.onDidSaveTextDocument((document) => {
		console.log("Document saved:", document.fileName);
		console.log("path:", document.uri.fsPath);

		const eventData={
			timestamp: Date.now(),
			file: document.uri.fsPath,
			type: 'save',
			language: document.languageId
		};

		eventBuffer.push(eventData);
	});

	context.subscriptions.push(textSaveListener);

	const folder = vscode.workspace.workspaceFolders;
	console.log("Workspace folders:", folder);

	let previousEditor = vscode.window.activeTextEditor;

	const activeEditorListener = vscode.window.onDidChangeActiveTextEditor((editor) => {
		console.log("previous editor:", previousEditor?.document.fileName);
		console.log("Active editor:", editor?.document.fileName);

		if (editor) {
			const eventData = {
				timestamp: Date.now(),
				previousFile: previousEditor?.document.uri.fsPath,
				file: editor.document.uri.fsPath,
				language: editor.document.languageId,
				type: 'activeEditorChange',
			};

			eventBuffer.push(eventData);
		}

		previousEditor = editor;
	});

	context.subscriptions.push(activeEditorListener);
const taskProcessListener = vscode.tasks.onDidStartTaskProcess((event) => {
	console.log("Task process started:", event);
});

context.subscriptions.push(taskProcessListener);
}
// This method is called when your extension is deactivated
export function deactivate() {}