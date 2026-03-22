# Frontend multi-stage build: builder + minimal runtime
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies safely (fix conflict)
RUN npm install --legacy-peer-deps && npm cache clean --force

# Copy source and build
COPY . .
RUN npm run build

# Production stage: minimal runtime with serve
FROM node:20-alpine AS runtime

WORKDIR /app

# Install production server globally (lightweight alternative to node_modules)
RUN npm install -g serve --silent

# Copy built static assets from builder stage
COPY --from=builder /app/dist ./dist

EXPOSE 3000

ENV NODE_ENV=production

# Serve SPA with client-side routing support
CMD ["serve", "-s", "dist", "-l", "3000"]

