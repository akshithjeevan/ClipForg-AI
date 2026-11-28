FROM node:20-bookworm-slim

# System dependencies: FFmpeg, Python 3, yt-dlp, faster-whisper
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    python3-pip \
    curl \
    ca-certificates \
    && pip3 install --no-cache-dir --break-system-packages yt-dlp faster-whisper \
    && rm -rf /var/lib/apt/lists/*

# Enable pnpm
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/video-engine/package.json ./packages/video-engine/
COPY packages/ai-engine/package.json ./packages/ai-engine/
COPY apps/api/package.json ./apps/api/

RUN pnpm install --filter @clipforge/api... --frozen-lockfile

# Copy source code
COPY packages ./packages
COPY apps/api ./apps/api

# Build workspace packages and API
RUN pnpm --filter @clipforge/shared-types build \
    && pnpm --filter @clipforge/video-engine build \
    && pnpm --filter @clipforge/ai-engine build \
    && pnpm --filter @clipforge/api build

# Hugging Face Spaces exposes port 7860
ENV NODE_ENV=production
ENV PORT=7860
ENV STORAGE_LOCAL_PATH=/app/apps/api/storage

RUN mkdir -p /app/apps/api/storage/uploads /app/apps/api/storage/clips /app/apps/api/storage/temp /app/apps/api/storage/thumbnails \
    && chmod -R 777 /app/apps/api/storage

EXPOSE 7860

WORKDIR /app/apps/api
CMD ["node", "dist/server.js"]
