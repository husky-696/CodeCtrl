import { loadRegistry } from '../lib/registry.js';

export default async function listCommand() {
  const registry = await loadRegistry();

  if (registry.projects.length === 0) {
    console.log('No tracked projects found.');
    return;
  }

  console.log('Tracked Projects:\n-----------------');
  registry.projects.forEach((p) => {
    console.log(`Name:   ${p.name}`);
    console.log(`Status: ${p.status}`);
    console.log(`Path:   ${p.originalPath}`);
    console.log(`Remote: ${p.remoteUrl}`);
    console.log(`Last Backup: ${p.lastBackupDate}`);
    console.log('-----------------');
  });
}
