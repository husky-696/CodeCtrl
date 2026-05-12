import fs from 'fs-extra';
import path from 'path';
import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';
import { checkIsGitRepo, initGitRepo, commitAll, getRemotes, addRemote, pushToRemote } from '../lib/git.js';
import { addOrUpdateProject, getGithubToken, setGithubToken } from '../lib/registry.js';
import { verifyToken, createRepo } from '../lib/github.js';

export default async function saveCommand(targetPath) {
  const projectPath = path.resolve(targetPath || process.cwd());

  try {
    // 1. Verify folder exists and is valid
    const stats = await fs.stat(projectPath).catch(() => null);
    if (!stats || !stats.isDirectory()) {
      console.error(chalk.red(`Error: Path '${projectPath}' does not exist or is not a directory.`));
      process.exit(1);
    }

    const projectName = path.basename(projectPath);

    console.log(chalk.blue(`Starting CodeCtrl save for project: `) + chalk.bold(projectName));

    // Fetch Token Logic
    let token = await getGithubToken();
    let githubUser = null;
    if (token) {
      const tokenSpinner = ora('Verifying GitHub token...').start();
      try {
        githubUser = await verifyToken(token);
        tokenSpinner.succeed(`Authenticated as ${chalk.green(githubUser)}`);
      } catch (e) {
        tokenSpinner.warn(chalk.yellow('Saved GitHub token is invalid. Proceeding without it.'));
        token = null;
      }
    }

    // 2. Check if git repo
    const isGit = await checkIsGitRepo(projectPath);
    if (!isGit) {
      const gitSpinner = ora('Not a git repository. Initializing git...').start();
      await initGitRepo(projectPath);
      gitSpinner.succeed('Initialized git repository.');
    }

    // 3. Stage and commit all
    const commitSpinner = ora('Staging and committing files...').start();
    await commitAll(projectPath);
    commitSpinner.succeed('Files staged and committed.');

    // 4. Check for remotes
    const remotes = await getRemotes(projectPath);
    let remoteUrl = remotes['origin'] || Object.values(remotes)[0];

    // If no remote, try to create it natively!
    if (!remoteUrl) {
      if (!token) {
        console.log(chalk.yellow('No GitHub connection found in registry.'));
        const answers = await inquirer.prompt([
          {
            type: 'password',
            name: 'newToken',
            message: 'Enter a GitHub Personal Access Token (PAT) to automate repo creation:',
          }
        ]);
        if (answers.newToken) {
          const tokenSpinner = ora('Verifying new token...').start();
          try {
            githubUser = await verifyToken(answers.newToken);
            token = answers.newToken;
            await setGithubToken(token);
            tokenSpinner.succeed(`Successfully connected to GitHub as: ${chalk.green(githubUser)}`);
          } catch (e) {
            tokenSpinner.fail(chalk.red('Invalid token. Aborting automated creation.'));
          }
        }
      }

      if (token && githubUser) {
        const createSpinner = ora(`Automatically creating a private repository "${projectName}" on GitHub...`).start();
        try {
          const cloneUrl = await createRepo(token, projectName);
          remoteUrl = cloneUrl;
          createSpinner.succeed(`Created repository on GitHub.`);
        } catch (e) {
          createSpinner.fail(chalk.red(`Failed to create repo via API: ${e.message}`));
          console.error(chalk.yellow('Check if the repository already exists or if your token has "repo" permissions.'));
          process.exit(1);
        }
      }

      if (!remoteUrl) {
        const answers = await inquirer.prompt([
          {
            type: 'input',
            name: 'remoteUrl',
            message: 'No git remote found. Enter a remote URL to push to manually:',
            validate: (input) => input.length > 0 ? true : 'Remote URL cannot be empty.',
          }
        ]);
        remoteUrl = answers.remoteUrl;
      }

      const remoteSpinner = ora('Adding remote "origin"...').start();
      await addRemote(projectPath, 'origin', remoteUrl);
      remoteSpinner.succeed('Remote "origin" added.');
    } else {
      console.log(chalk.cyan(`Found existing remote: ${remoteUrl}`));
    }

    // Rewrite the push action if we have a token, to bypass prompts cleanly!
    let pushUrl = remoteUrl;
    if (token && pushUrl.startsWith('https://github.com/')) {
        // Embed terminal credentials so the terminal NEVER asks for manual typing!
        pushUrl = pushUrl.replace('https://github.com/', `https://${githubUser}:${token}@github.com/`);
        // Instead of modifying the repo config permanently, we can push explicitly using the URL.
        // But pushToRemote uses origin by default. Instead we can change the URL temporarily.
        console.log(chalk.gray('Using saved GitHub Token to silently push without prompting for password...'));
        await fs.remove(path.join(projectPath, '.git/credentials')).catch(()=>{}); // force ignore local override
    }

    // 5. Push to remote
    const pushSpinner = ora('Pushing to remote...').start();
    try {
      if (token && pushUrl.startsWith('https://')) {
          const { stdout } = await execAsync('git branch --show-current', { cwd: projectPath });
          const branch = stdout.trim() || 'main';
          const { spawn } = await import('child_process');
          const spawnAsync = (command, args, options = {}) => new Promise((resolve, reject) => {
            const child = spawn(command, args, { stdio: 'ignore', ...options }); // Ignore stdio so spinner stays clean
            child.on('close', code => code === 0 ? resolve() : reject(new Error(`Exit ${code}`)));
            child.on('error', reject);
          });
          // Push securely overriding the remote just for this execution
          await spawnAsync('git', ['push', '-u', pushUrl, branch], { cwd: projectPath });
      } else {
        await pushToRemote(projectPath);
      }
      pushSpinner.succeed('Push confirmed successful.');
    } catch (e) {
      pushSpinner.fail(chalk.red('Error during push. Aborting archiving to keep files safe.'));
      console.error(chalk.red(e.stderr || e.message));
      process.exit(1);
    }

    // 7. Ask whether to archive
    const { shouldArchive } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'shouldArchive',
        message: 'Do you want to archive this project (DELETE local folder)?',
        default: false,
      }
    ]);

    let status = 'local';
    if (shouldArchive) {
      const deleteSpinner = ora('Deleting local folder...').start();
      await fs.remove(projectPath);
      deleteSpinner.succeed(`Folder ${chalk.cyan(projectPath)} deleted.`);
      status = 'archived';
    }

    // 8. Update registry
    await addOrUpdateProject({
      name: projectName,
      originalPath: projectPath,
      remoteUrl,
      lastBackupDate: new Date().toISOString(),
      status,
    });

    console.log(chalk.green('Project successfully saved and registered.'));

  } catch (e) {
    console.error(chalk.red('An unexpected error occurred:'), e.message);
  }
}

import { exec } from 'child_process';
import util from 'util';
const execAsync = util.promisify(exec);
