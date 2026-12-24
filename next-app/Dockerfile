# Multi-stage Dockerfile for Next.js (output: "standalone") + Prisma 7

FROM node:24-alpine AS base
RUN apk add --no-cache libc6-compat && npm install -g pnpm
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
RUN apk add --no-cache ca-certificates unzip
COPY --from=deps /app/node_modules ./node_modules

ARG SKIP_KANJIVG_SYNC=0
COPY scripts/sync-kanjivg.mjs ./scripts/sync-kanjivg.mjs
RUN if [ "$SKIP_KANJIVG_SYNC" != "1" ]; then node scripts/sync-kanjivg.mjs; fi

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
# Dummy URL for prisma generate during build (no live DB required)
ENV DATABASE_URL="postgresql://kanji:kanji@localhost:5432/learn_kanji?schema=public"

RUN pnpm exec prisma generate && pnpm build

FROM node:24-alpine AS runner
RUN apk add --no-cache libc6-compat

# Install Prisma 7 CLI & dotenv at root /node_modules so prisma.config.ts resolves them
# without colliding with Next.js standalone /app/node_modules (npm 11 fails in WORKDIR /)
RUN mkdir -p /tmp/prisma-cli \
  && npm install --prefix /tmp/prisma-cli --no-save --no-package-lock prisma@7 dotenv \
  && mv /tmp/prisma-cli/node_modules /node_modules \
  && rm -rf /tmp/prisma-cli

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV PATH="/node_modules/.bin:$PATH"

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts

USER nextjs

EXPOSE 3000

CMD ["sh", "-c", "npx --no-install prisma migrate deploy && node server.js"]
