// User & Authentication Types
export type UserRole = 'user' | 'admin';
export type SubscriptionPlan = 'free' | 'starter' | 'pro';

export interface IUser {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  emailVerified: boolean;
  subscriptionPlan: SubscriptionPlan;
  credits: number; // remaining video processing minutes
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: IUser;
  tokens: AuthTokens;
}

// Project Types
export type ProjectSourceType = 'upload' | 'url';
export type ProjectStatus = 'created' | 'processing' | 'ready' | 'failed';

export interface IProject {
  id: string;
  userId: string;
  title: string;
  description?: string;
  sourceType: ProjectSourceType;
  sourceVideoId?: string;
  status: ProjectStatus;
  clipsCount?: number;
  duration?: number;
  thumbnailUrl?: string;
  createdAt: string;
  updatedAt: string;
}

// Video Types
export type VideoProcessingStatus =
  | 'uploaded'
  | 'analyzing'
  | 'transcribing'
  | 'detecting_highlights'
  | 'ready'
  | 'failed';

export interface IVideoMetadata {
  duration: number; // in seconds
  width: number;
  height: number;
  frameRate: number;
  videoCodec: string;
  audioCodec: string;
  fileSize: number; // in bytes
  aspectRatio: string; // e.g. "16:9"
}

export interface IVideo {
  id: string;
  userId: string;
  projectId: string;
  originalFileName: string;
  storageKey: string;
  url: string;
  mimeType: string;
  fileSize: number;
  duration: number;
  width: number;
  height: number;
  frameRate: number;
  thumbnailUrl: string;
  processingStatus: VideoProcessingStatus;
  createdAt: string;
  updatedAt: string;
}

// Transcript Types
export interface IWordTimestamp {
  word: string;
  start: number; // seconds
  end: number;   // seconds
  confidence?: number;
}

export interface ITranscriptSegment {
  id: number | string;
  start: number;
  end: number;
  text: string;
  speaker?: string;
  words?: IWordTimestamp[];
}

export interface ITranscript {
  id: string;
  videoId: string;
  language: string;
  fullText: string;
  segments: ITranscriptSegment[];
  speakers?: string[];
  createdAt: string;
}

// Clip Types
export type AspectRatio = '9:16' | '16:9' | '1:1' | '4:5';
export type FramingMode = 'auto' | 'center' | 'manual';
export type ClipStatus = 'suggested' | 'ready' | 'rendering' | 'rendered' | 'failed';

export type CaptionTemplate =
  | 'modern'
  | 'minimal'
  | 'bold'
  | 'karaoke'
  | 'highlight'
  | 'podcast'
  | 'social';

export interface ICaptionSettings {
  template: CaptionTemplate;
  enabled: boolean;
  fontSize: number;
  primaryColor: string;
  highlightColor: string;
  outlineColor: string;
  outlineWidth: number;
  shadowColor: string;
  position: 'top' | 'middle' | 'bottom';
  offsetY?: number;
  maxWordsPerLine: number;
  hookText?: string;
  showHookOverlay?: boolean;
}

export interface IClip {
  id: string;
  userId: string;
  projectId: string;
  videoId: string;
  title: string;
  description: string;
  startTime: number;
  endTime: number;
  duration: number;
  score: number; // 0-100
  viralityReason?: string;
  hook?: string;
  topic?: string;
  reelsCaption?: string;
  shortsCaption?: string;
  aspectRatio: AspectRatio;
  framingMode: FramingMode;
  cropPosition?: number; // 0-100% horizontal center for 9:16 crop
  status: ClipStatus;
  outputUrl?: string;
  thumbnailUrl?: string;
  captionSettings: ICaptionSettings;
  createdAt: string;
  updatedAt: string;
}

// Job & Queue Processing Types
export type JobType = 'ingest' | 'transcribe' | 'highlights' | 'render_clip' | 'url_ingest';
export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface IProcessingJob {
  id: string;
  userId: string;
  videoId?: string;
  clipId?: string;
  jobType: JobType;
  status: JobStatus;
  progress: number; // 0-100
  currentStage: string;
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

// Socket Events
export interface JobProgressEvent {
  jobId: string;
  videoId?: string;
  clipId?: string;
  stage: string;
  progress: number;
  message: string;
  status: JobStatus;
  data?: any;
}

// Subscription & Billing Types
export interface IPlanDetails {
  id: SubscriptionPlan;
  name: string;
  priceUSD: number;
  priceINR: number;
  monthlyMinutes: number;
  maxUploadSizeMB: number;
  maxResolution: '720p' | '1080p' | '4k';
  watermark: boolean;
  features: string[];
}

export interface ISubscription {
  id: string;
  userId: string;
  plan: SubscriptionPlan;
  status: 'active' | 'cancelled' | 'expired' | 'past_due';
  paymentProvider: 'razorpay' | 'stripe';
  providerSubscriptionId?: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
}

export interface IUsage {
  userId: string;
  processingMinutes: number;
  generatedClips: number;
  storageUsedBytes: number;
  creditsConsumed: number;
}

// API Generic Response
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
  };
}

