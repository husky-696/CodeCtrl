import { loadRegistry } from '../lib/registry.js';
import Table from 'cli-table3';
import chalk from 'chalk';

export default async function listCommand() {
  const registry = await loadRegistry();

  if (registry.projects.length === 0) {
    console.log(chalk.yellow('No tracked projects found.'));
    return;
  }

  const table = new Table({
    head: [
      chalk.cyan('Name'),
      chalk.cyan('Status'),
      chalk.cyan('Path'),
      chalk.cyan('Remote'),
      chalk.cyan('Last Backup')
    ],
    wordWrap: true
  });

  registry.projects.forEach((p) => {
    table.push([
      p.name,
      p.status === 'archived' ? chalk.red(p.status) : chalk.green(p.status),
      p.originalPath,
      p.remoteUrl || chalk.gray('None'),
      p.lastBackupDate || chalk.gray('Unknown')
    ]);
  });

  console.log(chalk.bold('Tracked Projects:'));
  console.log(table.toString());
}
