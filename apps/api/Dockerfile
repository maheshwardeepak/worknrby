# ============================================
# Worknrby API - Dockerfile
# ============================================

FROM node:24-alpine

WORKDIR /app

ENV npm_config_nodedir=/usr/local

# Install the native build toolchain before `pnpm install` so bcrypt can compile
# when prebuilt binaries are unavailable.
RUN apk add --no-cache python3 make g++
RUN apk add --no-cache openssl1.1-compat || apk add --no-cache libssl3 openssl

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy workspace files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/contracts/package.json ./packages/contracts/
COPY apps/api/package.json ./apps/api/

# Install dependencies
RUN pnpm install --frozen-lockfile 2>/dev/null || pnpm install

# Copy source code
COPY packages/shared ./packages/shared
COPY packages/contracts ./packages/contracts
COPY apps/api ./apps/api

# Generate Prisma client with musl binary
RUN cd apps/api && npx prisma generate

# Build the API
RUN pnpm --filter @worknrby/api build

EXPOSE 3000

# Run from monorepo root so pnpm hoisted node_modules resolve correctly
WORKDIR /app
CMD ["sh", "-c", "pnpm --filter @worknrby/api exec prisma migrate deploy && pnpm --filter @worknrby/api exec node dist/apps/api/src/main.js"]
