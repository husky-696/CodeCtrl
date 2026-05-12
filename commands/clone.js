import inquirer from 'inquirer';
import path from 'path';
import ora from 'ora';
import chalk from 'chalk';
import { getGithubToken } from '../lib/registry.js';
import { getRemoteRepos } from '../lib/github.js';
import { cloneRepo } from '../lib/git.js';

export default async function cloneCommand(currentPath) {
  const token = await getGithubToken();
  if (!token) {
    console.error(chalk.red('Error: You must login first to fetch remote GitHub repos! Run: login'));
    return;
  }

  const fetchSpinner = ora('Fetching your GitHub repositories...').start();
  try {
    const repos = await getRemoteRepos(token);
    fetchSpinner.succeed('Repositories fetched.');

    if (repos.length === 0) {
      console.log(chalk.yellow('No repositories found on your GitHub account.'));
      return;
    }

    const { selectedRepo } = await inquirer.prompt([
      {
        type: 'list',
        name: 'selectedRepo',
        message: 'Select a repository to clone to your current directory:',
        choices: repos.map(r => ({
          name: `${r.name} ${r.private ? '(Private)' : '(Public)'} - Last updated: ${new Date(r.updated_at).toLocaleDateString()}`,
          value: r
        }))
      }
    ]);

    const targetPath = path.resolve(currentPath, selectedRepo.name);
    const cloneSpinner = ora(`Cloning ${chalk.cyan(selectedRepo.name)} into ${chalk.cyan(targetPath)}...`).start();
    await cloneRepo(selectedRepo.clone_url, targetPath);
    cloneSpinner.succeed(chalk.green(`Successfully cloned into ${targetPath}`));

  } catch (e) {
    // If spinner exists but isn't accessible here easily, we could check for it, but fetchSpinner was succeeded above.
    console.error(chalk.red('Failed to fetch/clone repository:'), e.message);
  }
}
