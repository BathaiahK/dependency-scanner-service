import * as fs from 'fs/promises';
import * as path from 'path';
import { XMLParser } from 'fast-xml-parser';
import { logger } from '../../../utils/logger';
import { Dependency } from './npm.parser';

/**
 * Maven Parser
 * Parses pom.xml to extract Java dependencies
 */
export class MavenParser {
  ecosystem = 'maven';
  private xmlParser: XMLParser;

  constructor() {
    this.xmlParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
    });
  }

  async parse(projectPath: string): Promise<Dependency[]> {
    const pomPath = path.join(projectPath, 'pom.xml');

    try {
      await fs.access(pomPath);
    } catch {
      logger.debug('No pom.xml found', { projectPath });
      return [];
    }

    try {
      const content = await fs.readFile(pomPath, 'utf-8');
      const pom = this.xmlParser.parse(content);

      const dependencies: Dependency[] = [];

      // Parse dependencies
      if (pom.project?.dependencies?.dependency) {
        const deps = Array.isArray(pom.project.dependencies.dependency)
          ? pom.project.dependencies.dependency
          : [pom.project.dependencies.dependency];

        for (const dep of deps) {
          if (dep.groupId && dep.artifactId && dep.version) {
            // Maven coordinates: groupId:artifactId
            const name = `${dep.groupId}:${dep.artifactId}`;
            const version = this.resolveVersion(dep.version, pom);

            dependencies.push({
              name,
              version,
              isDirect: true,
              sourceFile: 'pom.xml',
            });
          }
        }
      }

      // Parse dependency management (parent dependencies)
      if (pom.project?.dependencyManagement?.dependencies?.dependency) {
        const deps = Array.isArray(
          pom.project.dependencyManagement.dependencies.dependency
        )
          ? pom.project.dependencyManagement.dependencies.dependency
          : [pom.project.dependencyManagement.dependencies.dependency];

        for (const dep of deps) {
          if (dep.groupId && dep.artifactId && dep.version) {
            const name = `${dep.groupId}:${dep.artifactId}`;
            const version = this.resolveVersion(dep.version, pom);

            dependencies.push({
              name,
              version,
              isDirect: false,
              sourceFile: 'pom.xml',
            });
          }
        }
      }

      logger.info(`Parsed ${dependencies.length} Maven dependencies`);

      return dependencies;
    } catch (error: any) {
      logger.error('Failed to parse pom.xml', {
        error: error.message,
        projectPath,
      });
      return [];
    }
  }

  /**
   * Resolve version (handle ${property} references)
   */
  private resolveVersion(version: string, pom: any): string {
    if (!version.startsWith('${')) {
      return version;
    }

    // Extract property name: ${property.name}
    const propertyName = version.slice(2, -1);

    // Try to resolve from properties section
    if (pom.project?.properties) {
      const propertyValue = pom.project.properties[propertyName];
      if (propertyValue) {
        return propertyValue;
      }
    }

    // Try to resolve from parent version
    if (propertyName === 'project.version' && pom.project?.version) {
      return pom.project.version;
    }

    // Can't resolve, return as-is
    logger.warn(`Could not resolve Maven property: ${version}`);
    return version;
  }
}
