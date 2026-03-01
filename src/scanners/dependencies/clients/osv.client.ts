import axios, { AxiosInstance } from 'axios';
import { logger } from '../../utils/logger';
import { config } from '../../config';

/**
 * OSV (Open Source Vulnerabilities) API Client
 * Queries the OSV database for known vulnerabilities
 * https://osv.dev/
 */
export class OSVClient {
  private client: AxiosInstance;
  private baseUrl = 'https://api.osv.dev/v1';
  private cache: Map<string, any>;

  constructor() {
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: config.scanners.dependencyCheckTimeout,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Simple in-memory cache to avoid duplicate requests
    this.cache = new Map();
  }

  /**
   * Check vulnerabilities for a package
   */
  async checkVulnerabilities(
    packageName: string,
    version: string,
    ecosystem: string
  ): Promise<any[]> {
    const cacheKey = `${ecosystem}:${packageName}:${version}`;

    // Check cache first
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    try {
      logger.debug('Querying OSV database', {
        packageName,
        version,
        ecosystem,
      });

      const response = await this.client.post('/query', {
        package: {
          name: packageName,
          ecosystem: this.mapEcosystem(ecosystem),
        },
        version,
      });

      const vulnerabilities = response.data.vulns || [];

      // Cache the result
      this.cache.set(cacheKey, vulnerabilities);

      if (vulnerabilities.length > 0) {
        logger.info(`Found ${vulnerabilities.length} vulnerabilities`, {
          packageName,
          version,
        });
      }

      return vulnerabilities;
    } catch (error: any) {
      if (error.response?.status === 404) {
        // No vulnerabilities found
        this.cache.set(cacheKey, []);
        return [];
      }

      logger.error('OSV API error', {
        error: error.message,
        packageName,
        version,
      });

      // Return empty array on error to not block the scan
      return [];
    }
  }

  /**
   * Get vulnerability details by ID
   */
  async getVulnerability(vulnId: string): Promise<any> {
    try {
      const response = await this.client.get(`/vulns/${vulnId}`);
      return response.data;
    } catch (error: any) {
      logger.error('Failed to get vulnerability details', {
        vulnId,
        error: error.message,
      });
      return null;
    }
  }

  /**
   * Batch query for multiple packages
   */
  async batchQuery(
    queries: Array<{
      packageName: string;
      version: string;
      ecosystem: string;
    }>
  ): Promise<Map<string, any[]>> {
    const results = new Map<string, any[]>();

    // OSV API doesn't have native batch support, so we do parallel requests
    const promises = queries.map(async (query) => {
      const vulns = await this.checkVulnerabilities(
        query.packageName,
        query.version,
        query.ecosystem
      );
      const key = `${query.packageName}@${query.version}`;
      results.set(key, vulns);
    });

    await Promise.allSettled(promises);

    return results;
  }

  /**
   * Map our ecosystem names to OSV ecosystem names
   */
  private mapEcosystem(ecosystem: string): string {
    const mapping: Record<string, string> = {
      npm: 'npm',
      pypi: 'PyPI',
      maven: 'Maven',
      go: 'Go',
      rubygems: 'RubyGems',
      packagist: 'Packagist',
      cargo: 'crates.io',
      nuget: 'NuGet',
    };

    return mapping[ecosystem.toLowerCase()] || ecosystem;
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cache stats
   */
  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }
}
