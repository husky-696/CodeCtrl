import { getProjectByName, removeProjectFromRegistry } from '../lib/registry.js';

export default async function removeCommand(name) {
  const project = await getProjectByName(name);
  if (!project) {
    console.error(`Error: Project '${name}' not found in the registry.`);
    return;
  }

  await removeProjectFromRegistry(name);
  console.log(`Successfully removed '${name}' from tracking. (Local files are untouched)`);
}
