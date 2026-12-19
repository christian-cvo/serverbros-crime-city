# Multi-stage Docker build for Serverbro's: Crime City
# Stage 1: Build dependencies
FROM node:20-alpine AS builder

WORKDIR /app

# Install pnpm
RUN apk add --no-cache python3 make g++ && npm install -g pnpm@9.4.0

# Copy package files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/server/package.json ./apps/server/
COPY apps/client/package.json ./apps/client/
COPY packages/shared/package.json ./packages/shared/
COPY packages/protocol/package.json ./packages/protocol/
COPY packages/physics/package.json ./packages/physics/
COPY packages/content-schema/package.json ./packages/content-schema/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build both halves of the same revision in CI
RUN pnpm --filter=@serverbros/shared --filter=@serverbros/protocol --filter=@serverbros/physics --filter=@serverbros/content-schema --filter=@serverbros/server run build

RUN pnpm --filter=@serverbros/client run build && pnpm exec vitest run packages/shared/test apps/client/test
# Stage 2: Production runtime
FROM node:20-alpine AS runtime

WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S appgroup && \
    adduser -u 1001 -S appuser -G appgroup

# Install runtime dependencies only
RUN apk add --no-cache sqlite libstdc++

# Copy built files
COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/apps/server/package.json ./apps/server/
COPY --from=builder /app/apps/client/dist ./apps/server/public
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/shared/package.json ./packages/shared/
COPY --from=builder /app/packages/protocol/dist ./packages/protocol/dist
COPY --from=builder /app/packages/protocol/package.json ./packages/protocol/
COPY --from=builder /app/packages/physics/dist ./packages/physics/dist
COPY --from=builder /app/packages/physics/package.json ./packages/physics/
COPY --from=builder /app/packages/content-schema/dist ./packages/content-schema/dist
COPY --from=builder /app/packages/content-schema/package.json ./packages/content-schema/
COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-workspace.yaml ./
COPY --from=builder /app/pnpm-lock.yaml ./

# Install production dependencies
RUN apk add --no-cache python3 make g++ && npm install -g pnpm@9.4.0 && \
    pnpm install --frozen-lockfile --prod && apk del python3 make g++ && cd apps/server && node -e "require('better-sqlite3')(':memory:').close()"

# Create data directory
RUN mkdir -p /app/data && chown -R 1001:1001 /app/data

# Switch to non-root user
USER 1001

# Expose port (will be overridden by Pelican)
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health/live || exit 1

# Start server
CMD ["node", "apps/server/dist/index.js"]
