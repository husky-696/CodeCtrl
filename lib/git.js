import { exec } from 'child_process';
import util from 'util';

const execAsync = util.promisify(exec);

export async function checkIsGitRepo(projectPath) {
  try {
    await execAsync('git rev-parse --is-inside-work-tree', { cwd: projectPath });
    return true;
  } catch (e) {
    return false;
  }
}

export async function initGitRepo(projectPath) {
  await execAsync('git init', { cwd: projectPath });
  await execAsync('git branch -M main', { cwd: projectPath }).catch(() => {}); // Optional rename, ignore err
}

export async function commitAll(projectPath, commitMessage = 'Auto-commit from CodeCtrl') {
  await execAsync('git add .', { cwd: projectPath });
  try {
    await execAsync(`git commit -m "${commitMessage}"`, { cwd: projectPath });
  } catch (e) {
    // If there's nothing to commit, it will throw an error, which is fine
    if (e.stdout && !e.stdout.includes('nothing to commit')) {
      throw e;
    }
  }
}

export async function getRemotes(projectPath) {
  const { stdout } = await execAsync('git remote -v', { cwd: projectPath });
  const remotes = {};
  stdout.trim().split('\n').forEach((line) => {
    if (line) {
      const parts = line.split('\t');
      if (parts.length >= 2) {
        const name = parts[0];
        const url = parts[1].split(' ')[0]; // remove (fetch) or (push)
        remotes[name] = url;
      }
    }
  });
  return remotes;
}

export async function addRemote(projectPath, remoteName, url) {
  await execAsync(`git remote add ${remoteName} ${url}`, { cwd: projectPath });
}

import { spawn } from 'child_process';

// helper for running interactive commands
function spawnAsync(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    child.on('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`Command "${command} ${args.join(' ')}" exited with logic code ${code}`));
    });
    child.on('error', reject);
  });
}

export async function pushToRemote(projectPath, remoteName = 'origin') {
  // Check the current branch
  let branch = 'main';
  try {
    const { stdout } = await execAsync('git branch --show-current', { cwd: projectPath });
    if (stdout.trim()) branch = stdout.trim();
  } catch (e) {}

  await spawnAsync('git', ['push', '-u', remoteName, branch], { cwd: projectPath });
}

export async function cloneRepo(url, targetPath) {
  const { resolve, dirname } = await import('path');
  await spawnAsync('git', ['clone', url, targetPath], { cwd: dirname(resolve(targetPath)) });
}
