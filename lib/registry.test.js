import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs-extra';
import os from 'os';
import path from 'path';

vi.mock('fs-extra');
vi.mock('os', () => ({
  default: { homedir: vi.fn(() => '/mock/home') },
}));

import {
  loadRegistry,
  saveRegistry,
  setGithubToken,
  getGithubToken,
  addOrUpdateProject,
  getProjectByName,
  removeProjectFromRegistry
} from './registry.js';

describe('registry', () => {
  const mockHomeDir = '/mock/home';
  const registryFile = path.join(mockHomeDir, '.codectrl.json');

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('loadRegistry', () => {
    it('should return default registry if file does not exist', async () => {
      fs.pathExists.mockResolvedValue(false);
      const registry = await loadRegistry();
      expect(registry).toEqual({ token: null, projects: [] });
      expect(fs.pathExists).toHaveBeenCalledWith(registryFile);
    });

    it('should parse and return registry if it exists', async () => {
      fs.pathExists.mockResolvedValue(true);
      const mockData = { token: 'mock-token', projects: [] };
      fs.readJson.mockResolvedValue(mockData);
      const registry = await loadRegistry();
      expect(registry).toEqual(mockData);
    });

    it('should migrate old array format', async () => {
      fs.pathExists.mockResolvedValue(true);
      const mockData = [{ name: 'project1' }];
      fs.readJson.mockResolvedValue(mockData);
      const registry = await loadRegistry();
      expect(registry).toEqual({ token: null, projects: mockData });
    });

    it('should return default registry if parsing fails', async () => {
      fs.pathExists.mockResolvedValue(true);
      fs.readJson.mockRejectedValue(new Error('JSON parse error'));
      const registry = await loadRegistry();
      expect(registry).toEqual({ token: null, projects: [] });
    });
  });

  describe('saveRegistry', () => {
    it('should write registry to file', async () => {
      const mockData = { token: 'new-token', projects: [] };
      await saveRegistry(mockData);
      expect(fs.writeJson).toHaveBeenCalledWith(registryFile, mockData, { spaces: 2 });
    });
  });

  describe('github token', () => {
    it('should set and save github token', async () => {
      fs.pathExists.mockResolvedValue(true);
      fs.readJson.mockResolvedValue({ token: null, projects: [] });

      await setGithubToken('my-new-token');
      expect(fs.writeJson).toHaveBeenCalledWith(registryFile, { token: 'my-new-token', projects: [] }, { spaces: 2 });
    });

    it('should get github token', async () => {
      fs.pathExists.mockResolvedValue(true);
      fs.readJson.mockResolvedValue({ token: 'saved-token', projects: [] });

      const token = await getGithubToken();
      expect(token).toBe('saved-token');
    });
  });

  describe('projects', () => {
    it('should add a new project', async () => {
      fs.pathExists.mockResolvedValue(true);
      fs.readJson.mockResolvedValue({ token: null, projects: [] });

      const newProject = { name: 'proj1', originalPath: '/path/1' };
      await addOrUpdateProject(newProject);

      expect(fs.writeJson).toHaveBeenCalledWith(registryFile, {
        token: null,
        projects: [newProject]
      }, { spaces: 2 });
    });

    it('should update an existing project', async () => {
      fs.pathExists.mockResolvedValue(true);
      fs.readJson.mockResolvedValue({ token: null, projects: [{ name: 'proj1', originalPath: '/path/1', status: 'local' }] });

      const updateData = { name: 'proj1', originalPath: '/path/1', status: 'archived' };
      await addOrUpdateProject(updateData);

      expect(fs.writeJson).toHaveBeenCalledWith(registryFile, {
        token: null,
        projects: [updateData]
      }, { spaces: 2 });
    });

    it('should get project by name', async () => {
      fs.pathExists.mockResolvedValue(true);
      const mockProject = { name: 'proj1', originalPath: '/path/1' };
      fs.readJson.mockResolvedValue({ token: null, projects: [mockProject] });

      const project = await getProjectByName('proj1');
      expect(project).toEqual(mockProject);
    });

    it('should remove project from registry', async () => {
      fs.pathExists.mockResolvedValue(true);
      const mockProject = { name: 'proj1', originalPath: '/path/1' };
      const keepProject = { name: 'proj2', originalPath: '/path/2' };
      fs.readJson.mockResolvedValue({ token: null, projects: [mockProject, keepProject] });

      await removeProjectFromRegistry('proj1');

      expect(fs.writeJson).toHaveBeenCalledWith(registryFile, {
        token: null,
        projects: [keepProject]
      }, { spaces: 2 });
    });
  });
});