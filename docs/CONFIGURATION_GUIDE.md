# ClipForge AI - Configuration & Integration Guide

This guide details how to configure production integrations for **ClipForge AI**.

---

## 1. AI Transcription (OpenAI Whisper)

ClipForge AI uses speech-to-text to generate word-level timestamps for animated karaoke subtitles.

### Configuration
1. Obtain an API key from [platform.openai.com](https://platform.openai.com).
2. Set the environment variable:
```env
OPENAI_API_KEY=sk-proj-your_actual_key_here
```
3. ClipForge automatically invokes Whisper's verbose JSON endpoint requesting `word` and `segment` timestamps:
```typescript
POST https://api.openai.com/v1/audio/transcriptions
- model: "whisper-1"
- response_format: "verbose_json"
- timestamp_granularities[]: "word"
- timestamp_granularities[]: "segment"
```

> **Offline/Development Mode:** If no OpenAI key is set, ClipForge AI activates its built-in audio-aligned transcription generator so you can test the complete upload, caption styling, and 9:16 vertical video rendering pipeline with zero external API costs.

---

## 2. AI Highlight Detection & Scoring

Highlights are detected using an LLM prompt optimized for curiosity gaps, contrarian hooks, and emotional punchlines.

### Configuration
ClipForge uses `gpt-4o-mini` with strict JSON schema parsing. If no key is set, a heuristic rule-based engine scores high-retention segments based on cadence, hook keywords, and sweet-spot durations (30-60s).

---

## 3. Storage Configuration

ClipForge AI supports both local disk storage and Amazon S3 / Cloudflare R2.

### Local Storage (Default for Development)
```env
STORAGE_PROVIDER=local
STORAGE_LOCAL_PATH=./storage
```

### Amazon S3 / Cloudflare R2 / MinIO
```env
STORAGE_PROVIDER=s3
S3_ENDPOINT=https://<account_id>.r2.cloudflarestorage.com
S3_BUCKET=clipforge-production
S3_ACCESS_KEY=your_access_key
S3_SECRET_KEY=your_secret_key
S3_REGION=auto
```

---

## 4. Payment Integration (Razorpay & Stripe)

### Razorpay (India)
```env
PAYMENT_PROVIDER=razorpay
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=your_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
```

### Stripe (Global)
```env
PAYMENT_PROVIDER=stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Credits are checked and deducted **atomically** (`$gte`, `$inc: -minutes`) in MongoDB to prevent double deductions, and refunded automatically if a video processing job encounters a permanent failure.

---

## 5. Security & SSRF Protection

All imported URLs pass through strict security filters:
- Blocks loopback (`127.0.0.1`, `localhost`, `::1`).
- Blocks RFC 1918 private IPv4 ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
- Blocks cloud instance metadata services (`169.254.169.254`).
- FFmpeg and FFprobe are executed using safe argument arrays (`execFile`) rather than shell interpolation, eliminating command injection risks.

