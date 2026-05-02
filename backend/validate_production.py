"""
Comprehensive Production Validation Script
Validates all critical configurations before deployment
"""

import os
import json
import sys
import asyncio
from pathlib import Path

class Color:
    RED = '\033[91m'
    GREEN = '\033[92m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    END = '\033[0m'

def print_header(text):
    print(f"\n{Color.BLUE}{'='*60}")
    print(f"{text.center(60)}")
    print(f"{'='*60}{Color.END}\n")

def print_success(text):
    print(f"{Color.GREEN}✓ {text}{Color.END}")

def print_error(text):
    print(f"{Color.RED}✗ {text}{Color.END}")

def print_warning(text):
    print(f"{Color.YELLOW}⚠ {text}{Color.END}")

def print_info(text):
    print(f"{Color.BLUE}ℹ {text}{Color.END}")

class ProductionValidator:
    def __init__(self):
        self.errors = []
        self.warnings = []
        self.passed_checks = []
    
    def check_environment_variables(self):
        """Check critical environment variables"""
        print_info("Checking environment variables...")
        
        critical_vars = [
            'VITE_MONGODB_URI',
            'VITE_REDIS_URI',
            'VITE_GEMINI_API_KEY',
            'NODE_ENV',
            'ALLOWED_ORIGINS',
        ]
        
        for var in critical_vars:
            value = os.getenv(var, '')
            
            if not value or value.strip() == '':
                self.errors.append(f"Missing critical environment variable: {var}")
            else:
                self.passed_checks.append(f"Environment variable {var} set")
    
    def check_node_env(self):
        """Verify NODE_ENV is production"""
        print_info("Checking environment mode...")
        
        node_env = os.getenv('NODE_ENV', '')
        
        if node_env == 'production':
            self.passed_checks.append("NODE_ENV set to production")
        elif node_env == 'staging':
            self.warnings.append("NODE_ENV is staging, should use production for high-security deployments")
        else:
            self.errors.append(f"NODE_ENV should be 'production', found: {node_env}")
    
    def check_cors_config(self):
        """Verify CORS is properly configured"""
        print_info("Checking CORS configuration...")
        
        allowed_origins = os.getenv('ALLOWED_ORIGINS', '')
        
        if not allowed_origins:
            self.errors.append("ALLOWED_ORIGINS is not configured")
        else:
            origins = [o.strip() for o in allowed_origins.split(',')]
            
            # Check for localhost in production
            if any('localhost' in o or '127.0.0.1' in o for o in origins):
                self.warnings.append("Localhost found in ALLOWED_ORIGINS - should not be in production")
            
            # Check for HTTPS
            http_origins = [o for o in origins if o.startswith('http://')]
            if http_origins:
                self.warnings.append(f"Non-HTTPS origins found (will fail in production): {', '.join(http_origins)}")
            
            self.passed_checks.append(f"CORS configured with {len(origins)} origin(s)")
    
    def check_mongodb_uri(self):
        """Validate MongoDB URI format"""
        print_info("Checking MongoDB URI...")
        
        uri = os.getenv('VITE_MONGODB_URI', '')
        
        if not uri:
            self.errors.append("MONGODB_URI is not set")
        elif not uri.startswith('mongodb://') and not uri.startswith('mongodb+srv://'):
            self.errors.append("Invalid MongoDB URI format")
        elif 'localhost' in uri or '127.0.0.1' in uri:
            self.warnings.append("MongoDB running on localhost - not recommended for production")
        else:
            self.passed_checks.append("MongoDB URI valid")
    
    def check_redis_uri(self):
        """Validate Redis URI format"""
        print_info("Checking Redis URI...")
        
        uri = os.getenv('VITE_REDIS_URI', '')
        
        if not uri:
            self.warnings.append("REDIS_URI not set - Redis features disabled")
        elif not uri.startswith('redis://'):
            self.errors.append("Invalid Redis URI format")
        else:
            self.passed_checks.append("Redis URI valid")
    
    
    async def check_database_connection(self):
        """Test MongoDB connection"""
        print_info("Testing MongoDB connection...")
        
        try:
            from motor.motor_asyncio import AsyncClient
            
            uri = os.getenv('VITE_MONGODB_URI', '')
            if not uri:
                self.errors.append("Cannot test MongoDB: URI not configured")
                return
            
            client = AsyncClient(uri, serverSelectionTimeoutMS=5000)
            await client.admin.command('ping')
            client.close()
            
            self.passed_checks.append("MongoDB connection successful")
        except Exception as e:
            self.errors.append(f"MongoDB connection failed: {str(e)}")
    
    async def check_redis_connection(self):
        """Test Redis connection"""
        print_info("Testing Redis connection...")
        
        try:
            import redis.asyncio as redis
            
            uri = os.getenv('VITE_REDIS_URI', '')
            if not uri:
                self.warnings.append("Redis not configured - caching disabled")
                return
            
            r = redis.from_url(uri, socket_connect_timeout=5)
            await r.ping()
            await r.close()
            
            self.passed_checks.append("Redis connection successful")
        except Exception as e:
            self.warnings.append(f"Redis connection failed: {str(e)} (optional service)")
    
    def generate_report(self):
        """Generate validation report"""
        print_header("Production Validation Report")
        
        print(f"Checks Passed: {len(self.passed_checks)}")
        for check in self.passed_checks:
            print_success(check)
        
        if self.warnings:
            print(f"\nWarnings: {len(self.warnings)}")
            for warning in self.warnings:
                print_warning(warning)
        
        if self.errors:
            print(f"\nErrors: {len(self.errors)}")
            for error in self.errors:
                print_error(error)
        
        print_header("Validation Summary")
        
        if self.errors:
            print_error(f"Validation FAILED ({len(self.errors)} errors)")
            return False
        elif self.warnings:
            print_warning(f"Validation PASSED with {len(self.warnings)} warning(s)")
            print_info("Review warnings before deploying to production")
            return True
        else:
            print_success("Validation PASSED - Ready for production!")
            return True
    
    async def run_all_checks(self):
        """Run all validation checks"""
        print_header("EntityEase Production Validator")
        print_info("Running comprehensive production validation...")
        
        self.check_environment_variables()
        self.check_node_env()
        self.check_cors_config()
        self.check_mongodb_uri()
        self.check_redis_uri()
        
        # Run async checks
        await self.check_database_connection()
        await self.check_redis_connection()
        
        # Generate report
        success = self.generate_report()
        return success

async def main():
    validator = ProductionValidator()
    success = await validator.run_all_checks()
    sys.exit(0 if success else 1)

if __name__ == '__main__':
    asyncio.run(main())
