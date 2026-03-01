import * as fs from 'fs/promises';
import * as path from 'path';
import { logger } from '../../../utils/logger';
import { Dependency } from './npm.parser';

/**
 * Go Modules Parser
 * Parses go.mod to extract Go dependencies
 */
export class GoParser {
  ecosystem = 'go';

  async parse(projectPath: string): Promise<Dependency[]> {
    const goModPath = path.join(projectPath, 'go.mod');

    try {
      await fs.access(goModPath);
    } catch {
      logger.debug('No go.mod found', { projectPath });
      return [];
    }

    try {
      const content = await fs.readFile(goModPath, 'utf-8');
      const dependencies: Dependency[] = [];

      const lines = content.split('\n');
      let inRequireBlock = false;

      lines.forEach((line, index) => {
        const trimmed = line.trim();

        // Start of require block
        if (trimmed.startsWith('require (')) {
          inRequireBlock = true;
          return;
        }

        // End of require block
        if (trimmed === ')' && inRequireBlock) {
          inRequireBlock = false;
          return;
        }

        // Single require statement: require github.com/pkg/errors v0.9.1
        if (trimmed.startsWith('require ') && !trimmed.includes('(')) {
          const match = trimmed.match(/require\s+([^\s]+)\s+v([^\s]+)/);
          if (match) {
            dependencies.push({
              name: match[1],
              version: match[2],
              isDirect: true,
              sourceFile: 'go.mod',
              line: index + 1,
            });
          }
          return;
        }

        // Inside require block: github.com/pkg/errors v0.9.1
        if (inRequireBlock && trimmed) {
          // Skip indirect dependencies
          if (trimmed.includes('// indirect')) {
            return;
          }

          const match = trimmed.match(/([^\s]+)\s+v([^\s]+)/);
          if (match) {
            dependencies.push({
              name: match[1],
              version: match[2],
              isDirect: !trimmed.includes('indirect'),
              sourceFile: 'go.mod',
              line: index + 1,
            });
          }
        }
      });

      logger.info(`Parsed ${dependencies.length} Go dependencies`);

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse go.mod', {
        error: error.message,
        projectPath,
      });
      return [];
    }
  }
}
