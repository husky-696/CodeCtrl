#!/usr/bin/env node

import { program } from 'commander';
import saveCommand from './commands/save.js';
import listCommand from './commands/list.js';
import restoreCommand from './commands/restore.js';
import loginCommand from './commands/login.js';
import removeCommand from './commands/remove.js';
import archiveCommand from './commands/archive.js';
import startRepl from './lib/repl.js';

program
  .name('codectrl')
  .description('CLI tool to archive coding projects safely')
  .version('1.0.0');

program
  .command('login')
  .description('Authenticate with a GitHub Personal Access Token.')
  .action(() => {
    loginCommand();
  });

program
  .command('save <path>')
  .description('Prepare, commit, push, and optionally archive a project.')
  .action((currPath) => {
    saveCommand(currPath);
  });

program
  .command('list')
  .description('Show all tracked projects from the local registry with their status.')
  .action(() => {
    listCommand();
  });

program
  .command('restore <name>')
  .description('Clone a previously archived project back from its remote repository.')
  .action((name) => {
    restoreCommand(name);
  });

program
  .command('remove <name>')
  .description('Stop tracking an archived or local project record.')
  .action((name) => {
    removeCommand(name);
  });

program
  .command('archive <name>')
  .description('Delete local project files for an already tracked project.')
  .action((name) => {
    archiveCommand(name);
  });

if (process.argv.slice(2).length === 0) {
  startRepl();
} else {
  program.parse(process.argv);
}
