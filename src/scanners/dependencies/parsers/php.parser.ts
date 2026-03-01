import * as fs from 'fs/promises';
import * as path from 'path';
import { logger } from '../../../utils/logger';
import { Dependency } from './npm.parser';

/**
 * PHP Composer Parser
 * Parses composer.json to extract PHP dependencies
 */
export class PhpParser {
  ecosystem = 'packagist';

  async parse(projectPath: string): Promise<Dependency[]> {
    const composerPath = path.join(projectPath, 'composer.json');

    try {
      await fs.access(composerPath);
    } catch {
      logger.debug('No composer.json found', { projectPath });
      return [];
    }

    try {
      const content = await fs.readFile(composerPath, 'utf-8');
      const composer = JSON.parse(content);

      const dependencies: Dependency[] = [];

      // Parse production dependencies
      if (composer.require) {
        for (const [name, version] of Object.entries(composer.require)) {
          // Skip PHP itself
          if (name === 'php') continue;

          dependencies.push({
            name,
            version: this.cleanVersion(version as string),
            isDirect: true,
            sourceFile: 'composer.json',
          });
        }
      }

      // Parse dev dependencies
      if (composer['require-dev']) {
        for (const [name, version] of Object.entries(composer['require-dev'])) {
          if (name === 'php') continue;

          dependencies.push({
            name,
            version: this.cleanVersion(version as string),
            isDirect: true,
            sourceFile: 'composer.json',
          });
        }
      }

      logger.info(`Parsed ${dependencies.length} PHP dependencies`);

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse composer.json', {
        error: error.message,
        projectPath,
      });
      return [];
    }
  }

  /**
   * Clean Composer version string
   */
  private cleanVersion(version: string): string {
    // Remove Composer version operators (^, ~, >=, etc.)
    return version.replace(/^[\^~>=<]+/, '').split('|')[0].trim();
  }
}
