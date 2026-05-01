# Configuration Files

This directory contains environment-specific configuration files for the Dependency Scanner Service.

## File Structure

- `local.json` - Local development environment
- `qat.json` - QA/Testing environment
- `stg.json` - Staging environment
- `prd.json` - Production environment

## Configuration Schema

### Service Configuration
- `service.name` - Service identifier
- `service.version` - Service version
- `service.host` - Bind host address
- `service.port` - Service port number

### Services
This section defines other microservices that this service depends on:
- `languageDetection` - Language detection service for identifying programming languages
  - `baseUrl` - The base URL of the service
  - `endpoints.detect` - Language detection endpoint path
  - `endpoints.health` - Health check endpoint path
  - `timeout` - Request timeout in milliseconds

### External APIs
External third-party APIs:
- `osv` - OSV (Open Source Vulnerabilities) API for vulnerability scanning
  - `baseUrl` - The base URL (`https://api.osv.dev`)
  - `endpoints.query` - Single vulnerability query endpoint
  - `endpoints.queryBatch` - Batch vulnerability query endpoint
  - `timeout` - Request timeout in milliseconds

### Infrastructure
- `database` - PostgreSQL connection settings
- `redis` - Redis cache configuration
- `rabbitmq` - Message queue configuration with scan queues

### Application Settings
- `cors` - CORS allowed origins
- `logging` - Log level and format
- `monitoring` - Metrics collection settings
- `scan` - Scanner-specific configuration
  - `maxConcurrent` - Maximum concurrent scans
  - `timeoutMs` - Scan timeout
  - `maxFileSizeMb` - Maximum file size to scan
  - `maxFilesPerScan` - Maximum files per scan operation
- `scanners` - Scanner tuning parameters
  - `secretsEntropyThreshold` - Entropy threshold for secret detection
  - `dependencyCheckTimeout` - Timeout for dependency checks

## Usage

Set the `NODE_ENV` environment variable to load the appropriate config:

```bash
# Local development
NODE_ENV=development npm start

# QA environment
NODE_ENV=qat npm start

# Staging environment
NODE_ENV=staging npm start

# Production environment
NODE_ENV=production npm start
```

## Example: Building Service URLs

```typescript
const config = loadConfig();

// Language Detection Service
const detectUrl = `${config.services.languageDetection.baseUrl}${config.services.languageDetection.endpoints.detect}`;
// Result: http://language-detection-service:3001/api/detect

// OSV API
const osvQueryUrl = `${config.externalApis.osv.baseUrl}${config.externalApis.osv.endpoints.query}`;
// Result: https://api.osv.dev/v1/query
```

## Security Notes

- **Never commit sensitive data** (passwords, API keys) to these files
- Use environment variables for secrets
- Production passwords should be managed via secret management systems
- The example configurations use placeholder values that must be replaced in actual deployments
