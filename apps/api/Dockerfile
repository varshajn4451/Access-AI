# ─── Stage 1: Builder ────────────────────────────────────────────────────────
FROM node:22-slim AS builder

# Install build tools needed for native addons (bcrypt uses node-gyp)
# + OpenSSL for Prisma query engine
RUN apt-get update -qq && \
    apt-get install -y --no-install-recommends \
        openssl libssl-dev ca-certificates \
        python3 make g++ && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy monorepo manifests first (layer cache optimisation)
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

# Install all deps — no --ignore-scripts so bcrypt native addon compiles
RUN npm install

# Copy source
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

# Generate Prisma client
RUN cd apps/api && npx prisma generate

# Compile TypeScript → JavaScript
RUN npm run build:api

# ─── Stage 2: Production image ───────────────────────────────────────────────
FROM node:22-slim AS production

# OpenSSL at runtime for Prisma query engine
RUN apt-get update -qq && \
    apt-get install -y --no-install-recommends \
        openssl libssl-dev ca-certificates && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy monorepo manifests
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared/package.json ./packages/shared/

# Copy ALL node_modules from builder (includes compiled native bindings for bcrypt)
# We copy from builder instead of running npm install again so binaries are correct
COPY --from=builder /app/node_modules ./node_modules

# Copy compiled output + prisma schema + shared package
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/packages ./packages

# Re-generate Prisma client against production node_modules
RUN cd apps/api && npx prisma generate

# Create SQLite volume directory + set permissions
RUN mkdir -p /data && chown -R node:node /data /app

USER node

EXPOSE 3001

WORKDIR /app/apps/api

# Run DB migrations then start server
CMD ["sh", "-c", "DATABASE_URL=file:/data/prod.db npx prisma migrate deploy && node dist/index.js"]
