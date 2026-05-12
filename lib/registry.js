import fs from 'fs-extra';
import path from 'path';
import os from 'os';

const REGISTRY_FILE = path.join(os.homedir(), '.codectrl.json');

export async function loadRegistry() {
  if (await fs.pathExists(REGISTRY_FILE)) {
    try {
      const data = await fs.readJson(REGISTRY_FILE);
      // Migrate old array format
      if (Array.isArray(data)) {
        return { token: null, projects: data };
      }
      return data;
    } catch (e) {
      console.warn('Warning: Could not parse registry, starting fresh.');
      return { token: null, projects: [] };
    }
  }
  return { token: null, projects: [] };
}

export async function saveRegistry(registry) {
  await fs.writeJson(REGISTRY_FILE, registry, { spaces: 2 });
}

export async function setGithubToken(token) {
  const registry = await loadRegistry();
  registry.token = token;
  await saveRegistry(registry);
}

export async function getGithubToken() {
  const registry = await loadRegistry();
  return registry.token;
}

export async function setGithubApiBaseUrl(url) {
  const registry = await loadRegistry();
  registry.githubApiBaseUrl = url;
  await saveRegistry(registry);
}

export async function getGithubApiBaseUrl() {
  const registry = await loadRegistry();
  return registry.githubApiBaseUrl || 'https://api.github.com';
}

export async function addOrUpdateProject(projectData) {
  const registry = await loadRegistry();
  const existingIndex = registry.projects.findIndex(
    (p) => p.originalPath === projectData.originalPath || p.name === projectData.name
  );

  if (existingIndex !== -1) {
    registry.projects[existingIndex] = { ...registry.projects[existingIndex], ...projectData };
  } else {
    registry.projects.push(projectData);
  }

  await saveRegistry(registry);
}

export async function getProjectByName(name) {
  const registry = await loadRegistry();
  return registry.projects.find((p) => p.name === name);
}

export async function removeProjectFromRegistry(name) {
  let registry = await loadRegistry();
  registry.projects = registry.projects.filter((p) => p.name !== name);
  await saveRegistry(registry);
}
