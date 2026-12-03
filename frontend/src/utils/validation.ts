/**
 * Data Validation Utilities
 * Comprehensive validation for production forms and API calls
 */

export interface ValidationRule {
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  required?: boolean;
  custom?: (value: any) => boolean | string;
}

export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Email validation
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Password validation - must meet production security standards
 */
export function isValidPassword(password: string): { valid: boolean; message?: string } {
  if (!password || password.length < 12) {
    return { valid: false, message: 'Password must be at least 12 characters' };
  }

  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain uppercase letter' };
  }

  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain lowercase letter' };
  }

  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain number' };
  }

  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return { valid: false, message: 'Password must contain special character' };
  }

  return { valid: true };
}

/**
 * Validate against rules
 */
export function validateField(value: any, rules: ValidationRule): string | null {
  // Check required
  if (rules.required && !value) {
    return 'This field is required';
  }

  if (!value) {
    return null; // Empty but not required
  }

  // Check minLength
  if (rules.minLength && value.length < rules.minLength) {
    return `Minimum ${rules.minLength} characters required`;
  }

  // Check maxLength
  if (rules.maxLength && value.length > rules.maxLength) {
    return `Maximum ${rules.maxLength} characters allowed`;
  }

  // Check pattern
  if (rules.pattern && !rules.pattern.test(value)) {
    return 'Invalid format';
  }

  // Check custom validation
  if (rules.custom) {
    const result = rules.custom(value);
    if (result !== true) {
      return typeof result === 'string' ? result : 'Invalid value';
    }
  }

  return null;
}

/**
 * Validate multiple fields
 */
export function validateForm(
  data: Record<string, any>,
  schema: Record<string, ValidationRule>
): ValidationError[] {
  const errors: ValidationError[] = [];

  for (const [field, rules] of Object.entries(schema)) {
    const error = validateField(data[field], rules);
    if (error) {
      errors.push({ field, message: error });
    }
  }

  return errors;
}

/**
 * Sanitize string to prevent XSS
 */
export function sanitizeString(input: string): string {
  const div = document.createElement('div');
  div.textContent = input;
  return div.innerHTML;
}

/**
 * Validate clinical note content
 */
export function validateNoteContent(
  content: string
): { valid: boolean; message?: string } {
  if (!content || content.trim().length === 0) {
    return { valid: false, message: 'Note cannot be empty' };
  }

  if (content.length > 50000) {
    return { valid: false, message: 'Note cannot exceed 50,000 characters' };
  }

  return { valid: true };
}

/**
 * Validate patient information
 */
export function validatePatientInfo(
  patientName: string,
  patientId?: string
): { valid: boolean; message?: string } {
  if (!patientName || patientName.trim().length === 0) {
    return { valid: false, message: 'Patient name is required' };
  }

  if (patientName.length > 200) {
    return { valid: false, message: 'Patient name too long' };
  }

  // Basic name validation - allow letters, numbers, spaces, hyphens, apostrophes
  const nameRegex = /^[a-zA-Z0-9\s\-']*$/;
  if (!nameRegex.test(patientName)) {
    return { valid: false, message: 'Patient name contains invalid characters' };
  }

  return { valid: true };
}

/**
 * Rate limiting tracker for client-side
 */
export class ClientRateLimiter {
  private requests: Map<string, number[]> = new Map();
  private maxRequests: number;
  private windowMs: number;

  constructor(maxRequests: number = 10, windowMs: number = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  /**
   * Check if request is allowed
   */
  isAllowed(key: string): boolean {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    if (!this.requests.has(key)) {
      this.requests.set(key, [now]);
      return true;
    }

    const timestamps = this.requests.get(key)!;
    const recentRequests = timestamps.filter((t) => t > windowStart);

    if (recentRequests.length < this.maxRequests) {
      recentRequests.push(now);
      this.requests.set(key, recentRequests);
      return true;
    }

    return false;
  }

  /**
   * Get remaining requests
   */
  getRemaining(key: string): number {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    if (!this.requests.has(key)) {
      return this.maxRequests;
    }

    const timestamps = this.requests.get(key)!;
    const recentRequests = timestamps.filter((t) => t > windowStart);

    return Math.max(0, this.maxRequests - recentRequests.length);
  }

  /**
   * Get time until reset
   */
  getResetTime(key: string): number {
    if (!this.requests.has(key)) {
      return 0;
    }

    const timestamps = this.requests.get(key)!;
    if (timestamps.length === 0) {
      return 0;
    }

    const oldestRequest = Math.min(...timestamps);
    const resetTime = oldestRequest + this.windowMs;
    return Math.max(0, resetTime - Date.now());
  }
}
