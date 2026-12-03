/**
 * Production Error Handler
 * Creates user-friendly error messages and logs for debugging
 */

import axiosError, { AxiosError } from 'axios';

export interface ApiErrorResponse {
  statusCode: number;
  message: string;
  errorId?: string;
  details?: Record<string, any>;
}

export interface UserFriendlyError {
  title: string;
  message: string;
  retryable: boolean;
  statusCode: number;
}

/**
 * Map API errors to user-friendly messages
 */
export function getErrorMessage(error: any): UserFriendlyError {
  if (error?.response?.status === 401) {
    return {
      title: 'Session Expired',
      message: 'Your session has expired. Please log in again.',
      retryable: true,
      statusCode: 401,
    };
  }

  if (error?.response?.status === 403) {
    return {
      title: 'Access Denied',
      message: 'You do not have permission to perform this action.',
      retryable: false,
      statusCode: 403,
    };
  }

  if (error?.response?.status === 404) {
    return {
      title: 'Not Found',
      message: 'The requested resource was not found.',
      retryable: false,
      statusCode: 404,
    };
  }

  if (error?.response?.status === 429) {
    return {
      title: 'Rate Limited',
      message: 'Too many requests. Please wait a moment and try again.',
      retryable: true,
      statusCode: 429,
    };
  }

  if (error?.response?.status === 500) {
    return {
      title: 'Server Error',
      message: 'A server error occurred. Please try again later.',
      retryable: true,
      statusCode: 500,
    };
  }

  if (error?.response?.status === 503) {
    return {
      title: 'Service Unavailable',
      message: 'The service is temporarily unavailable. Please try again later.',
      retryable: true,
      statusCode: 503,
    };
  }

  if (error?.code === 'ECONNABORTED') {
    return {
      title: 'Request Timeout',
      message: 'The request took too long. Please check your connection and try again.',
      retryable: true,
      statusCode: 0,
    };
  }

  if (error?.code === 'ERR_NETWORK') {
    return {
      title: 'Connection Error',
      message: 'Unable to connect to the server. Please check your internet connection.',
      retryable: true,
      statusCode: 0,
    };
  }

  if (error?.response?.data?.message) {
    return {
      title: 'Error',
      message: error.response.data.message,
      retryable: false,
      statusCode: error.response.status || 0,
    };
  }

  return {
    title: 'Unexpected Error',
    message: 'An unexpected error occurred. Please try again.',
    retryable: true,
    statusCode: 0,
  };
}

/**
 * Log error with context for debugging
 */
export function logError(
  context: string,
  error: any,
  additionalData?: Record<string, any>
): void {
  const timestamp = new Date().toISOString();
  const errorData = {
    timestamp,
    context,
    status: error?.response?.status,
    statusText: error?.response?.statusText,
    message: error?.message,
    code: error?.code,
    url: error?.config?.url,
    method: error?.config?.method,
    ...additionalData,
  };

  console.error(`[${context}]`, errorData);

  // In production, send to error tracking service
  // Example: Sentry.captureException(error, { extra: errorData });
}

/**
 * Format validation errors
 */
export function formatValidationErrors(errors: Record<string, string[]>): string {
  return Object.values(errors)
    .flat()
    .join('; ');
}
