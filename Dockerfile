FROM node:22-alpine AS base

# Install dependencies
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

# Build the application
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Statically prerendered pages bake this in at build time
# (pass --build-arg ANALYTICS_ENABLED=true to enable Matomo)
ARG ANALYTICS_ENABLED
ENV ANALYTICS_ENABLED=$ANALYTICS_ENABLED
# Compile-only build (official Payload recommendation): skips static
# prerendering so no database is needed at image build time; all routes
# render at request time. https://payloadcms.com/docs/production/building-without-a-db-connection
RUN npm run build -- --experimental-build-mode compile

# Production image
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# uid/gid 32767 matches the Dokku storage-mount convention so the app
# can write to mounted volumes (e.g. Payload media uploads)
RUN addgroup --system --gid 32767 nodejs
RUN adduser --system --uid 32767 nextjs

COPY --from=builder /app/public ./public
# Read by the news import migration at server start
COPY --from=builder /app/content ./content
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
