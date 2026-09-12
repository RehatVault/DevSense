// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import * as fs from 'fs';

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

	console.log('Current directory:', process.cwd());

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
	let type = '';
	  if (change.rangeLength===0 && change.text!==''){
	console.log('INSERTION PERFORMED', change.text);
	  }else if (change.rangeLength>0&& change.text===''){
	console.log('DELETION PERFORMED', change.rangeLength);
	  }else{
	console.log('REPLACEMENT PERFORMED', change.rangeLength, change.text);
	  }
	  	const eventData = {
    timestamp: timestamp,
    file: event.document.fileName,
    language: event.document.languageId,
    type: '',
    text: change.text,
    rangeLength: change.rangeLength
};
   const jsonData = JSON.stringify(eventData) + '\n';

   fs.appendFile(
    'devsense-log.jsonl',
    jsonData,
    { encoding: 'utf8' },
    (error) => {
        if (error) {
            console.log('Failed to save event:', error);
        }
    }
);
	}
});

context.subscriptions.push(changeListener);
}

// This method is called when your extension is deactivated
export function deactivate() {}
