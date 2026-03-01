import { cleanEnv, str, port, num, bool, url } from 'envalid';
import { ServiceConfig } from '../types';

const env = cleanEnv(process.env, {
  NODE_ENV: str({
    choices: ['development', 'test', 'production', 'staging'],
    default: 'development',
  }),
  PORT: port({ default: 3002 }),
  HOST: str({ default: '0.0.0.0' }),
  SERVICE_NAME: str({ default: 'core-scanner-service' }),
  SERVICE_VERSION: str({ default: '1.0.0' }),
  
  // Database
  DATABASE_URL: str({ default: 'postgresql://postgres:password@localhost:5432/securestack' }),
  DATABASE_POOL_MIN: num({ default: 2 }),
  DATABASE_POOL_MAX: num({ default: 10 }),
  
  // Redis
  REDIS_HOST: str({ default: 'localhost' }),
  REDIS_PORT: port({ default: 6379 }),
  REDIS_PASSWORD: str({ default: '' }),
  REDIS_DB: num({ default: 0 }),
  
  // RabbitMQ
  RABBITMQ_URL: str({ default: 'amqp://localhost:5672' }),
  RABBITMQ_EXCHANGE: str({ default: 'securestack' }),
  RABBITMQ_QUEUE_SCAN_REQUESTS: str({ default: 'scan-requests' }),
  RABBITMQ_QUEUE_SCAN_RESULTS: str({ default: 'scan-results' }),
  
  // Language Detection Service
  LANGUAGE_DETECTION_SERVICE_URL: url({ default: 'http://localhost:3001' }),
  
  // Logging
  LOG_LEVEL: str({
    choices: ['error', 'warn', 'info', 'debug'],
    default: 'info',
  }),
  LOG_FORMAT: str({ choices: ['json', 'simple'], default: 'json' }),
  
  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: num({ default: 900000 }),
  RATE_LIMIT_MAX_REQUESTS: num({ default: 50 }),
  
  // Scan Configuration
  MAX_CONCURRENT_SCANS: num({ default: 5 }),
  SCAN_TIMEOUT_MS: num({ default: 300000 }),
  MAX_FILE_SIZE_MB: num({ default: 10 }),
  MAX_FILES_PER_SCAN: num({ default: 100000 }),
  
  // Scanner-Specific
  SECRETS_ENTROPY_THRESHOLD: num({ default: 4.5 }),
  DEPENDENCY_CHECK_TIMEOUT_MS: num({ default: 60000 }),
  SAST_MAX_DEPTH: num({ default: 10 }),
  
  // External APIs
  OSV_API_URL: url({ default: 'https://api.osv.dev/v1' }),
  
  // Monitoring
  ENABLE_METRICS: bool({ default: true }),
  METRICS_PORT: port({ default: 9091 }),
  
  // CORS
  CORS_ORIGIN: str({ default: 'http://localhost:3000' }),
  
  // Service Discovery
  ENABLE_SERVICE_DISCOVERY: bool({ default: false }),
  CONSUL_HOST: str({ default: 'localhost' }),
  CONSUL_PORT: port({ default: 8500 }),
});

export const config: ServiceConfig = {
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  host: env.HOST,
  serviceName: env.SERVICE_NAME,
  serviceVersion: env.SERVICE_VERSION,

  database: {
    url: env.DATABASE_URL,
    poolMin: env.DATABASE_POOL_MIN,
    poolMax: env.DATABASE_POOL_MAX,
  },

  redis: {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD || undefined,
    db: env.REDIS_DB,
  },

  rabbitmq: {
    url: env.RABBITMQ_URL,
    exchange: env.RABBITMQ_EXCHANGE,
    queueScanRequests: env.RABBITMQ_QUEUE_SCAN_REQUESTS,
    queueScanResults: env.RABBITMQ_QUEUE_SCAN_RESULTS,
  },

  languageDetection: {
    serviceUrl: env.LANGUAGE_DETECTION_SERVICE_URL,
    timeout: 30000,
  },

  scan: {
    maxConcurrent: env.MAX_CONCURRENT_SCANS,
    timeoutMs: env.SCAN_TIMEOUT_MS,
    maxFileSizeMb: env.MAX_FILE_SIZE_MB,
    maxFilesPerScan: env.MAX_FILES_PER_SCAN,
  },

  scanners: {
    secretsEntropyThreshold: env.SECRETS_ENTROPY_THRESHOLD,
    dependencyCheckTimeout: env.DEPENDENCY_CHECK_TIMEOUT_MS,
    sastMaxDepth: env.SAST_MAX_DEPTH,
  },
};
