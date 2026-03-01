import * as fs from 'fs/promises';
import * as path from 'path';
import { logger } from '../../../utils/logger';

export interface Dependency {
  name: string;
  version: string;
  isDirect: boolean;
  sourceFile: string;
  line?: number;
  chain?: string[];
}

/**
 * NPM Package Parser
 * Parses package.json and package-lock.json to extract dependencies
 */
export class NpmParser {
  ecosystem = 'npm';

  async parse(projectPath: string): Promise<Dependency[]> {
    const packageJsonPath = path.join(projectPath, 'package.json');

    try {
      await fs.access(packageJsonPath);
    } catch {
      logger.debug('No package.json found', { projectPath });
      return [];
    }

    try {
      const content = await fs.readFile(packageJsonPath, 'utf-8');
      const packageJson = JSON.parse(content);

      const dependencies: Dependency[] = [];

      // Parse direct production dependencies
      if (packageJson.dependencies) {
        for (const [name, version] of Object.entries(packageJson.dependencies)) {
          dependencies.push({
            name,
            version: this.cleanVersion(version as string),
            isDirect: true,
            sourceFile: 'package.json',
          });
        }
      }

      // Parse direct dev dependencies
      if (packageJson.devDependencies) {
        for (const [name, version] of Object.entries(packageJson.devDependencies)) {
          dependencies.push({
            name,
            version: this.cleanVersion(version as string),
            isDirect: true,
            sourceFile: 'package.json',
          });
        }
      }

      // Try to parse package-lock.json for transitive dependencies
      const lockDependencies = await this.parseLockFile(projectPath);
      dependencies.push(...lockDependencies);

      logger.info(`Parsed ${dependencies.length} npm dependencies`);

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse package.json', {
        error: error.message,
        projectPath,
      });
      return [];
    }
  }

  /**
   * Parse package-lock.json for full dependency tree
   */
  private async parseLockFile(projectPath: string): Promise<Dependency[]> {
    const lockFilePath = path.join(projectPath, 'package-lock.json');

    try {
      await fs.access(lockFilePath);
    } catch {
      // No lock file, return empty
      return [];
    }

    try {
      const content = await fs.readFile(lockFilePath, 'utf-8');
      const lockFile = JSON.parse(content);

      const dependencies: Dependency[] = [];

      // Parse lockfileVersion 2 and 3
      if (lockFile.packages) {
        for (const [packagePath, packageData] of Object.entries(lockFile.packages)) {
          if (packagePath === '') continue; // Skip root

          const name = this.getPackageName(packagePath);
          const version = (packageData as any).version;

          if (name && version) {
            dependencies.push({
              name,
              version,
              isDirect: false, // Transitive
              sourceFile: 'package-lock.json',
            });
          }
        }
      }
      // Parse lockfileVersion 1
      else if (lockFile.dependencies) {
        this.parseLockDependencies(lockFile.dependencies, dependencies);
      }

      return dependencies;
    } catch (error: any) {
      logger.warn('Failed to parse package-lock.json', {
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Recursively parse dependencies from lock file (v1 format)
   */
  private parseLockDependencies(
    deps: any,
    result: Dependency[],
    chain: string[] = []
  ): void {
    for (const [name, data] of Object.entries(deps)) {
      const version = (data as any).version;

      if (version) {
        result.push({
          name,
          version,
          isDirect: chain.length === 0,
          sourceFile: 'package-lock.json',
          chain: [...chain],
        });
      }

      // Recursively parse nested dependencies
      if ((data as any).dependencies) {
        this.parseLockDependencies(
          (data as any).dependencies,
          result,
          [...chain, name]
        );
      }
    }
  }

  /**
   * Get package name from package path
   */
  private getPackageName(packagePath: string): string {
    // Remove 'node_modules/' prefix and get package name
    const parts = packagePath.replace('node_modules/', '').split('/');
    
    // Handle scoped packages (@scope/package)
    if (parts[0].startsWith('@')) {
      return `${parts[0]}/${parts[1]}`;
    }
    
    return parts[0];
  }

  /**
   * Clean version string (remove ^, ~, >=, etc.)
   */
  private cleanVersion(version: string): string {
    return version.replace(/^[\^~>=<]+/, '');
  }
}
