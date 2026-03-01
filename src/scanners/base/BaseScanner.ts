import {
  IScanner,
  ScannerRequest,
  ScannerResult,
  Finding,
  ScanType,
  Severity,
} from '../types';
import { logger } from '../utils/logger';
import { randomUUID } from 'crypto';

/**
 * Base Scanner Abstract Class
 * All scanners must extend this class
 */
export abstract class BaseScanner implements IScanner {
  abstract id: string;
  abstract name: string;
  abstract version: string;
  abstract scanType: ScanType;
  abstract supportedLanguages?: string[];

  /**
   * Main scan method - must be implemented by each scanner
   */
  abstract scan(request: ScannerRequest): Promise<ScannerResult>;

  /**
   * Validate scanner request - can be overridden
   */
  async validate(request: ScannerRequest): Promise<boolean> {
    if (!request.projectPath) {
      throw new Error('projectPath is required');
    }

    if (!request.scanId) {
      throw new Error('scanId is required');
    }

    return true;
  }

  /**
   * Helper: Create a finding with standardized structure
   */
  protected createFinding(params: Partial<Finding>): Finding {
    return {
      id: params.id || randomUUID(),
      scannerId: this.id,
      scanType: this.scanType,
      severity: params.severity || Severity.MEDIUM,
      type: params.type || 'unknown',
      title: params.title || 'Untitled Finding',
      description: params.description || '',
      location: params.location || { file: 'unknown' },
      evidence: params.evidence,
      recommendation: params.recommendation || 'No recommendation available',
      references: params.references || [],
      cwe: params.cwe || [],
      cve: params.cve || [],
      cvss: params.cvss,
      fixAvailable: params.fixAvailable || false,
      fixRecommendation: params.fixRecommendation,
      metadata: params.metadata || {},
    };
  }

  /**
   * Helper: Log scanner start
   */
  protected logStart(request: ScannerRequest): void {
    logger.info(`Starting ${this.name}`, {
      scannerId: this.id,
      scanId: request.scanId,
      projectPath: request.projectPath,
    });
  }

  /**
   * Helper: Log scanner completion
   */
  protected logComplete(
    request: ScannerRequest,
    findingsCount: number,
    duration: number
  ): void {
    logger.info(`${this.name} completed`, {
      scannerId: this.id,
      scanId: request.scanId,
      findingsCount,
      duration: `${duration}ms`,
    });
  }

  /**
   * Helper: Log scanner error
   */
  protected logError(request: ScannerRequest, error: Error): void {
    logger.error(`${this.name} failed`, {
      scannerId: this.id,
      scanId: request.scanId,
      error: error.message,
      stack: error.stack,
    });
  }

  /**
   * Helper: Should scan language
   */
  protected shouldScanLanguage(language: string): boolean {
    if (!this.supportedLanguages || this.supportedLanguages.length === 0) {
      return true; // Scan all languages
    }

    return this.supportedLanguages.includes(language.toLowerCase());
  }
}
