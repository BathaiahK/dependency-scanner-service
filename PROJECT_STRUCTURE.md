# Core Scanner Service - Project Structure

## Overview
Production-ready microservice that orchestrates multiple independent security scanners.

## Architecture

```
Core Scanner Service (Port 3002)
│
├── Language Detection Client ──> Calls Language Detection Service (Port 3001)
│
├── Scanner Modules (Independent)
│   ├── Secrets Scanner       ✅ IMPLEMENTED
│   ├── Dependency Scanner    📝 To build
│   ├── SAST Scanner          📝 To build  
│   ├── IaC Scanner           📝 To build
│   ├── Container Scanner     📝 To build
│   └── License Scanner       📝 To build
│
├── Scan Orchestrator
│   ├── Queue Management (BullMQ + Redis)
│   ├── Parallel Execution
│   └── Result Aggregation
│
└── API Layer
    ├── REST API
    ├── WebSocket (Real-time updates)
    └── Webhooks
```

## Directory Structure

```
core-scanner-service/
├── src/
│   ├── config/
│   │   └── index.ts                    # Environment configuration
│   │
│   ├── types/
│   │   └── index.ts                    # All TypeScript types
│   │
│   ├── clients/
│   │   └── languageDetection.client.ts # Calls Language Detection Service
│   │
│   ├── scanners/
│   │   ├── base/
│   │   │   └── BaseScanner.ts          # Base class for all scanners
│   │   │
│   │   ├── secrets/                    # ✅ Secrets Scanner Module
│   │   │   ├── SecretsScanner.ts       # Main scanner
│   │   │   ├── patterns.ts             # Secret patterns database
│   │   │   └── entropyAnalyzer.ts      # Entropy calculation
│   │   │
│   │   ├── dependencies/               # 📝 Dependency Scanner Module
│   │   │   ├── DependencyScanner.ts
│   │   │   ├── parsers/
│   │   │   │   ├── npm.parser.ts
│   │   │   │   ├── pip.parser.ts
│   │   │   │   ├── maven.parser.ts
│   │   │   │   └── go.parser.ts
│   │   │   └── clients/
│   │   │       ├── osv.client.ts       # OSV vulnerability database
│   │   │       └── nvd.client.ts       # NVD database
│   │   │
│   │   ├── sast/                       # 📝 SAST Scanner Module
│   │   │   ├── SASTScanner.ts
│   │   │   ├── rules/
│   │   │   │   ├── javascript.rules.ts
│   │   │   │   ├── python.rules.ts
│   │   │   │   └── java.rules.ts
│   │   │   └── analyzers/
│   │   │       ├── astAnalyzer.ts
│   │   │       └── dataFlowAnalyzer.ts
│   │   │
│   │   ├── iac/                        # 📝 IaC Scanner Module
│   │   │   ├── IaCScanner.ts
│   │   │   ├── terraform.analyzer.ts
│   │   │   ├── kubernetes.analyzer.ts
│   │   │   └── docker.analyzer.ts
│   │   │
│   │   ├── container/                  # 📝 Container Scanner Module
│   │   │   ├── ContainerScanner.ts
│   │   │   └── layers.analyzer.ts
│   │   │
│   │   └── license/                    # 📝 License Scanner Module
│   │       ├── LicenseScanner.ts
│   │       └── compatibility.checker.ts
│   │
│   ├── services/
│   │   ├── scanOrchestrator.service.ts # Coordinates all scanners
│   │   ├── queue.service.ts            # BullMQ queue management
│   │   ├── database.service.ts         # PostgreSQL operations
│   │   └── notification.service.ts     # Webhooks & notifications
│   │
│   ├── controllers/
│   │   └── scan.controller.ts          # API request handlers
│   │
│   ├── routes/
│   │   └── index.ts                    # API routes
│   │
│   ├── middleware/
│   │   ├── errorHandler.ts
│   │   ├── requestLogger.ts
│   │   ├── rateLimiter.ts
│   │   └── metrics.ts
│   │
│   ├── utils/
│   │   ├── logger.ts
│   │   └── fileTraverser.ts
│   │
│   ├── app.ts                          # Express app setup
│   └── index.ts                        # Entry point
│
├── database/
│   ├── migrations/
│   │   ├── 001_create_scans_table.sql
│   │   └── 002_create_findings_table.sql
│   └── schema.sql
│
├── Dockerfile
├── docker-compose.yml
├── package.json
├── tsconfig.json
└── README.md
```

## Scanner Independence

Each scanner is a **completely independent module**:

### ✅ Secrets Scanner
- **Location**: `src/scanners/secrets/`
- **Purpose**: Detect hardcoded secrets, API keys, credentials
- **Patterns**: 30+ secret patterns (AWS, GitHub, Slack, etc.)
- **Features**: 
  - Entropy analysis
  - False positive filtering
  - Safe redaction
- **No dependencies on other scanners**

### 📝 Dependency Scanner (Next to build)
- **Location**: `src/scanners/dependencies/`
- **Purpose**: Find vulnerable dependencies
- **Supports**: npm, pip, maven, go modules, etc.
- **Databases**: OSV, NVD
- **No dependencies on other scanners**

### 📝 SAST Scanner
- **Location**: `src/scanners/sast/`
- **Purpose**: Static analysis for code vulnerabilities
- **Features**: AST parsing, data flow analysis
- **Languages**: JavaScript, Python, Java
- **No dependencies on other scanners**

### 📝 IaC Scanner
- **Location**: `src/scanners/iac/`
- **Purpose**: Infrastructure as Code security
- **Supports**: Terraform, Kubernetes, Docker
- **No dependencies on other scanners**

## API Endpoints

```
POST   /api/v1/scan              # Start a new scan
GET    /api/v1/scan/:id          # Get scan status
GET    /api/v1/scan/:id/findings # Get findings
POST   /api/v1/scan/:id/cancel   # Cancel running scan
GET    /api/v1/scanners          # List available scanners
GET    /health                   # Health check
GET    /metrics                  # Prometheus metrics
```

## Workflow

1. **Request arrives** → API validates request
2. **Queue scan** → BullMQ adds to queue
3. **Call Language Detection Service** → Get languages
4. **Execute scanners in parallel**:
   - Secrets Scanner (always runs)
   - Dependency Scanner (if dependencies found)
   - SAST Scanner (language-specific)
   - IaC Scanner (if IaC files found)
   - Container Scanner (if Dockerfile found)
   - License Scanner (if requested)
5. **Aggregate results** → Combine all findings
6. **Store in database** → PostgreSQL
7. **Send notifications** → Webhooks
8. **Return response** → JSON with all findings

## Technologies

- **Runtime**: Node.js 18+ (TypeScript)
- **Framework**: Express.js
- **Queue**: BullMQ + Redis
- **Database**: PostgreSQL
- **Message Queue**: RabbitMQ
- **HTTP Client**: Axios
- **Logging**: Winston
- **Metrics**: Prometheus

## Next Steps

1. ✅ **Secrets Scanner** - DONE
2. **Build Dependency Scanner** - Next
3. **Build SAST Scanner**
4. **Build remaining scanners**
5. **Build Scan Orchestrator**
6. **Build API Layer**
7. **Integration tests**

## Key Design Decisions

✅ **Microservices Architecture** - Each scanner is independent
✅ **Queue-based** - Asynchronous processing
✅ **Language Detection Integration** - Calls first microservice
✅ **Pluggable Scanners** - Easy to add new scanners
✅ **Production-ready** - Logging, metrics, error handling
