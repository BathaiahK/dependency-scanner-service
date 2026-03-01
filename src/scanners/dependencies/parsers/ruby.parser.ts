import * as fs from 'fs/promises';
import * as path from 'path';
import { logger } from '../../../utils/logger';
import { Dependency } from './npm.parser';

/**
 * Ruby Bundler Parser
 * Parses Gemfile to extract Ruby dependencies
 */
export class RubyParser {
  ecosystem = 'rubygems';

  async parse(projectPath: string): Promise<Dependency[]> {
    const gemfilePath = path.join(projectPath, 'Gemfile');

    try {
      await fs.access(gemfilePath);
    } catch {
      logger.debug('No Gemfile found', { projectPath });
      return [];
    }

    try {
      const content = await fs.readFile(gemfilePath, 'utf-8');
      const dependencies: Dependency[] = [];

      const lines = content.split('\n');

      lines.forEach((line, index) => {
        const trimmed = line.trim();

        // Skip comments and empty lines
        if (!trimmed || trimmed.startsWith('#')) {
          return;
        }

        // Match: gem 'rails', '~> 7.0.0'
        // Or: gem "rails", "~> 7.0.0"
        const match = trimmed.match(/^gem\s+['"]([^'"]+)['"]\s*,?\s*['"]?([^'"]*)['"']?/);

        if (match) {
          const name = match[1];
          let version = match[2] || 'latest';

          // Clean version specifiers (~>, >=, etc.)
          version = version.replace(/^[~><=\s]+/, '').trim() || 'latest';

          dependencies.push({
            name,
            version,
            isDirect: true,
            sourceFile: 'Gemfile',
            line: index + 1,
          });
        }
      });

      logger.info(`Parsed ${dependencies.length} Ruby dependencies`);

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse Gemfile', {
        error: error.message,
        projectPath,
      });
      return [];
    }
  }
}
