import axios, { AxiosInstance, AxiosResponse, AxiosError } from 'axios';
import { env } from '../config/env';

/**
 * Retry configuration for resilient API calls
 * Implements exponential backoff with jitter
 */
const RETRY_CONFIG = {
  maxRetries: 3,
  retryDelay: 1000, // Initial delay in ms
  retryableStatuses: [408, 500, 502, 503, 504], // Timeout, server errors (removed 429 to avoid aggressive retries)
};

export const apiClient: AxiosInstance = axios.create({
  baseURL: env.apiUrl,
  timeout: 30000,
  withCredentials: true, // Enable cross-origin session cookies
  headers: {
    'Content-Type': 'application/json',
  },
});

// No request interceptors needed for tokens as we use secure HTTP-only cookies

// Response interceptor for error handling and retry logic
let retryCount = 0;

apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    retryCount = 0; // Reset retry count on success
    return response;
  },
  async (error: AxiosError) => {
    const config = error.config as any;
    
    // Handle 401 - Session Expired or Unauthorized
    if (error.response?.status === 401) {
      if (!['/', '/login', '/documentation'].includes(window.location.pathname)) {
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }
    
    // Implement retry logic for transient errors
    if (!config.retryCount) {
      config.retryCount = 0;
    }
    
    const isRetryableError = 
      error.response &&
      RETRY_CONFIG.retryableStatuses.includes(error.response.status) &&
      config.retryCount < RETRY_CONFIG.maxRetries;
    
    if (isRetryableError) {
      config.retryCount += 1;
      
      // Exponential backoff with jitter
      const delay = RETRY_CONFIG.retryDelay * Math.pow(2, config.retryCount - 1) * (0.5 + Math.random());
      
      console.warn(
        `API request failed (${error.response?.status}), retrying in ${Math.round(delay)}ms...`,
        `(attempt ${config.retryCount}/${RETRY_CONFIG.maxRetries})`
      );
      
      await new Promise(resolve => setTimeout(resolve, delay));
      
      // Retry the request
      return apiClient.request(config);
    }
    
    return Promise.reject(error);
  }
);

export default apiClient;
