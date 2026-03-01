import * as fs from 'fs/promises';
import * as path from 'path';
import { logger } from '../../../utils/logger';
import { Dependency } from './npm.parser';

/**
 * PIP Package Parser
 * Parses requirements.txt, Pipfile, setup.py, and pyproject.toml
 */
export class PipParser {
  ecosystem = 'pypi';

  async parse(projectPath: string): Promise<Dependency[]> {
    const dependencies: Dependency[] = [];

    // Try requirements.txt first (most common)
    const reqDeps = await this.parseRequirementsTxt(projectPath);
    dependencies.push(...reqDeps);

    // Try Pipfile (Pipenv)
    if (dependencies.length === 0) {
      const pipfileDeps = await this.parsePipfile(projectPath);
      dependencies.push(...pipfileDeps);
    }

    // Try pyproject.toml (Poetry)
    if (dependencies.length === 0) {
      const poetryDeps = await this.parsePyprojectToml(projectPath);
      dependencies.push(...poetryDeps);
    }

    // Try setup.py
    if (dependencies.length === 0) {
      const setupDeps = await this.parseSetupPy(projectPath);
      dependencies.push(...setupDeps);
    }

    logger.info(`Parsed ${dependencies.length} Python dependencies`);

    return dependencies;
  }

  /**
   * Parse requirements.txt
   */
  private async parseRequirementsTxt(
    projectPath: string
  ): Promise<Dependency[]> {
    const reqPath = path.join(projectPath, 'requirements.txt');

    try {
      await fs.access(reqPath);
    } catch {
      return [];
    }

    try {
      const content = await fs.readFile(reqPath, 'utf-8');
      const lines = content.split('\n');
      const dependencies: Dependency[] = [];

      lines.forEach((line, index) => {
        line = line.trim();

        // Skip empty lines and comments
        if (!line || line.startsWith('#')) {
          return;
        }

        // Remove inline comments
        line = line.split('#')[0].trim();

        // Parse package==version or package>=version, etc.
        const match = line.match(/^([a-zA-Z0-9_\-\[\]]+)(==|>=|<=|~=|!=)(.+)$/);

        if (match) {
          const name = match[1];
          let version = match[3].trim();

          // Remove any extras like [dev]
          const nameClean = name.replace(/\[.*\]/, '');

          // For ==, use exact version, otherwise use latest specifier
          if (match[2] === '==') {
            version = version;
          } else {
            // For vulnerability checking, we'll use the minimum version
            version = version.split(',')[0].trim();
          }

          dependencies.push({
            name: nameClean,
            version,
            isDirect: true,
            sourceFile: 'requirements.txt',
            line: index + 1,
          });
        } else if (line.match(/^[a-zA-Z0-9_\-]+$/)) {
          // Package without version (use latest)
          dependencies.push({
            name: line,
            version: 'latest',
            isDirect: true,
            sourceFile: 'requirements.txt',
            line: index + 1,
          });
        }
      });

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse requirements.txt', {
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Parse Pipfile (Pipenv)
   */
  private async parsePipfile(projectPath: string): Promise<Dependency[]> {
    const pipfilePath = path.join(projectPath, 'Pipfile');

    try {
      await fs.access(pipfilePath);
    } catch {
      return [];
    }

    try {
      const content = await fs.readFile(pipfilePath, 'utf-8');
      const dependencies: Dependency[] = [];

      // Simple TOML parsing for [packages] and [dev-packages] sections
      const packagesMatch = content.match(/\[packages\]([\s\S]*?)(?=\[|$)/);
      const devPackagesMatch = content.match(
        /\[dev-packages\]([\s\S]*?)(?=\[|$)/
      );

      if (packagesMatch) {
        this.parsePipfileSection(packagesMatch[1], dependencies, 'Pipfile');
      }

      if (devPackagesMatch) {
        this.parsePipfileSection(devPackagesMatch[1], dependencies, 'Pipfile');
      }

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse Pipfile', { error: error.message });
      return [];
    }
  }

  /**
   * Parse Pipfile section
   */
  private parsePipfileSection(
    section: string,
    dependencies: Dependency[],
    sourceFile: string
  ): void {
    const lines = section.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      // Match: package_name = "==1.0.0" or package_name = "*"
      const match = trimmed.match(/^([a-zA-Z0-9_\-]+)\s*=\s*"(.+)"$/);

      if (match) {
        const name = match[1];
        let version = match[2];

        if (version === '*') {
          version = 'latest';
        } else {
          version = version.replace(/^==/, '');
        }

        dependencies.push({
          name,
          version,
          isDirect: true,
          sourceFile,
        });
      }
    }
  }

  /**
   * Parse pyproject.toml (Poetry)
   */
  private async parsePyprojectToml(
    projectPath: string
  ): Promise<Dependency[]> {
    const tomlPath = path.join(projectPath, 'pyproject.toml');

    try {
      await fs.access(tomlPath);
    } catch {
      return [];
    }

    try {
      const content = await fs.readFile(tomlPath, 'utf-8');
      const dependencies: Dependency[] = [];

      // Simple TOML parsing for [tool.poetry.dependencies]
      const depsMatch = content.match(
        /\[tool\.poetry\.dependencies\]([\s\S]*?)(?=\[|$)/
      );

      if (depsMatch) {
        const lines = depsMatch[1].split('\n');

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#') || trimmed === 'python') {
            continue;
          }

          // Match: package = "^1.0.0" or package = { version = "^1.0.0" }
          const simpleMatch = trimmed.match(/^([a-zA-Z0-9_\-]+)\s*=\s*"(.+)"$/);
          const complexMatch = trimmed.match(
            /^([a-zA-Z0-9_\-]+)\s*=\s*{\s*version\s*=\s*"(.+)"/
          );

          const match = simpleMatch || complexMatch;

          if (match) {
            const name = match[1];
            let version = match[2];

            // Remove poetry version operators (^, ~)
            version = version.replace(/^[\^~]/, '');

            dependencies.push({
              name,
              version,
              isDirect: true,
              sourceFile: 'pyproject.toml',
            });
          }
        }
      }

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse pyproject.toml', {
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Parse setup.py (basic)
   */
  private async parseSetupPy(projectPath: string): Promise<Dependency[]> {
    const setupPath = path.join(projectPath, 'setup.py');

    try {
      await fs.access(setupPath);
    } catch {
      return [];
    }

    try {
      const content = await fs.readFile(setupPath, 'utf-8');
      const dependencies: Dependency[] = [];

      // Look for install_requires list
      const match = content.match(/install_requires\s*=\s*\[([\s\S]*?)\]/);

      if (match) {
        const depsList = match[1];
        const deps = depsList.match(/'([^']+)'|"([^"]+)"/g);

        if (deps) {
          deps.forEach((dep) => {
            const cleaned = dep.replace(/['"]/g, '');
            const [name, version] = cleaned.split(/==|>=|<=|~/);

            dependencies.push({
              name: name.trim(),
              version: version?.trim() || 'latest',
              isDirect: true,
              sourceFile: 'setup.py',
            });
          });
        }
      }

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse setup.py', { error: error.message });
      return [];
    }
  }
}
