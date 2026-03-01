/**
 * Core Scanner Service - Type Definitions
 * All interfaces and types for the scanner service
 */

// ============================================================================
// SCAN REQUEST & RESPONSE TYPES
// ============================================================================

export enum ScanType {
  SECRETS = 'secrets',
  DEPENDENCIES = 'dependencies',
  SAST = 'sast',
  IAC = 'iac',
  CONTAINER = 'container',
  LICENSE = 'license',
}

export enum ScanStatus {
  QUEUED = 'queued',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export enum Severity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  INFO = 'info',
}

export interface ScanRequest {
  projectPath: string;
  scanTypes: ScanType[];
  excludePaths?: string[];
  options?: ScanOptions;
  webhookUrl?: string;
  userId?: string;
  projectId?: string;
}

export interface ScanOptions {
  maxDepth?: number;
  includeTests?: boolean;
  languageOverride?: string[];
  customRules?: CustomRule[];
}

export interface CustomRule {
  id: string;
  name: string;
  pattern: string;
  severity: Severity;
  description: string;
}

export interface ScanResponse {
  scanId: string;
  status: ScanStatus;
  projectPath: string;
  scanTypes: ScanType[];
  queuedAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  results?: ScanResults;
  error?: string;
}

export interface ScanResults {
  scanId: string;
  projectPath: string;
  languages: LanguageDetectionResult;
  scanners: ScannerResults[];
  summary: ScanSummary;
  metadata: ScanMetadata;
  duration: number;
}

export interface LanguageDetectionResult {
  primaryLanguage: string | null;
  languages: Array<{
    language: string;
    percentage: number;
    fileCount: number;
  }>;
}

export interface ScannerResults {
  scannerId: string;
  scannerName: string;
  scanType: ScanType;
  status: 'success' | 'failed' | 'skipped';
  findings: Finding[];
  duration: number;
  error?: string;
}

export interface ScanSummary {
  totalFindings: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  info: number;
  filesScanned: number;
  linesScanned: number;
}

export interface ScanMetadata {
  languages: string[];
  frameworks: string[];
  packageManagers: string[];
  totalFiles: number;
  totalSize: number;
}

// ============================================================================
// FINDING TYPES
// ============================================================================

export interface Finding {
  id: string;
  scannerId: string;
  scanType: ScanType;
  severity: Severity;
  type: string;
  title: string;
  description: string;
  location: FindingLocation;
  evidence?: string;
  recommendation: string;
  references?: string[];
  cwe?: string[];
  cve?: string[];
  cvss?: number;
  fixAvailable?: boolean;
  fixRecommendation?: string;
  metadata?: Record<string, any>;
}

export interface FindingLocation {
  file: string;
  line?: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
  snippet?: string;
}

// ============================================================================
// SCANNER-SPECIFIC TYPES
// ============================================================================

// Secrets Scanner
export interface SecretPattern {
  id: string;
  name: string;
  regex: RegExp;
  severity: Severity;
  requiresEntropyCheck: boolean;
  minEntropy?: number;
  example?: string;
}

export interface SecretFinding extends Finding {
  secretType: string;
  redactedSecret: string;
  entropy?: number;
}

// Dependency Scanner
export interface DependencyFinding extends Finding {
  packageName: string;
  installedVersion: string;
  fixedVersion?: string;
  dependencyChain?: string[];
  isDirect: boolean;
  ecosystem: string;
}

export interface Vulnerability {
  id: string;
  cve?: string;
  summary: string;
  severity: Severity;
  cvss: number;
  publishedDate: Date;
  modifiedDate: Date;
  affectedVersions: string[];
  patchedVersions?: string[];
  references: string[];
}

// SAST Scanner
export interface SASTFinding extends Finding {
  ruleId: string;
  category: string;
  language: string;
  confidence: 'high' | 'medium' | 'low';
  dataFlow?: DataFlowNode[];
}

export interface DataFlowNode {
  file: string;
  line: number;
  column: number;
  type: 'source' | 'sink' | 'sanitizer';
  code: string;
}

// IaC Scanner
export interface IaCFinding extends Finding {
  resourceType: string;
  resourceName: string;
  iacType: 'terraform' | 'cloudformation' | 'kubernetes' | 'docker';
  complianceFrameworks?: string[];
}

// Container Scanner
export interface ContainerFinding extends Finding {
  layerId?: string;
  baseImage?: string;
  packageName?: string;
  installedVersion?: string;
}

// License Scanner
export interface LicenseFinding extends Finding {
  packageName: string;
  license: string;
  licenseCategory: 'permissive' | 'copyleft' | 'proprietary' | 'unknown';
  compatibility: 'compatible' | 'incompatible' | 'unknown';
}

// ============================================================================
// SCANNER BASE INTERFACE
// ============================================================================

export interface IScanner {
  id: string;
  name: string;
  version: string;
  scanType: ScanType;
  supportedLanguages?: string[];
  
  scan(request: ScannerRequest): Promise<ScannerResult>;
  validate(request: ScannerRequest): Promise<boolean>;
}

export interface ScannerRequest {
  scanId: string;
  projectPath: string;
  languages: string[];
  excludePaths?: string[];
  options?: Record<string, any>;
}

export interface ScannerResult {
  scannerId: string;
  scanType: ScanType;
  findings: Finding[];
  duration: number;
  metadata?: Record<string, any>;
}

// ============================================================================
// LANGUAGE DETECTION CLIENT TYPES
// ============================================================================

export interface LanguageDetectionRequest {
  projectPath: string;
  analyzeDependencies?: boolean;
  detectFrameworks?: boolean;
}

export interface LanguageDetectionResponse {
  requestId: string;
  projectPath: string;
  languages: Array<{
    language: string;
    confidence: number;
    percentage: number;
    fileCount: number;
    packageManager?: string;
    framework?: string;
  }>;
  primaryLanguage: {
    language: string;
    confidence: number;
    percentage: number;
  } | null;
  totalFiles: number;
  duration: number;
}

// ============================================================================
// QUEUE TYPES
// ============================================================================

export interface QueueJob {
  id: string;
  scanRequest: ScanRequest;
  priority: number;
  attempts: number;
  maxAttempts: number;
}

export interface QueueJobResult {
  scanId: string;
  status: ScanStatus;
  results?: ScanResults;
  error?: string;
}

// ============================================================================
// DATABASE MODELS
// ============================================================================

export interface ScanRecord {
  id: string;
  project_id?: string;
  user_id?: string;
  status: ScanStatus;
  project_path: string;
  scan_types: ScanType[];
  queued_at: Date;
  started_at?: Date;
  completed_at?: Date;
  duration?: number;
  findings_count?: number;
  critical_count?: number;
  high_count?: number;
  medium_count?: number;
  low_count?: number;
  info_count?: number;
  error?: string;
  metadata?: Record<string, any>;
}

export interface FindingRecord {
  id: string;
  scan_id: string;
  scanner_id: string;
  scan_type: ScanType;
  severity: Severity;
  type: string;
  title: string;
  description: string;
  file_path: string;
  line_number?: number;
  column_number?: number;
  evidence?: string;
  recommendation: string;
  cwe?: string[];
  cve?: string[];
  cvss?: number;
  status: 'open' | 'resolved' | 'ignored';
  created_at: Date;
  metadata?: Record<string, any>;
}

// ============================================================================
// ERROR TYPES
// ============================================================================

export class ScannerError extends Error {
  constructor(
    public code: string,
    public message: string,
    public details?: any
  ) {
    super(message);
    this.name = 'ScannerError';
  }
}

export class ValidationError extends ScannerError {
  constructor(message: string, details?: any) {
    super('VALIDATION_ERROR', message, details);
    this.name = 'ValidationError';
  }
}

export class ScanTimeoutError extends ScannerError {
  constructor(scannerId: string, timeout: number) {
    super(
      'SCAN_TIMEOUT',
      `Scanner ${scannerId} timed out after ${timeout}ms`,
      { scannerId, timeout }
    );
    this.name = 'ScanTimeoutError';
  }
}

// ============================================================================
// CONFIG TYPES
// ============================================================================

export interface ServiceConfig {
  nodeEnv: string;
  port: number;
  host: string;
  serviceName: string;
  serviceVersion: string;
  database: {
    url: string;
    poolMin: number;
    poolMax: number;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
    db: number;
  };
  rabbitmq: {
    url: string;
    exchange: string;
    queueScanRequests: string;
    queueScanResults: string;
  };
  languageDetection: {
    serviceUrl: string;
    timeout: number;
  };
  scan: {
    maxConcurrent: number;
    timeoutMs: number;
    maxFileSizeMb: number;
    maxFilesPerScan: number;
  };
  scanners: {
    secretsEntropyThreshold: number;
    dependencyCheckTimeout: number;
    sastMaxDepth: number;
  };
}
