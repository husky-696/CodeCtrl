import fs from 'fs-extra';
import path from 'path';
import { getProjectByName, addOrUpdateProject } from '../lib/registry.js';
import { cloneRepo } from '../lib/git.js';

export default async function restoreCommand(name) {
  const project = await getProjectByName(name);

  if (!project) {
    console.error(`Error: Project '${name}' not found in registry.`);
    return;
  }

  const targetPath = project.originalPath;

  if (await fs.pathExists(targetPath)) {
    console.error(`Error: Target directory '${targetPath}' already exists.`);
    return;
  }

  try {
    const parentDir = path.dirname(targetPath);
    await fs.ensureDir(parentDir);

    console.log(`Restoring project '${name}' to ${targetPath}...`);
    await cloneRepo(project.remoteUrl, targetPath);

    console.log('Project restored successfully.');

    // Update status in registry
    project.status = 'local';
    await addOrUpdateProject(project);

  } catch (e) {
    console.error('Failed to restore project:', e.stderr || e.message);
  }
}
