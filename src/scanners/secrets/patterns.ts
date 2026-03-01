import { SecretPattern, Severity } from '../../types';

/**
 * Secret Patterns Database
 * Contains regex patterns for detecting hardcoded secrets
 */
export class SecretPatterns {
  private patterns: SecretPattern[] = [
    // AWS
    {
      id: 'aws-access-key',
      name: 'AWS Access Key ID',
      regex: /(A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
      example: 'AKIAIOSFODNN7EXAMPLE',
    },
    {
      id: 'aws-secret-key',
      name: 'AWS Secret Access Key',
      regex: /aws(.{0,20})?['\"][0-9a-zA-Z\/+]{40}['\"]/ gi,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: true,
      minEntropy: 4.5,
    },
    
    // GitHub
    {
      id: 'github-pat',
      name: 'GitHub Personal Access Token',
      regex: /ghp_[a-zA-Z0-9]{36}/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    {
      id: 'github-oauth',
      name: 'GitHub OAuth Access Token',
      regex: /gho_[a-zA-Z0-9]{36}/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    {
      id: 'github-app-token',
      name: 'GitHub App Token',
      regex: /(ghu|ghs)_[a-zA-Z0-9]{36}/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    {
      id: 'github-refresh-token',
      name: 'GitHub Refresh Token',
      regex: /ghr_[a-zA-Z0-9]{76}/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    
    // Google
    {
      id: 'google-api-key',
      name: 'Google API Key',
      regex: /AIza[0-9A-Za-z\\-_]{35}/g,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    {
      id: 'google-oauth',
      name: 'Google OAuth Token',
      regex: /ya29\\.[0-9A-Za-z\\-_]+/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    
    // Slack
    {
      id: 'slack-token',
      name: 'Slack Token',
      regex: /xox[baprs]-[0-9]{10,12}-[0-9]{10,12}-[a-zA-Z0-9]{24,32}/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    {
      id: 'slack-webhook',
      name: 'Slack Webhook URL',
      regex: /https:\/\/hooks\.slack\.com\/services\/T[a-zA-Z0-9_]{8,10}\/B[a-zA-Z0-9_]{8,10}\/[a-zA-Z0-9_]{24}/g,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    
    // Stripe
    {
      id: 'stripe-api-key',
      name: 'Stripe API Key',
      regex: /sk_live_[0-9a-zA-Z]{24,}/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    {
      id: 'stripe-restricted-key',
      name: 'Stripe Restricted API Key',
      regex: /rk_live_[0-9a-zA-Z]{24,}/g,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    
    // Twilio
    {
      id: 'twilio-api-key',
      name: 'Twilio API Key',
      regex: /SK[0-9a-fA-F]{32}/g,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    
    // Private Keys
    {
      id: 'rsa-private-key',
      name: 'RSA Private Key',
      regex: /-----BEGIN (RSA )?PRIVATE KEY-----/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    {
      id: 'ssh-private-key',
      name: 'SSH Private Key',
      regex: /-----BEGIN OPENSSH PRIVATE KEY-----/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    {
      id: 'pgp-private-key',
      name: 'PGP Private Key',
      regex: /-----BEGIN PGP PRIVATE KEY BLOCK-----/g,
      severity: Severity.CRITICAL,
      requiresEntropyCheck: false,
    },
    
    // Database Connection Strings
    {
      id: 'postgres-connection',
      name: 'PostgreSQL Connection String',
      regex: /postgres(ql)?:\/\/[a-zA-Z0-9_-]+:[a-zA-Z0-9_-]+@[a-zA-Z0-9.-]+:[0-9]+\/[a-zA-Z0-9_-]+/gi,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    {
      id: 'mysql-connection',
      name: 'MySQL Connection String',
      regex: /mysql:\/\/[a-zA-Z0-9_-]+:[a-zA-Z0-9_-]+@[a-zA-Z0-9.-]+:[0-9]+\/[a-zA-Z0-9_-]+/gi,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    {
      id: 'mongodb-connection',
      name: 'MongoDB Connection String',
      regex: /mongodb(\+srv)?:\/\/[a-zA-Z0-9_-]+:[a-zA-Z0-9_-]+@[a-zA-Z0-9.-]+/gi,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    
    // Generic Patterns
    {
      id: 'generic-api-key',
      name: 'Generic API Key',
      regex: /['\"]?api[_-]?key['\"]?\s*[:=]\s*['\"]([a-zA-Z0-9_\-]{20,})['\"]/ gi,
      severity: Severity.MEDIUM,
      requiresEntropyCheck: true,
      minEntropy: 4.5,
    },
    {
      id: 'generic-secret',
      name: 'Generic Secret',
      regex: /['\"]?secret['\"]?\s*[:=]\s*['\"]([a-zA-Z0-9_\-]{20,})['\"]/ gi,
      severity: Severity.MEDIUM,
      requiresEntropyCheck: true,
      minEntropy: 4.5,
    },
    {
      id: 'generic-password',
      name: 'Generic Password',
      regex: /['\"]?password['\"]?\s*[:=]\s*['\"]([a-zA-Z0-9_\-!@#$%^&*]{8,})['\"]/ gi,
      severity: Severity.MEDIUM,
      requiresEntropyCheck: true,
      minEntropy: 3.5,
    },
    {
      id: 'generic-token',
      name: 'Generic Token',
      regex: /['\"]?token['\"]?\s*[:=]\s*['\"]([a-zA-Z0-9_\-]{20,})['\"]/ gi,
      severity: Severity.MEDIUM,
      requiresEntropyCheck: true,
      minEntropy: 4.5,
    },
    
    // JWT
    {
      id: 'jwt-token',
      name: 'JWT Token',
      regex: /eyJ[a-zA-Z0-9_-]*\.eyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*/g,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    
    // NPM Token
    {
      id: 'npm-token',
      name: 'NPM Access Token',
      regex: /npm_[a-zA-Z0-9]{36}/g,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
    
    // Docker
    {
      id: 'docker-config',
      name: 'Docker Config with Auth',
      regex: /"auth":\s*"[a-zA-Z0-9+\/=]{20,}"/g,
      severity: Severity.HIGH,
      requiresEntropyCheck: false,
    },
  ];

  getAll(): SecretPattern[] {
    return this.patterns;
  }

  getById(id: string): SecretPattern | undefined {
    return this.patterns.find((p) => p.id === id);
  }

  getBySeverity(severity: Severity): SecretPattern[] {
    return this.patterns.filter((p) => p.severity === severity);
  }
}
