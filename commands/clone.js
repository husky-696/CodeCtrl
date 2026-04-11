import inquirer from 'inquirer';
import path from 'path';
import { getGithubToken } from '../lib/registry.js';
import { getRemoteRepos } from '../lib/github.js';
import { cloneRepo } from '../lib/git.js';

export default async function cloneCommand(currentPath) {
  const token = await getGithubToken();
  if (!token) {
    console.error('Error: You must login first to fetch remote GitHub repos! Run: login');
    return;
  }

  console.log('Fetching your GitHub repositories...');
  try {
    const repos = await getRemoteRepos(token);
    
    if (repos.length === 0) {
      console.log('No repositories found on your GitHub account.');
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
    console.log(`Cloning ${selectedRepo.name} into ${targetPath}...`);
    await cloneRepo(selectedRepo.clone_url, targetPath);
    console.log(`Successfully cloned into ${targetPath}`);

  } catch (e) {
    console.error('Failed to clone repository:', e.message);
  }
}
