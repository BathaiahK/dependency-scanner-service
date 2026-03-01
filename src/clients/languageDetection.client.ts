import axios, { AxiosInstance } from 'axios';
import { config } from '../config';
import { logger } from '../utils/logger';
import {
  LanguageDetectionRequest,
  LanguageDetectionResponse,
} from '../types';

/**
 * Client for Language Detection Microservice
 * Handles communication with the language detection service
 */
export class LanguageDetectionClient {
  private client: AxiosInstance;
  private baseUrl: string;

  constructor() {
    this.baseUrl = config.languageDetection.serviceUrl;
    
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: config.languageDetection.timeout,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': `${config.serviceName}/${config.serviceVersion}`,
      },
    });

    // Request interceptor for logging
    this.client.interceptors.request.use(
      (config) => {
        logger.debug('Language Detection API request', {
          method: config.method,
          url: config.url,
        });
        return config;
      },
      (error) => {
        logger.error('Language Detection API request error', { error });
        return Promise.reject(error);
      }
    );

    // Response interceptor for logging
    this.client.interceptors.response.use(
      (response) => {
        logger.debug('Language Detection API response', {
          status: response.status,
          url: response.config.url,
        });
        return response;
      },
      (error) => {
        logger.error('Language Detection API response error', {
          status: error.response?.status,
          url: error.config?.url,
          error: error.message,
        });
        return Promise.reject(error);
      }
    );
  }

  /**
   * Detect languages in a project
   */
  async detect(
    request: LanguageDetectionRequest
  ): Promise<LanguageDetectionResponse> {
    try {
      logger.info('Calling Language Detection Service', {
        projectPath: request.projectPath,
      });

      const response = await this.client.post<LanguageDetectionResponse>(
        '/api/v1/detect',
        request
      );

      logger.info('Language detection completed', {
        primaryLanguage: response.data.primaryLanguage?.language,
        languagesCount: response.data.languages.length,
        duration: response.data.duration,
      });

      return response.data;
    } catch (error: any) {
      if (error.response) {
        // Service returned an error
        throw new Error(
          `Language Detection Service error: ${error.response.status} - ${
            error.response.data?.message || error.message
          }`
        );
      } else if (error.request) {
        // Service is unreachable
        throw new Error(
          `Language Detection Service unreachable at ${this.baseUrl}`
        );
      } else {
        throw new Error(`Language detection failed: ${error.message}`);
      }
    }
  }

  /**
   * Get list of supported languages
   */
  async getSupportedLanguages(): Promise<string[]> {
    try {
      const response = await this.client.get<{ languages: string[] }>(
        '/api/v1/languages'
      );
      return response.data.languages;
    } catch (error: any) {
      logger.warn('Failed to get supported languages', { error: error.message });
      return [];
    }
  }

  /**
   * Check if the Language Detection Service is healthy
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/health', { timeout: 5000 });
      return response.status === 200;
    } catch (error) {
      logger.warn('Language Detection Service health check failed');
      return false;
    }
  }
}
