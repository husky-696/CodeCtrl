import fs from 'fs-extra';
import inquirer from 'inquirer';
import path from 'path';
import { getProjectByName, addOrUpdateProject } from '../lib/registry.js';

export default async function archiveCommand(name) {
  const project = await getProjectByName(name);

  if (!project) {
    console.error(`Error: Project '${name}' not found in registry.`);
    return;
  }

  if (project.status === 'archived') {
    console.log(`Project '${name}' is already archived (local folder is gone).`);
    return;
  }

  const targetPath = project.originalPath;

  if (!(await fs.pathExists(targetPath))) {
    console.warn(`Warning: Local path '${targetPath}' does not exist.`);
    // Still update status since it's practically archived
    project.status = 'archived';
    await addOrUpdateProject(project);
    console.log('Status updated to archived in registry.');
    return;
  }

  const { confirmDelete } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'confirmDelete',
      message: `Are you sure you want to delete the local folder for '${name}'? (${targetPath})`,
      default: false,
    }
  ]);

  if (confirmDelete) {
    console.log(`Deleting local folder: ${targetPath}`);
    await fs.remove(targetPath);
    
    project.status = 'archived';
    await addOrUpdateProject(project);
    console.log(`Project '${name}' successfully archived.`);

    // If we're currently in that directory in the REPL, the caller should handle navigation
  } else {
    console.log('Archiving cancelled.');
  }
}
