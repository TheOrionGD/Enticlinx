#!/bin/bash
# Production Setup Script for Enticlinx Frontend
# Configures environment variables and builds optimized bundle

set -e

echo "======================================"
echo "Enticlinx Frontend - Production Setup"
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

# 1. Check Node.js
info_msg "Checking Node.js version..."
if ! command -v node &> /dev/null; then
    error_exit "Node.js is required but not installed"
fi
NODE_VERSION=$(node --version)
success_msg "Node.js $NODE_VERSION found"

# 2. Check npm
info_msg "Checking npm version..."
if ! command -v npm &> /dev/null; then
    error_exit "npm is required but not installed"
fi
NPM_VERSION=$(npm --version)
success_msg "npm $NPM_VERSION found"

# 3. Create .env.production file
if [ ! -f ".env.production" ]; then
    info_msg "Creating .env.production..."
    cat > .env.production << 'EOF'
# Enticlinx Frontend - Production Environment

# ──── API Configuration ────
VITE_API_URL=https://api.yourdomain.com/api

# ──── Firebase Configuration ────
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=1:your_app_id:web:your_web_config

# ──── Optional ────
VITE_LOG_LEVEL=info
VITE_ENVIRONMENT=production
EOF
    warn_msg "Created .env.production - Please update with your actual values"
fi

# 4. Install dependencies
info_msg "Installing npm dependencies..."
npm ci || npm install || error_exit "Failed to install dependencies"
success_msg "Dependencies installed"

# 5. Run linter
info_msg "Running ESLint..."
npm run lint 2>/dev/null || warn_msg "Linting had some warnings"

# 6. Run tests (optional)
read -p "Do you want to run tests? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    info_msg "Running tests..."
    npm run test:ci 2>/dev/null || npm run test || warn_msg "Tests had some failures"
fi

# 7. Build production bundle
info_msg "Building production bundle..."
npm run build || error_exit "Build failed"
success_msg "Production build completed"

# 8. Analyze bundle size
if command -v du &> /dev/null; then
    info_msg "Bundle size analysis:"
    du -sh dist/
fi

# 9. Summary
echo ""
echo "======================================"
success_msg "Frontend setup completed!"
echo "======================================"
echo ""
info_msg "Next steps:"
echo "  1. Update .env.production with production values"
echo "  2. Deploy dist/ folder to your hosting"
echo ""
echo "For local development:"
echo "  npm run dev"
echo ""
echo "For production preview:"
echo "  npm run preview"
echo ""
