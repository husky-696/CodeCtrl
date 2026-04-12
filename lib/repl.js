import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import path from 'path';
import fs from 'fs-extra';
import loginCommand from '../commands/login.js';
import saveCommand from '../commands/save.js';
import listCommand from '../commands/list.js';
import restoreCommand from '../commands/restore.js';
import cloneCommand from '../commands/clone.js';
import removeCommand from '../commands/remove.js';
import archiveCommand from '../commands/archive.js';

export default async function startRepl() {
  let currentPath = process.cwd();
  console.log('Welcome to CodeCtrl Interactive Mode!');
  console.log('Type "help" to see available commands, or "exit" to quit.');

  const cmdHistory = [];

  while (true) {
    const rl = readline.createInterface({ 
      input, 
      output, 
      history: cmdHistory,
      completer: (line) => {
        const completions = ['login', 'save', 'list', 'restore', 'path', 'cd', 'clone', 'remove', 'archive', 'exit', 'quit', 'help'];
        const hits = completions.filter((c) => c.startsWith(line));
        return [hits.length ? hits : completions, line];
      }
    });

    const answer = await rl.question(`\ncodectrl (${currentPath}) > `);
    // save updated history from readline instance explicitly
    cmdHistory.splice(0, cmdHistory.length, ...(rl.history || []));
    rl.close();

    const args = answer.trim().split(' ').filter(Boolean);
    if (args.length === 0) continue;

    const cmd = args[0];
    try {
      switch (cmd) {
        case 'help':
          console.log('Available Commands:');
          console.log('  login            Authenticate with GitHub PAT');
          console.log('  save [dir]       Save and archive current directory or [dir]');
          console.log('  list             Show all tracked local projects');
          console.log('  clone            Browse and clone remote GitHub repositories');
          console.log('  restore <name>   Restore an archived local project setup');
          console.log('  remove <name>    Stop tracking a project record');
          console.log('  archive <name>   Delete local files only for a tracked project');
          console.log('  path <dir>       Change working directory (alias: cd)');
          console.log('  exit, quit       Exit the CodeCtrl terminal');
          break;
        case 'login':
          await loginCommand();
          break;
        case 'clone':
          await cloneCommand(currentPath);
          break;
        case 'save':
          const target = args[1] ? path.resolve(currentPath, args[1]) : currentPath;
          await saveCommand(target);
          // if we saved and deleted the current path, fallback to parent directory
          if (!(await fs.pathExists(currentPath))) {
            currentPath = path.dirname(currentPath);
            process.chdir(currentPath);
          }
          break;
        case 'list':
          await listCommand();
          break;
        case 'restore':
          if (!args[1]) {
            console.log('Error: Please specify the project name. Example: restore my-project');
          } else {
            await restoreCommand(args[1]);
          }
          break;
        case 'remove':
          if (!args[1]) {
            console.log('Error: Please specify the project name. Example: remove my-project');
          } else {
            await removeCommand(args[1]);
          }
          break;
        case 'archive':
          if (!args[1]) {
            console.log('Error: Please specify the project name. Example: archive my-project');
          } else {
            await archiveCommand(args[1]);
            // If the deleted project was our current working directory
            if (!(await fs.pathExists(currentPath))) {
              console.log('Current directory deleted. Moving up...');
              currentPath = path.dirname(currentPath);
              process.chdir(currentPath);
            }
          }
          break;
        case 'path':
        case 'cd':
          if (!args[1]) {
            console.log(`Current path: ${currentPath}`);
          } else {
            const newPath = path.resolve(currentPath, args[1]);
            const stats = await fs.stat(newPath).catch(() => null);
            if (stats && stats.isDirectory()) {
              currentPath = newPath;
              process.chdir(newPath); // ensure global cwd matches
            } else {
              console.log(`Error: Directory not found -> ${newPath}`);
            }
          }
          break;
        case 'exit':
        case 'quit':
          console.log('Exiting CodeCtrl.');
          return;
        default:
          console.log(`Unknown command: ${cmd}. Type "help" for a list of commands.`);
      }
    } catch (e) {
      console.error('Error executing command:', e.message);
    }
  }
}
