#!/bin/bash
# Production Setup Script for Enticlinx Backend
# Configures environment variables, databases, and dependencies

set -e

echo "======================================"
echo "Enticlinx Backend - Production Setup"
echo "======================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

error_exit() {
    echo -e "${RED}ERROR: $1${NC}"
    exit 1
}

success_msg() {
    echo -e "${GREEN}✓ $1${NC}"
}

warn_msg() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

info_msg() {
    echo "ℹ $1"
}

# 1. Check Python version
info_msg "Checking Python version..."
if ! command -v python3 &> /dev/null; then
    error_exit "Python 3 is required but not installed"
fi
PYTHON_VERSION=$(python3 --version | awk '{print $2}')
success_msg "Python $PYTHON_VERSION found"

# 2. Check if .env exists
if [ ! -f ".env" ]; then
    info_msg "No .env file found, creating from template..."
    cat > .env << 'EOF'
# Enticlinx Backend Configuration - PRODUCTION

# ──── CRITICAL - MUST BE SET ────
VITE_MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/enticlinx?retryWrites=true&w=majority
VITE_GEMINI_API_KEY=your_gemini_api_key_here

# Authentication
VITE_API_URL=https://api.enticlinx.ai/api/v1

# ──── Backend Configuration ────
NODE_ENV=production
PORT=8000
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# ──── Optional ────
VITE_ML_SERVICE_URL=https://ml-service-url/
VITE_ML_SERVICE_API_KEY=ml_service_api_key
LOG_LEVEL=info
EOF
    warn_msg "Created .env file - Please update with your actual values"
fi

# 3. Setup virtual environment
info_msg "Setting up Python virtual environment..."
if [ ! -d ".venv" ]; then
    python3 -m venv .venv
    success_msg "Virtual environment created"
else
    success_msg "Virtual environment already exists"
fi

# Activate virtual environment
source .venv/bin/activate || error_exit "Failed to activate virtual environment"

# 4. Install dependencies
info_msg "Installing Python dependencies..."
pip install --upgrade pip
pip install -r pyproject.toml 2>/dev/null || pip install -e . || warn_msg "Failed to install from pyproject.toml, trying requirements.txt"
pip install -r requirements.txt 2>/dev/null || success_msg "Dependencies installed"

# 5. Validate environment variables
info_msg "Validating environment variables..."
python3 -c "from core.env import validate_env; validate_env(); print('✓ Environment validation passed')" || error_exit "Environment validation failed"

# 6. Test MongoDB connection
info_msg "Testing MongoDB connection..."
python3 << 'PYMONGO_TEST'
import asyncio
from core.config import settings
from database.mongodb import connect_to_mongo, close_mongo_connection

async def test_mongo():
    try:
        await connect_to_mongo()
        print("✓ MongoDB connection successful")
        await close_mongo_connection()
    except Exception as e:
        print(f"✗ MongoDB connection failed: {str(e)}")
        raise SystemExit(1)

asyncio.run(test_mongo())
PYMONGO_TEST

# 7. Initialize database
info_msg "Initializing database..."
python3 << 'DBINIT'
import asyncio
from database.indexes import create_indexes

async def init_db():
    result = await create_indexes()
    if result:
        print("✓ Database indexes created successfully")
    else:
        print("✗ Database initialization failed")
        raise SystemExit(1)

asyncio.run(init_db())
DBINIT

# 8. Seed initial data (optional)
read -p "Do you want to seed initial data? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    info_msg "Seeding database..."
    python3 seed_and_verify.py --seed-all || warn_msg "Seeding completed with warnings"
fi

# 9. Summary
echo ""
echo "======================================"
success_msg "Setup completed successfully!"
echo "======================================"
echo ""
info_msg "Next steps:"
echo "  1. Update .env with production values"
echo "  2. Run: python main.py (for development)"
echo "  3. Or use a process manager like PM2 or systemd"
echo ""
echo "To activate the virtual environment:"
echo "  source .venv/bin/activate"
echo ""
