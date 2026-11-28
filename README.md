# ClipForge AI 🎬⚡

**ClipForge AI** is a production-ready, full-stack AI-powered video clipping SaaS platform that converts long-form video content into viral short clips with animated captions, smart reframing, and AI highlight detection.

---

## 🌟 Key Features

- **Automated AI Video Clipping**: Analyzes transcripts to identify viral hooks, key takeaways, and emotional high points.
- **Speech-to-Text with Timestamps**: High-accuracy word-level and sentence-level transcription.
- **Smart Reframing (9:16, 1:1, 4:5)**: Face detection and dynamic speaker centering for vertical video formats.
- **Dynamic Captions & Styles**: Modern, bold, karaoke, and highlight subtitle presets burned via server-side FFmpeg.
- **Interactive In-Browser Editor**: Scrubber timeline, clip trimming, caption customization, and aspect ratio switcher.
- **SaaS Architecture**: JWT authentication, rate limiting, credit deduction, subscription plans, and admin analytics.
- **Real-Time Job Updates**: Socket.IO processing events with BullMQ background job queues.

---

## 🛠️ Monorepo Structure

```
clipforge-ai/
├── apps/
│   ├── web/               # Next.js 15 (App Router) frontend
│   └── api/               # Express.js + Mongoose backend
├── packages/
│   ├── shared-types/      # TypeScript interfaces and shared constants
│   ├── video-engine/      # FFmpeg/FFprobe processing pipeline
│   └── ai-engine/         # AI transcription & highlight detection
└── docker-compose.yml     # Containerized setup (MongoDB, Redis, API, Web, Worker)
```

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js 18+ (Node 20+ recommended)
- pnpm 9+
- FFmpeg & FFprobe installed and available in `PATH`
- MongoDB & Redis (or run via Docker Compose)

### Installation

1. Clone the repository and install dependencies:
```bash
pnpm install
```

2. Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

3. Run with Docker Compose (recommended for full environment):
```bash
docker-compose up -d
```

Or run locally:
```bash
# Start API & Worker
pnpm dev:api

# Start Web Frontend
pnpm dev:web
```

---

## 🔒 Security & Best Practices

- Zero shell command injection: safe argument arrays used for all FFmpeg / FFprobe executions.
- Rate limiting, HTTP-only JWT cookies, CSRF and CORS protections.
- Strict SSRF protections for URL imports with private IP blocklists.

