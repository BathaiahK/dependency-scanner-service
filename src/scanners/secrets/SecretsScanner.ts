import * as fs from 'fs/promises';
import * as path from 'path';
import { BaseScanner } from '../base/BaseScanner';
import {
  ScannerRequest,
  ScannerResult,
  ScanType,
  SecretFinding,
  Severity,
} from '../../types';
import { SecretPatterns } from './patterns';
import { EntropyAnalyzer } from './entropyAnalyzer';
import { FileTraverser } from '../../utils/fileTraverser';
import { config } from '../../config';

/**
 * Secrets Scanner
 * Detects hardcoded secrets, API keys, passwords, and credentials in source code
 */
export class SecretsScanner extends BaseScanner {
  id = 'secrets-scanner';
  name = 'Secrets Scanner';
  version = '1.0.0';
  scanType = ScanType.SECRETS;
  supportedLanguages = undefined; // Scans all languages

  private patterns: SecretPatterns;
  private entropyAnalyzer: EntropyAnalyzer;
  private fileTraverser: FileTraverser;

  constructor() {
    super();
    this.patterns = new SecretPatterns();
    this.entropyAnalyzer = new EntropyAnalyzer();
    this.fileTraverser = new FileTraverser();
  }

  async scan(request: ScannerRequest): Promise<ScannerResult> {
    const startTime = Date.now();
    this.logStart(request);

    try {
      await this.validate(request);

      const findings: SecretFinding[] = [];
      
      // Initialize file traverser
      await this.fileTraverser.initialize(
        request.projectPath,
        request.excludePaths
      );

      // Scan all text files
      for await (const filePath of this.fileTraverser.traverse(
        request.projectPath
      )) {
        // Skip binary files, images, etc.
        if (!this.isTextFile(filePath)) {
          continue;
        }

        // Skip large files
        const stats = await fs.stat(filePath);
        if (stats.size > config.scan.maxFileSizeMb * 1024 * 1024) {
          continue;
        }

        try {
          const content = await fs.readFile(filePath, 'utf-8');
          const fileFindings = await this.scanFile(filePath, content, request);
          findings.push(...fileFindings);
        } catch (error: any) {
          // Skip files that can't be read
          if (error.code !== 'ENOENT') {
            this.logError(request, error);
          }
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
          patternsChecked: this.patterns.getAll().length,
          entropyThreshold: config.scanners.secretsEntropyThreshold,
        },
      };
    } catch (error: any) {
      this.logError(request, error);
      throw error;
    }
  }

  /**
   * Scan a single file for secrets
   */
  private async scanFile(
    filePath: string,
    content: string,
    request: ScannerRequest
  ): Promise<SecretFinding[]> {
    const findings: SecretFinding[] = [];
    const lines = content.split('\n');

    for (const pattern of this.patterns.getAll()) {
      const matches = content.matchAll(pattern.regex);

      for (const match of matches) {
        if (!match[0] || !match.index) continue;

        const secret = match[0];
        
        // Skip if already found
        const isDuplicate = findings.some(
          (f) => f.evidence === secret && f.location.file === filePath
        );
        if (isDuplicate) continue;

        // Entropy check for patterns that require it
        if (pattern.requiresEntropyCheck) {
          const entropy = this.entropyAnalyzer.calculate(secret);
          const threshold = pattern.minEntropy || config.scanners.secretsEntropyThreshold;

          if (entropy < threshold) {
            continue; // Too low entropy, likely not a real secret
          }
        }

        // Skip false positives (common patterns)
        if (this.isFalsePositive(secret, content)) {
          continue;
        }

        // Find line and column
        const { line, column } = this.getPosition(content, match.index);

        const finding: SecretFinding = {
          ...this.createFinding({
            severity: pattern.severity,
            type: 'hardcoded-secret',
            title: `${pattern.name} detected`,
            description: `Detected hardcoded ${pattern.name} in source code. This poses a critical security risk as credentials should never be stored in code.`,
            location: {
              file: filePath,
              line,
              column,
              snippet: lines[line - 1]?.trim(),
            },
            evidence: secret,
            recommendation: this.getRecommendation(pattern.id),
            references: [
              'https://owasp.org/www-community/vulnerabilities/Use_of_hard-coded_password',
              'https://cwe.mitre.org/data/definitions/798.html',
            ],
            cwe: ['CWE-798'],
          }),
          secretType: pattern.name,
          redactedSecret: this.redactSecret(secret),
          entropy: this.entropyAnalyzer.calculate(secret),
        };

        findings.push(finding);
      }
    }

    return findings;
  }

  /**
   * Check if detected secret is likely a false positive
   */
  private isFalsePositive(secret: string, fullContent: string): boolean {
    const falsePositivePatterns = [
      /example/i,
      /sample/i,
      /test/i,
      /dummy/i,
      /fake/i,
      /your.{0,5}key/i,
      /placeholder/i,
      /xxx+/i,
      /000+/i,
      /111+/i,
      /123+/i,
      /abc+/i,
      /replace/i,
      /insert/i,
    ];

    return falsePositivePatterns.some((pattern) => pattern.test(secret));
  }

  /**
   * Redact secret for safe display
   */
  private redactSecret(secret: string): string {
    if (secret.length <= 8) {
      return '***';
    }

    const visibleChars = 4;
    return (
      secret.slice(0, visibleChars) +
      '***' +
      secret.slice(-visibleChars)
    );
  }

  /**
   * Get position (line, column) from string index
   */
  private getPosition(
    content: string,
    index: number
  ): { line: number; column: number } {
    const lines = content.slice(0, index).split('\n');
    return {
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }

  /**
   * Get remediation recommendation for secret type
   */
  private getRecommendation(patternId: string): string {
    const recommendations: Record<string, string> = {
      'aws-access-key':
        'Immediately rotate this AWS access key. Use AWS Secrets Manager or AWS Systems Manager Parameter Store for secure credential management.',
      'github-pat':
        'Revoke this GitHub token immediately and generate a new one. Use GitHub Secrets for CI/CD workflows.',
      'google-api-key':
        'Rotate this Google API key immediately. Use Google Cloud Secret Manager for secure storage.',
      'slack-token':
        'Revoke and regenerate this Slack token. Use environment variables or a secrets manager.',
      'stripe-api-key':
        'Rotate this Stripe API key immediately. Never commit live keys to version control.',
      'rsa-private-key':
        'Remove this private key from version control immediately. Regenerate a new key pair. Use SSH agent forwarding or a secrets manager.',
      'postgres-connection':
        'Remove this connection string. Use environment variables or a secrets management service.',
      default:
        'Move this secret to environment variables or use a secrets management service (AWS Secrets Manager, HashiCorp Vault, etc.). Never commit secrets to version control.',
    };

    return recommendations[patternId] || recommendations.default;
  }

  /**
   * Check if file is a text file (not binary)
   */
  private isTextFile(filePath: string): boolean {
    const textExtensions = [
      '.js',
      '.ts',
      '.jsx',
      '.tsx',
      '.py',
      '.java',
      '.go',
      '.rb',
      '.php',
      '.cs',
      '.c',
      '.cpp',
      '.h',
      '.hpp',
      '.swift',
      '.kt',
      '.rs',
      '.sh',
      '.bash',
      '.zsh',
      '.json',
      '.yml',
      '.yaml',
      '.xml',
      '.html',
      '.css',
      '.scss',
      '.sass',
      '.sql',
      '.txt',
      '.md',
      '.env',
      '.config',
      '.conf',
      '.properties',
      '.ini',
      '.toml',
    ];

    const ext = path.extname(filePath).toLowerCase();
    return textExtensions.includes(ext) || path.basename(filePath).startsWith('.');
  }
}
