import * as fs from 'fs/promises';
import * as path from 'path';
import { BaseScanner } from '../base/BaseScanner';
import {
  ScannerRequest,
  ScannerResult,
  ScanType,
  DependencyFinding,
  Severity,
} from '../../types';
import { logger } from '../../utils/logger';
import { NpmParser } from './parsers/npm.parser';
import { PipParser } from './parsers/pip.parser';
import { MavenParser } from './parsers/maven.parser';
import { GoParser } from './parsers/go.parser';
import { RubyParser } from './parsers/ruby.parser';
import { PhpParser } from './parsers/php.parser';
import { OSVClient } from './clients/osv.client';
import { config } from '../../config';

/**
 * Dependency Scanner
 * Detects vulnerabilities in project dependencies across multiple ecosystems
 */
export class DependencyScanner extends BaseScanner {
  id = 'dependency-scanner';
  name = 'Dependency Scanner';
  version = '1.0.0';
  scanType = ScanType.DEPENDENCIES;
  supportedLanguages = [
    'javascript',
    'typescript',
    'python',
    'java',
    'go',
    'ruby',
    'php',
  ];

  private parsers: Map<string, any>;
  private osvClient: OSVClient;

  constructor() {
    super();
    
    // Initialize parsers for each ecosystem
    this.parsers = new Map([
      ['javascript', new NpmParser()],
      ['typescript', new NpmParser()],
      ['python', new PipParser()],
      ['java', new MavenParser()],
      ['go', new GoParser()],
      ['ruby', new RubyParser()],
      ['php', new PhpParser()],
    ]);

    this.osvClient = new OSVClient();
  }

  async scan(request: ScannerRequest): Promise<ScannerResult> {
    const startTime = Date.now();
    this.logStart(request);

    try {
      await this.validate(request);

      const findings: DependencyFinding[] = [];
      
      // Scan dependencies for each detected language
      for (const language of request.languages) {
        if (!this.shouldScanLanguage(language)) {
          continue;
        }

        const parser = this.parsers.get(language.toLowerCase());
        if (!parser) {
          logger.warn(`No parser available for language: ${language}`);
          continue;
        }

        try {
          const languageFindings = await this.scanLanguage(
            request,
            language,
            parser
          );
          findings.push(...languageFindings);
        } catch (error: any) {
          logger.error(`Failed to scan ${language} dependencies`, {
            error: error.message,
            scanId: request.scanId,
          });
        }
      }

      const duration = Date.now() - startTime;
      this.logComplete(request, findings.length, duration);

      return {
        scannerId: this.id,
        scanType: this.scanType,
        findings,
        duration,
        metadata: {
          languagesScanned: request.languages,
          ecosystemsChecked: Array.from(this.parsers.keys()),
        },
      };
    } catch (error: any) {
      this.logError(request, error);
      throw error;
    }
  }

  /**
   * Scan dependencies for a specific language
   */
  private async scanLanguage(
    request: ScannerRequest,
    language: string,
    parser: any
  ): Promise<DependencyFinding[]> {
    logger.info(`Scanning ${language} dependencies`, {
      scanId: request.scanId,
      language,
    });

    // Parse dependencies from project
    const dependencies = await parser.parse(request.projectPath);
    
    if (!dependencies || dependencies.length === 0) {
      logger.info(`No ${language} dependencies found`);
      return [];
    }

    logger.info(`Found ${dependencies.length} ${language} dependencies`);

    const findings: DependencyFinding[] = [];

    // Check each dependency for vulnerabilities
    for (const dep of dependencies) {
      try {
        const vulnerabilities = await this.osvClient.checkVulnerabilities(
          dep.name,
          dep.version,
          parser.ecosystem
        );

        for (const vuln of vulnerabilities) {
          const finding = this.createDependencyFinding(
            dep,
            vuln,
            language,
            parser.ecosystem
          );
          findings.push(finding);
        }
      } catch (error: any) {
        logger.warn(`Failed to check vulnerability for ${dep.name}`, {
          error: error.message,
        });
      }
    }

    return findings;
  }

  /**
   * Create a dependency finding from vulnerability data
   */
  private createDependencyFinding(
    dependency: any,
    vulnerability: any,
    language: string,
    ecosystem: string
  ): DependencyFinding {
    const severity = this.mapSeverity(vulnerability);
    const fixedVersion = this.getFixedVersion(vulnerability);

    const baseFinding = this.createFinding({
      severity,
      type: 'vulnerable-dependency',
      title: `${dependency.name}@${dependency.version}: ${vulnerability.summary}`,
      description: this.formatDescription(vulnerability),
      location: {
        file: dependency.sourceFile,
        line: dependency.line,
      },
      evidence: `${dependency.name}@${dependency.version}`,
      recommendation: this.getRecommendation(dependency, fixedVersion),
      references: vulnerability.references || [],
      cwe: vulnerability.cwe || [],
      cve: vulnerability.aliases?.filter((a: string) => a.startsWith('CVE-')) || [],
      cvss: vulnerability.severity?.[0]?.score || this.estimateCVSS(severity),
      fixAvailable: !!fixedVersion,
      fixRecommendation: fixedVersion
        ? `Update to version ${fixedVersion}`
        : 'No fix available yet',
    });

    return {
      ...baseFinding,
      packageName: dependency.name,
      installedVersion: dependency.version,
      fixedVersion,
      dependencyChain: dependency.chain || [],
      isDirect: dependency.isDirect,
      ecosystem,
    };
  }

  /**
   * Map OSV severity to our severity levels
   */
  private mapSeverity(vulnerability: any): Severity {
    // Check CVSS score if available
    if (vulnerability.severity?.[0]?.score) {
      const score = vulnerability.severity[0].score;
      if (score >= 9.0) return Severity.CRITICAL;
      if (score >= 7.0) return Severity.HIGH;
      if (score >= 4.0) return Severity.MEDIUM;
      return Severity.LOW;
    }

    // Check severity type
    const severityType = vulnerability.severity?.[0]?.type;
    if (severityType === 'CVSS_V3') {
      return Severity.HIGH;
    }

    // Default based on database specific severity
    if (vulnerability.database_specific?.severity) {
      const sev = vulnerability.database_specific.severity.toLowerCase();
      if (sev === 'critical') return Severity.CRITICAL;
      if (sev === 'high') return Severity.HIGH;
      if (sev === 'moderate' || sev === 'medium') return Severity.MEDIUM;
      return Severity.LOW;
    }

    return Severity.MEDIUM;
  }

  /**
   * Get fixed version from vulnerability data
   */
  private getFixedVersion(vulnerability: any): string | undefined {
    if (!vulnerability.affected?.[0]?.ranges) {
      return undefined;
    }

    const ranges = vulnerability.affected[0].ranges;
    for (const range of ranges) {
      if (range.events) {
        const fixedEvent = range.events.find((e: any) => e.fixed);
        if (fixedEvent) {
          return fixedEvent.fixed;
        }
      }
    }

    return undefined;
  }

  /**
   * Format vulnerability description
   */
  private formatDescription(vulnerability: any): string {
    let description = vulnerability.summary || vulnerability.details || '';
    
    if (vulnerability.details && vulnerability.details !== vulnerability.summary) {
      description += '\n\n' + vulnerability.details;
    }

    return description;
  }

  /**
   * Get recommendation for fixing vulnerability
   */
  private getRecommendation(dependency: any, fixedVersion?: string): string {
    if (fixedVersion) {
      return `Update ${dependency.name} from ${dependency.version} to ${fixedVersion} or later. ${
        dependency.isDirect
          ? 'This is a direct dependency, update your package file.'
          : 'This is a transitive dependency, update the parent package.'
      }`;
    }

    return `No fixed version available for ${dependency.name}. Monitor the package repository for updates or consider using an alternative package.`;
  }

  /**
   * Estimate CVSS score from severity
   */
  private estimateCVSS(severity: Severity): number {
    switch (severity) {
      case Severity.CRITICAL:
        return 9.5;
      case Severity.HIGH:
        return 7.5;
      case Severity.MEDIUM:
        return 5.0;
      case Severity.LOW:
        return 3.0;
      default:
        return 0;
    }
  }
}
