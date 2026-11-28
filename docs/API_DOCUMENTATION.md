# ClipForge AI - API Specification & Documentation

Comprehensive REST API reference for **ClipForge AI**.

Base URL: `http://localhost:5000/api`

---

## 1. Authentication (`/api/auth`)

### `POST /api/auth/register`
Creates a new creator account with 60 free minutes trial credits.
- **Request Body:**
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "Password123!"
}
```
- **Response:** `201 Created`
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "673f4...",
      "name": "Jane Doe",
      "email": "jane@example.com",
      "credits": 60,
      "subscriptionPlan": "free",
      "role": "user"
    },
    "tokens": {
      "accessToken": "eyJhbGciOi...",
      "refreshToken": "eyJhbGciOi..."
    }
  }
}
```

### `POST /api/auth/login`
Authenticates with email and password, setting secure HTTP-only cookies.

### `POST /api/auth/refresh`
Rotates access token using valid refresh token.

### `GET /api/auth/me`
Retrieves currently authenticated session user.
- **Headers:** `Authorization: Bearer <accessToken>`

---

## 2. Projects (`/api/projects`)

### `POST /api/projects`
Creates a new video clipping project.
```json
{
  "title": "Marketing Masterclass Podcast - Ep 1",
  "sourceType": "upload",
  "description": "High engagement interview with growth leaders"
}
```

### `GET /api/projects`
Lists all projects owned by the authenticated user with status and clip count.

### `GET /api/projects/:id`
Returns full project details including linked source video, transcript segments, and generated clips.

### `DELETE /api/projects/:id`
Deletes a project and cleans up all associated clips, transcripts, and storage keys.

---

## 3. Videos (`/api/videos`)

### `POST /api/videos/upload/:projectId`
Multipart form upload of video file (`.mp4`, `.mov`, `.webm`, `.mkv`).
- **Form Data:** `video: [Binary File]`
- Automatically triggers asynchronous AI pipeline:
  1. Technical metadata extraction with FFprobe.
  2. High-definition keyframe thumbnail generation.
  3. Audio isolation (16kHz mono MP3).
  4. Whisper speech transcription with word-level timestamps.
  5. AI viral highlight analysis & scoring (1-100).
  6. 9:16 vertical clip candidate rendering with styled captions.

### `POST /api/videos/import/:projectId`
Validates external media URL with strict anti-SSRF protections.

---

## 4. Clips & Editing (`/api/clips`)

### `GET /api/clips/project/:projectId`
Lists all generated clips for a given project.

### `GET /api/clips/:id`
Retrieves individual clip metadata, framing settings, and caption configuration.

### `PATCH /api/clips/:id`
Updates clip editing properties:
```json
{
  "title": "The Growth Secret Nobody Tells You",
  "startTime": 14.5,
  "endTime": 48.0,
  "aspectRatio": "9:16",
  "cropPosition": 50,
  "captionSettings": {
    "template": "karaoke",
    "enabled": true,
    "fontSize": 26,
    "primaryColor": "#FFFFFF",
    "highlightColor": "#F59E0B",
    "position": "bottom"
  }
}
```

### `POST /api/clips/:id/render`
Initiates server-side FFmpeg rendering to burn styled captions, crop video, and generate downloadable MP4.

---

## 5. Billing & Credits (`/api/billing`)

### `GET /api/billing/status`
Returns credit balance, active subscription plan, and tier limits.

### `POST /api/billing/checkout`
Creates checkout intent for Razorpay (India) or Stripe (International).

---

## 6. Admin Management (`/api/admin`)
*(Requires role: `admin`)*

### `GET /api/admin/stats`
Platform overview: total users, projects, clips processed, uptime.

### `GET /api/admin/users`
Paginated user list.

### `PATCH /api/admin/users/:id/credits`
Manually adjusts subscriber processing minutes.

