import fs from 'fs-extra';
import path from 'path';
import inquirer from 'inquirer';
import { checkIsGitRepo, initGitRepo, commitAll, getRemotes, addRemote, pushToRemote } from '../lib/git.js';
import { addOrUpdateProject, getGithubToken, setGithubToken } from '../lib/registry.js';
import { verifyToken, createRepo } from '../lib/github.js';

export default async function saveCommand(targetPath) {
  const projectPath = path.resolve(targetPath || process.cwd());

  try {
    // 1. Verify folder exists and is valid
    const stats = await fs.stat(projectPath).catch(() => null);
    if (!stats || !stats.isDirectory()) {
      console.error(`Error: Path '${projectPath}' does not exist or is not a directory.`);
      process.exit(1);
    }

    const projectName = path.basename(projectPath);

    console.log(`Starting CodeCtrl save for project: ${projectName}`);

    // Fetch Token Logic
    let token = await getGithubToken();
    let githubUser = null;
    if (token) {
      try {
        githubUser = await verifyToken(token);
      } catch (e) {
        console.warn('Saved GitHub token is invalid. Proceeding without it.');
        token = null;
      }
    }

    // 2. Check if git repo
    const isGit = await checkIsGitRepo(projectPath);
    if (!isGit) {
      console.log('Not a git repository. Initializing git...');
      await initGitRepo(projectPath);
    }

    // 3. Stage and commit all
    console.log('Staging and committing files...');
    await commitAll(projectPath);

    // 4. Check for remotes
    const remotes = await getRemotes(projectPath);
    let remoteUrl = remotes['origin'] || Object.values(remotes)[0];

    // If no remote, try to create it natively!
    if (!remoteUrl) {
      if (!token) {
        console.log('No GitHub connection found in registry.');
        const answers = await inquirer.prompt([
          {
            type: 'password',
            name: 'newToken',
            message: 'Enter a GitHub Personal Access Token (PAT) to automate repo creation:',
          }
        ]);
        if (answers.newToken) {
          try {
            githubUser = await verifyToken(answers.newToken);
            token = answers.newToken;
            await setGithubToken(token);
            console.log(`Successfully connected to GitHub as: ${githubUser}`);
          } catch (e) {
            console.error('Invalid token. Aborting automated creation.');
          }
        }
      }

      if (token && githubUser) {
        console.log(`Automatically creating a private repository "${projectName}" on GitHub...`);
        try {
          const cloneUrl = await createRepo(token, projectName);
          remoteUrl = cloneUrl;
        } catch (e) {
          console.error(`Failed to create repo via API: ${e.message}`);
          console.error('Check if the repository already exists or if your token has "repo" permissions.');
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

      console.log('Adding remote "origin"...');
      await addRemote(projectPath, 'origin', remoteUrl);
    } else {
      console.log(`Found existing remote: ${remoteUrl}`);
    }

    // Rewrite the push action if we have a token, to bypass prompts cleanly!
    let pushUrl = remoteUrl;
    if (token && pushUrl.startsWith('https://github.com/')) {
        // Embed terminal credentials so the terminal NEVER asks for manual typing!
        pushUrl = pushUrl.replace('https://github.com/', `https://${githubUser}:${token}@github.com/`);
        // Instead of modifying the repo config permanently, we can push explicitly using the URL.
        // But pushToRemote uses origin by default. Instead we can change the URL temporarily.
        console.log('Using saved GitHub Token to silently push without prompting for password...');
        await fs.remove(path.join(projectPath, '.git/credentials')).catch(()=>{}); // force ignore local override
    }

    // 5. Push to remote
    console.log('Pushing to remote...');
    try {
      if (token && pushUrl.startsWith('https://')) {
          const { stdout } = await execAsync('git branch --show-current', { cwd: projectPath });
          const branch = stdout.trim() || 'main';
          const { spawn } = await import('child_process');
          const spawnAsync = (command, args, options = {}) => new Promise((resolve, reject) => {
            const child = spawn(command, args, { stdio: 'inherit', ...options });
            child.on('close', code => code === 0 ? resolve() : reject(new Error(`Exit ${code}`)));
            child.on('error', reject);
          });
          // Push securely overriding the remote just for this execution
          await spawnAsync('git', ['push', '-u', pushUrl, branch], { cwd: projectPath });
      } else {
        await pushToRemote(projectPath);
      }
      console.log('Push confirmed successful.');
    } catch (e) {
      console.error('Error during push. Aborting archiving to keep files safe.');
      console.error(e.stderr || e.message);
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
      console.log('Deleting local folder...');
      await fs.remove(projectPath);
      console.log(`Folder ${projectPath} deleted.`);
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

    console.log('Project successfully saved and registered.');

  } catch (e) {
    console.error('An unexpected error occurred:', e.message);
  }
}

import { exec } from 'child_process';
import util from 'util';
const execAsync = util.promisify(exec);
