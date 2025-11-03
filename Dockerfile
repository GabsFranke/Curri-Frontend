# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install --frozen-lockfile

# Copy only necessary source and config files to improve layer caching
COPY app ./app
COPY components ./components
COPY lib ./lib
COPY hooks ./hooks
COPY store ./store
COPY styles ./styles
COPY types ./types
COPY utils ./utils
COPY config ./config
COPY public ./public
COPY next.config.* ./
COPY tsconfig.json ./
COPY middleware.ts ./

# Build the Next.js application
RUN npm run build

# Prune dev dependencies but keep typescript (needed for next.config.ts)
RUN npm prune --production && npm install typescript

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

# Set NODE_ENV
ENV NODE_ENV=production

# Copy production dependencies from builder (already pruned)
COPY --from=builder /app/node_modules ./node_modules

# Copy package files (needed by npm start)
COPY package*.json ./

# Copy built application from builder
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.ts ./next.config.ts

# Create non-root user and set ownership
RUN addgroup -g 1001 -S nodejs && \
    adduser -S -G nodejs -u 1001 nextjs && \
    chown -R nextjs:nodejs /app

USER nextjs

# Expose port
EXPOSE 3000

# Health check with error handling (exec form)
HEALTHCHECK --interval=30s --timeout=3s --start-period=40s \
  CMD ["node", "-e", "require('http').get('http://localhost:3000/api/health', (res) => process.exit(res.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"]

# Start the application
CMD ["npm", "start"]
