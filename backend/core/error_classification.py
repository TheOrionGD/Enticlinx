"""
Error classification for reliable job processing.
Distinguishes transient errors (retriable) from permanent errors (non-retriable).

Classification Strategy:
- TRANSIENT: Network timeouts, connection failures, temporary DB unavailability
- PERMANENT: Job not found, invalid state, business logic errors
- STORAGE_ERROR: Replica set issues, write conflicts, connectivity problems
"""

from typing import Tuple
import structlog

logger = structlog.get_logger(__name__)


class ErrorCategory:
    """Error classification for retry decisions."""
    TRANSIENT = "transient"          # Safe to retry
    PERMANENT = "permanent"           # Do NOT retry
    STORAGE_ERROR = "storage_error"   # Retry, but with special handling
    UNKNOWN = "unknown"               # Default to not retrying


class ErrorClassifier:
    """Classify errors to determine retry strategy."""
    
    # Transient error indicators
    TRANSIENT_INDICATORS = {
        # Network/connectivity
        "timeout", "connection refused", "connection reset", "socket timeout",
        "no route to host", "temporarily unavailable", "connection timed out",
        # Task Queue (Legacy/Background)
        "task execution failed", "queue full",
        # Temporary DB issues
        "temporarily unavailable", "wait queue timeout",
        # Generic transient
        "retry", "transient", "unavailable", "try again",
    }
    
    # Storage/MongoDB specific transient errors
    STORAGE_TRANSIENT_INDICATORS = {
        "replicasetnoprimar", "noreplicaset", "no healthy node",
        "connection pool", "pool checkout timeout", "wait queue timeout",
        "connection refused", "connection reset", "ssl handshake",
        "authentication failed", "unauthorized", "denied", "forbidden",
    }
    
    # Permanent error indicators
    PERMANENT_INDICATORS = {
        # Job not found
        "not found", "no such", "does not exist", "missing",
        # Invalid state/business logic
        "invalid state", "invalid transition", "conflict", "cannot transition",
        # Invalid input
        "invalid", "malformed", "bad request", "type error",
        # Integrity violations
        "integrity violation", "constraint violation", "foreign key",
        # Not found HTTP status
        "404", "403", "401",
    }

    @staticmethod
    def classify_error(error: Exception, error_message: str = None) -> Tuple[str, str]:
        """
        Classify an error to determine retry strategy.
        
        Args:
            error: The exception object
            error_message: Optional error message override
            
        Returns:
            Tuple of (category, reason)
        """
        if error_message is None:
            error_message = str(error).lower()
        else:
            error_message = error_message.lower()
        
        error_type = type(error).__name__.lower()
        full_context = f"{error_type}: {error_message}"
        
        # Database connectivity exceptions are transient by design
        if isinstance(error, DatabaseConnectivityError):
            return ErrorCategory.TRANSIENT, f"Database connectivity issue: {error_message[:100]}"

        # Check for specific error types
        if ErrorClassifier._is_storage_error(error, error_message):
            reason = f"Database connectivity issue: {error_message[:100]}"
            return ErrorCategory.STORAGE_ERROR, reason
        
        if ErrorClassifier._is_transient_error(error, error_message):
            reason = f"Transient error, safe to retry: {error_message[:100]}"
            return ErrorCategory.TRANSIENT, reason
        
        if ErrorClassifier._is_permanent_error(error, error_message):
            reason = f"Permanent error, will not retry: {error_message[:100]}"
            return ErrorCategory.PERMANENT, reason
        
        # Specific exception type handling
        if isinstance(error, TimeoutError):
            return ErrorCategory.TRANSIENT, f"Timeout error: {error_message[:100]}"
        
        if isinstance(error, ConnectionError):
            return ErrorCategory.TRANSIENT, f"Connection error: {error_message[:100]}"
        
        if isinstance(error, RuntimeError):
            # RuntimeError can be either transient or permanent
            if "not found" in error_message or "missing" in error_message:
                return ErrorCategory.PERMANENT, f"Missing resource: {error_message[:100]}"
            elif "connection" in error_message:
                return ErrorCategory.TRANSIENT, f"Connection issue: {error_message[:100]}"
        
        # Default: don't retry unknown errors to prevent retry storms
        return ErrorCategory.UNKNOWN, f"Unknown error type: {error_message[:100]}"

    @staticmethod
    def _is_storage_error(error: Exception, error_message: str) -> bool:
        """Check if this is a MongoDB/storage connectivity issue."""
        error_type = type(error).__name__.lower()
        
        # Check for MongoDB specific errors
        if "pymongo" in error_type or "motor" in error_type:
            return True
        
        # Check for known MongoDB error messages
        for indicator in ErrorClassifier.STORAGE_TRANSIENT_INDICATORS:
            if indicator in error_message:
                return True
        
        return False

    @staticmethod
    def _is_transient_error(error: Exception, error_message: str) -> bool:
        """Check if error is transient (safe to retry)."""
        error_type = type(error).__name__.lower()
        
        # Exception type checks
        if isinstance(error, (TimeoutError, ConnectionError, OSError)):
            return True
        
        # Message pattern checks
        for indicator in ErrorClassifier.TRANSIENT_INDICATORS:
            if indicator in error_message:
                return True
        
        return False

    @staticmethod
    def _is_permanent_error(error: Exception, error_message: str) -> bool:
        """Check if error is permanent (do NOT retry)."""
        # Message pattern checks
        for indicator in ErrorClassifier.PERMANENT_INDICATORS:
            if indicator in error_message:
                return True
        
        return False

    @staticmethod
    def should_retry(category: str, retry_count: int = 0, max_retries: int = 3) -> bool:
        """
        Determine if a task should be retried based on error category.
        
        Args:
            category: Error category from classify_error()
            retry_count: Current retry attempt number
            max_retries: Maximum retries allowed
            
        Returns:
            True if should retry, False otherwise
        """
        if retry_count >= max_retries:
            return False
        
        if category == ErrorCategory.TRANSIENT:
            return True
        
        if category == ErrorCategory.STORAGE_ERROR:
            # Retry storage errors up to max_retries
            return True
        
        if category in [ErrorCategory.PERMANENT, ErrorCategory.UNKNOWN]:
            return False
        
        return False

    @staticmethod
    def get_retry_delay(category: str, retry_count: int) -> int:
        """
        Calculate retry delay in seconds using exponential backoff.
        
        Args:
            category: Error category
            retry_count: Current retry attempt (0-indexed)
            
        Returns:
            Delay in seconds
        """
        if category == ErrorCategory.TRANSIENT:
            # Exponential backoff: 2^n with jitter
            base_delay = min(2 ** retry_count, 60)  # Cap at 60s
            return base_delay
        
        if category == ErrorCategory.STORAGE_ERROR:
            # Slower backoff for storage errors: 2^(n+1)
            base_delay = min(2 ** (retry_count + 1), 120)  # Cap at 120s
            return base_delay
        
        return 0  # Don't retry


class JobNotFoundError(Exception):
    """Job does not exist in database (permanent error)."""
    pass


class JobStateConflictError(Exception):
    """Job exists but has invalid state for operation (permanent error)."""
    pass


class DatabaseConnectivityError(Exception):
    """Database connectivity issue (transient error)."""
    pass


class JobIntegrityError(Exception):
    """Job exists but has integrity violation (permanent error)."""
    pass
