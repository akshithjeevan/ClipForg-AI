import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';
import { VideoModel } from '../models/Video';
import { ProjectModel } from '../models/Project';
import { TranscriptModel } from '../models/Transcript';
import { ClipModel } from '../models/Clip';
import { ProcessingJobModel } from '../models/ProcessingJob';
import { extractAudioForTranscription, generateThumbnail, renderClip, extractVideoMetadata } from '@clipforge/video-engine';
import { transcribeAudio, detectHighlights } from '@clipforge/ai-engine';
import { getStoragePath, getFileUrl, STORAGE_DIRS } from '../config/storage';
import { emitJobProgress, emitProjectUpdated } from '../sockets/socketHandler';
import { queueManager } from '../queues/queueManager';
import { UrlImportService } from './urlImportService';
import { InstagramService } from './instagramService';

export class PipelineService {
  constructor() {
    // Register pipeline execution handler with queue
    queueManager.registerHandler('ingest', async (data) => {
      await this.runPipeline(data.videoId!, data.projectId, data.userId);
    });

    queueManager.registerHandler('url_ingest', async (data) => {
      await this.runUrlPipeline(data.url!, data.projectId, data.userId, data.payload?.autoPostTopClip);
    });
  }

  public async startUrlPipeline(
    url: string,
    projectId: string,
    userId: string,
    options?: { autoPostTopClip?: boolean }
  ): Promise<void> {
    const job = await ProcessingJobModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      jobType: 'url_ingest',
      status: 'processing',
      progress: 5,
      currentStage: 'Connecting to video host',
      startedAt: new Date(),
    });

    await queueManager.addJob('url_ingest', {
      jobId: job._id.toString(),
      projectId,
      url,
      userId,
      jobType: 'url_ingest',
      payload: options,
    });
  }

  public async runUrlPipeline(
    url: string,
    projectId: string,
    userId: string,
    autoPostTopClip = false,
    skipAutoPost = false
  ): Promise<number> {
    const project = await ProjectModel.findById(projectId);
    if (!project) return 0;

    try {
      // Fast Audio-First Path for YouTube URLs (downloads only audio first, then segments in parallel)
      if (UrlImportService.isYouTubeUrl(url)) {
        emitJobProgress(projectId, {
          jobId: projectId,
          stage: 'Connecting to Video Stream',
          progress: 5,
          message: 'Fetching YouTube stream metadata & audio track...',
          status: 'processing',
        });

        const session = await UrlImportService.prepareYouTubeStream(
          url,
          STORAGE_DIRS.audio,
          (percent) => {
            const scaledProgress = 5 + Math.round(percent * 0.2); // 5% -> 25%
            emitJobProgress(projectId, {
              jobId: projectId,
              stage: 'Downloading Audio Stream',
              progress: scaledProgress,
              message: `Downloading audio for AI transcription: ${percent}%`,
              status: 'processing',
            });
          }
        );

        const audioFilename = path.basename(session.audioPath);
        const audioStats = fs.statSync(session.audioPath);

        const video = await VideoModel.create({
          userId: new mongoose.Types.ObjectId(userId),
          projectId: project._id,
          originalFileName: session.originalFileName,
          storageKey: audioFilename,
          url,
          mimeType: 'video/mp4',
          fileSize: audioStats.size,
          duration: session.duration,
          width: session.width,
          height: session.height,
          frameRate: session.frameRate,
          videoCodec: session.videoCodec,
          audioCodec: session.audioCodec,
          thumbnailUrl: session.thumbnailUrl || project.thumbnailUrl,
          processingStatus: 'uploaded',
        });

        project.sourceVideoId = video._id as mongoose.Types.ObjectId;
        project.duration = video.duration;
        if (session.thumbnailUrl && !project.thumbnailUrl) {
          project.thumbnailUrl = session.thumbnailUrl;
        }
        await project.save();

        return await this.runYouTubeSegmentPipeline(
          video._id.toString(),
          projectId,
          userId,
          session,
          autoPostTopClip,
          skipAutoPost
        );
      }

      emitJobProgress(projectId, {
        jobId: projectId,
        stage: 'Connecting to Video Stream',
        progress: 5,
        message: 'Initializing stream download from video URL...',
        status: 'processing',
      });

      const media = await UrlImportService.downloadMedia(
        url,
        STORAGE_DIRS.uploads,
        (percent) => {
          const scaledProgress = 5 + Math.round(percent * 0.2); // 5% -> 25%
          emitJobProgress(projectId, {
            jobId: projectId,
            stage: 'Downloading Video Stream',
            progress: scaledProgress,
            message: `Downloading video from stream: ${percent}%`,
            status: 'processing',
          });
        }
      );

      const filename = path.basename(media.filePath);
      const videoUrl = getFileUrl('uploads', filename);
      const metadata = await extractVideoMetadata(media.filePath);
      const stats = fs.statSync(media.filePath);

      // Thumbnail
      const thumbFilename = `thumb_${path.parse(filename).name}.jpg`;
      const thumbPath = getStoragePath('thumbnails', thumbFilename);
      const thumbTimestamp = Math.min(2.0, Math.max(0.5, (metadata.duration || 5) / 4));
      let thumbnailUrl = '';
      try {
        await generateThumbnail(media.filePath, thumbPath, thumbTimestamp, 640);
        thumbnailUrl = getFileUrl('thumbnails', thumbFilename);
      } catch (err: any) {
        console.warn(`[Pipeline] Thumbnail warning: ${err.message}`);
      }

      const video = await VideoModel.create({
        userId: new mongoose.Types.ObjectId(userId),
        projectId: project._id,
        originalFileName: media.originalFileName,
        storageKey: filename,
        url: videoUrl,
        mimeType: 'video/mp4',
        fileSize: stats.size,
        duration: metadata.duration || media.duration || 0,
        width: metadata.width,
        height: metadata.height,
        frameRate: metadata.frameRate,
        videoCodec: metadata.videoCodec,
        audioCodec: metadata.audioCodec,
        thumbnailUrl: thumbnailUrl || project.thumbnailUrl,
        processingStatus: 'uploaded',
      });

      project.sourceVideoId = video._id as mongoose.Types.ObjectId;
      project.duration = video.duration;
      if (thumbnailUrl) project.thumbnailUrl = thumbnailUrl;
      await project.save();

      // Proceed with the rest of the AI pipeline
      await this.runPipeline(video._id.toString(), projectId, userId);
      return 0;
    } catch (error: any) {
      console.error(`[Pipeline] URL Ingest failed: ${error.message}`);
      project.status = 'failed';
      await project.save();

      emitJobProgress(projectId, {
        jobId: projectId,
        stage: 'Failed',
        progress: 0,
        message: `Video download/processing failed: ${error.message}`,
        status: 'failed',
      });
      return 0;
    }
  }

  private async runYouTubeSegmentPipeline(
    videoId: string,
    projectId: string,
    userId: string,
    session: {
      audioPath: string;
      videoStreamUrl: string;
      duration: number;
    },
    autoPostTopClip = false,
    skipAutoPost = false
  ): Promise<number> {
    const video = await VideoModel.findById(videoId);
    const project = await ProjectModel.findById(projectId);
    if (!video || !project) return 0;

    try {
      // Stage 2: Convert audio to 16kHz MP3 & Transcribe (45%)
      video.processingStatus = 'transcribing';
      await video.save();

      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Transcribing Speech & Timestamps',
        progress: 45,
        message: 'Generating word-level synchronized transcript from audio...',
        status: 'processing',
      });

      const mp3Filename = `${path.parse(video.storageKey).name}_16k.mp3`;
      const mp3Path = getStoragePath('audio', mp3Filename);
      await extractAudioForTranscription(session.audioPath, mp3Path, { sampleRate: 16000 });

      const transcriptResult = await transcribeAudio(mp3Path, {
        audioDuration: video.duration,
      });

      const transcriptDoc = await TranscriptModel.create({
        videoId: video._id,
        language: transcriptResult.language,
        fullText: transcriptResult.fullText,
        segments: transcriptResult.segments,
        speakers: transcriptResult.speakers,
      });

      // Stage 3: AI Highlight Detection (70%)
      video.processingStatus = 'detecting_highlights';
      await video.save();

      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'AI Highlight & Hook Detection',
        progress: 70,
        message: 'Detecting high-retention moments, viral hooks & punchlines...',
        status: 'processing',
      });

      // Scale maxClips dynamically from video duration (up to 20 viral shorts for long videos)
      const dynamicMaxClips = Math.min(20, Math.max(5, Math.floor((video.duration || 300) / 120)));

      const highlights = await detectHighlights(transcriptDoc.segments, {
        videoDuration: video.duration,
        videoTitle: project.title,
        targetDurationRange: '30-60',
        minDuration: 45,
        maxDuration: 50,
        maxClips: dynamicMaxClips,
      });

      // Stage 4: Smart Segment Download & Parallel 9:16 Rendering (75% -> 98%)
      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Creating Vertical Short Clips',
        progress: 75,
        message: `Fetching ${highlights.length} highlight segments & rendering 9:16 shorts...`,
        status: 'processing',
      });

      const createdClips = [];
      let completedCount = 0;
      console.log(`[Pipeline] Downloading & rendering ${highlights.length} YouTube segments (GPU-accelerated, concurrency 3)...`);

      const processHighlight = async (h: typeof highlights[number]) => {
        const baseName = path.parse(video.storageKey).name;
        const segStart = Math.round(h.startTime);
        const segEnd = Math.round(h.endTime);
        const segDuration = Math.max(0.5, h.endTime - h.startTime);

        const tempSegmentPath = getStoragePath('uploads', `seg_${baseName}_${segStart}_${segEnd}.mp4`);
        const clipFilename = `clip_${baseName}_${segStart}_${segEnd}.mp4`;
        const clipOutputPath = getStoragePath('clips', clipFilename);
        const clipUrl = getFileUrl('clips', clipFilename);

        const thumbFilename = `thumb_${path.parse(clipFilename).name}.jpg`;
        const thumbOutputPath = getStoragePath('thumbnails', thumbFilename);
        const thumbUrl = getFileUrl('thumbnails', thumbFilename);

        try {
          // Download ONLY this highlight's video segment at max quality
          await UrlImportService.downloadYouTubeSegment(
            session.videoStreamUrl,
            session.audioPath,
            h.startTime,
            h.endTime,
            tempSegmentPath
          );

          // Shift transcript timestamps by -h.startTime (explicitly copy fields from Mongoose subdocs)
          const shiftedSegments = transcriptDoc.segments
            .filter((s) => s.end > h.startTime && s.start < h.endTime)
            .map((s) => ({
              id: s.id,
              text: s.text || '',
              speaker: s.speaker,
              start: Math.max(0, s.start - h.startTime),
              end: Math.min(segDuration, s.end - h.startTime),
              words: (s.words || []).map((w) => ({
                word: w.word || '',
                start: Math.max(0, w.start - h.startTime),
                end: Math.min(segDuration, w.end - h.startTime),
                confidence: w.confidence,
              })),
            }));

          await renderClip({
            videoPath: tempSegmentPath,
            outputPath: clipOutputPath,
            startTime: 0,
            endTime: segDuration,
            aspectRatio: '9:16',
            cropPosition: 50,
            captionSettings: {
              template: 'karaoke',
              enabled: transcriptDoc.segments.length > 0,
              fontSize: 24,
              primaryColor: '#FFFFFF',
              highlightColor: '#F59E0B',
              outlineColor: '#000000',
              outlineWidth: 2,
              shadowColor: 'rgba(0,0,0,0.5)',
              position: 'bottom',
              offsetY: 220,
              maxWordsPerLine: 4,
              hookText: (h.hook || h.title || '').slice(0, 65),
              showHookOverlay: true,
            },
            transcriptSegments: shiftedSegments,
          });

          await generateThumbnail(clipOutputPath, thumbOutputPath, 1.0, 540);
        } catch (renderErr: any) {
          console.warn(`[Pipeline] Segment render warning for ${segStart}s: ${renderErr.message}`);
        } finally {
          if (fs.existsSync(tempSegmentPath)) {
            try { fs.unlinkSync(tempSegmentPath); } catch {}
          }
          completedCount += 1;
          const pct = 75 + Math.round((completedCount / Math.max(1, highlights.length)) * 20);
          emitJobProgress(projectId, {
            jobId: videoId,
            videoId,
            stage: 'Creating Vertical Short Clips',
            progress: Math.min(96, pct),
            message: `Rendered ${completedCount}/${highlights.length} vertical short clips...`,
            status: 'processing',
          });
        }

        return { h, clipUrl, thumbUrl };
      };

      // Process in batches of 3 to stay within GPU NVENC session limits and maximize throughput
      const clipRenderResults: PromiseSettledResult<{ h: typeof highlights[number]; clipUrl: string; thumbUrl: string }>[] = [];
      for (let i = 0; i < highlights.length; i += 3) {
        const batch = highlights.slice(i, i + 3);
        const batchResults = await Promise.allSettled(batch.map(processHighlight));
        clipRenderResults.push(...batchResults);
      }

      for (const result of clipRenderResults) {
        if (result.status === 'rejected') {
          console.warn('[Pipeline] A segment render task was rejected:', result.reason);
          continue;
        }
        const { h, clipUrl, thumbUrl } = result.value;

        const clipDoc = await ClipModel.create({
          userId: new mongoose.Types.ObjectId(userId),
          projectId: project._id,
          videoId: video._id,
          title: h.title,
          description: h.description,
          startTime: h.startTime,
          endTime: h.endTime,
          duration: h.duration,
          score: h.score,
          viralityReason: h.viralityReason,
          hook: h.hook,
          topic: h.topic,
          reelsCaption: h.reelsCaption,
          shortsCaption: h.shortsCaption,
          aspectRatio: '9:16',
          framingMode: 'auto',
          cropPosition: 50,
          status: 'ready',
          outputUrl: clipUrl,
          thumbnailUrl: thumbUrl,
          captionSettings: {
            template: 'karaoke',
            enabled: transcriptDoc.segments.length > 0,
            fontSize: 24,
            primaryColor: '#FFFFFF',
            highlightColor: '#F59E0B',
            outlineColor: '#000000',
            outlineWidth: 2,
            shadowColor: 'rgba(0,0,0,0.5)',
            position: 'bottom',
            offsetY: 220,
            maxWordsPerLine: 4,
            hookText: (h.hook || h.title || '').slice(0, 65),
            showHookOverlay: true,
          },
        });

        createdClips.push(clipDoc);
      }

      video.processingStatus = 'ready';
      await video.save();

      project.status = 'ready';
      project.clipsCount = createdClips.length;
      if (createdClips.length > 0 && createdClips[0].thumbnailUrl) {
        project.thumbnailUrl = createdClips[0].thumbnailUrl;
      }
      await project.save();

      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Complete',
        progress: 100,
        message: `Successfully generated ${createdClips.length} AI short clips!`,
        status: 'completed',
        data: { clips: createdClips },
      });

      emitProjectUpdated(projectId, { project, clips: createdClips });
      console.log(`[Pipeline] Successfully processed YouTube video ${videoId} with ${createdClips.length} clips.`);

      // Auto-post to Instagram Reels (unless managed by AutopilotService)
      if (!skipAutoPost && (autoPostTopClip || InstagramService.isAutoPostEnabled()) && createdClips.length > 0) {
        const quota = InstagramService.getDailyQuotaStatus();
        if (quota.availableAutoSlots > 0) {
          const sortedByScore = [...createdClips].sort((a, b) => (b.score || 0) - (a.score || 0));
          const targetIds = autoPostTopClip
            ? [sortedByScore[0]._id.toString()]
            : sortedByScore.slice(0, quota.availableAutoSlots).map((c) => c._id.toString());

          this.enqueueAutoPost(targetIds, userId);
        } else {
          console.log('[Instagram] Daily safe publish limit reached — skipping auto-post to avoid spamming.');
        }
      }
      return createdClips.length;
    } catch (error: any) {
      console.error(`[Pipeline] YouTube segment processing failed: ${error.message}`);
      video.processingStatus = 'failed';
      await video.save();

      project.status = 'failed';
      await project.save();

      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Failed',
        progress: 0,
        message: `Processing error: ${error.message}`,
        status: 'failed',
      });
      return 0;
    }
  }

  public async startPipeline(videoId: string, projectId: string, userId: string): Promise<void> {
    const job = await ProcessingJobModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      videoId: new mongoose.Types.ObjectId(videoId),
      jobType: 'ingest',
      status: 'processing',
      progress: 5,
      currentStage: 'Initializing AI Video Pipeline',
      startedAt: new Date(),
    });

    await queueManager.addJob('ingest', {
      jobId: job._id.toString(),
      projectId,
      videoId,
      userId,
      jobType: 'ingest',
    });
  }

  public async runPipeline(videoId: string, projectId: string, userId: string): Promise<void> {
    const video = await VideoModel.findById(videoId);
    const project = await ProjectModel.findById(projectId);

    if (!video || !project) {
      console.error('[Pipeline] Video or project not found for processing');
      return;
    }

    const rawVideoPath = getStoragePath('uploads', video.storageKey);

    try {
      // Stage 1: Audio Extraction (20%)
      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Extracting High-Fidelity Audio',
        progress: 20,
        message: 'Isolating audio track for AI speech analysis...',
        status: 'processing',
      });

      const audioFilename = `${path.parse(video.storageKey).name}_16k.mp3`;
      const audioPath = getStoragePath('audio', audioFilename);
      await extractAudioForTranscription(rawVideoPath, audioPath, { sampleRate: 16000 });

      // Stage 2: AI Transcription (45%)
      video.processingStatus = 'transcribing';
      await video.save();

      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Transcribing Speech & Timestamps',
        progress: 45,
        message: 'Generating word-level synchronized transcript...',
        status: 'processing',
      });

      const transcriptResult = await transcribeAudio(audioPath, {
        audioDuration: video.duration,
      });

      // Save transcript in database
      const transcriptDoc = await TranscriptModel.create({
        videoId: video._id,
        language: transcriptResult.language,
        fullText: transcriptResult.fullText,
        segments: transcriptResult.segments,
        speakers: transcriptResult.speakers,
      });

      // Stage 3: AI Highlight Detection (70%)
      video.processingStatus = 'detecting_highlights';
      await video.save();

      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'AI Highlight & Hook Detection',
        progress: 70,
        message: 'Detecting high-retention moments, viral hooks & punchlines...',
        status: 'processing',
      });

      // Scale maxClips dynamically from video duration (up to 20 viral shorts for long videos)
      const dynamicMaxClips = Math.min(20, Math.max(5, Math.floor((video.duration || 300) / 120)));

      const highlights = await detectHighlights(transcriptDoc.segments, {
        videoDuration: video.duration,
        videoTitle: project.title,
        targetDurationRange: '30-60',
        minDuration: 45,
        maxDuration: 50,
        maxClips: dynamicMaxClips,
      });

      // Stage 4: Creating Clips & Generating Preview Renders (90%)
      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Creating Vertical Short Clips',
        progress: 90,
        message: 'Reframing to 9:16 vertical format and styling captions...',
        status: 'processing',
      });

      const createdClips = [];

      // Render all clips IN PARALLEL — all FFmpeg processes run simultaneously
      console.log(`[Pipeline] Rendering ${highlights.length} clips in parallel...`);
      const clipRenderResults = await Promise.allSettled(
        highlights.map(async (h) => {
          const clipFilename = `clip_${path.parse(video.storageKey).name}_${Math.round(h.startTime)}_${Math.round(h.endTime)}.mp4`;
          const clipOutputPath = getStoragePath('clips', clipFilename);
          const clipUrl = getFileUrl('clips', clipFilename);

          const thumbFilename = `thumb_${path.parse(clipFilename).name}.jpg`;
          const thumbOutputPath = getStoragePath('thumbnails', thumbFilename);
          const thumbUrl = getFileUrl('thumbnails', thumbFilename);

          // Pre-render vertical 9:16 clip with styled captions
          try {
            await renderClip({
              videoPath: rawVideoPath,
              outputPath: clipOutputPath,
              startTime: h.startTime,
              endTime: h.endTime,
              aspectRatio: '9:16',
              cropPosition: 50,
              captionSettings: {
                template: 'karaoke',
                enabled: transcriptDoc.segments.length > 0,
                fontSize: 24,
                primaryColor: '#FFFFFF',
                highlightColor: '#F59E0B',
                outlineColor: '#000000',
                outlineWidth: 2,
                shadowColor: 'rgba(0,0,0,0.5)',
                position: 'bottom',
                offsetY: 220,
                maxWordsPerLine: 4,
                hookText: (h.hook || h.title || '').slice(0, 65),
                showHookOverlay: true,
              },
              transcriptSegments: transcriptDoc.segments,
            });

            // Generate thumbnail from rendered clip
            await generateThumbnail(clipOutputPath, thumbOutputPath, 1.0, 540);
          } catch (renderErr: any) {
            console.warn(`[Pipeline] Preview render warning for clip ${Math.round(h.startTime)}s: ${renderErr.message}`);
          }

          return { h, clipUrl, thumbUrl };
        })
      );

      // Save all successfully rendered clips to DB
      for (const result of clipRenderResults) {
        if (result.status === 'rejected') {
          console.warn('[Pipeline] A clip render task was rejected:', result.reason);
          continue;
        }
        const { h, clipUrl, thumbUrl } = result.value;

        const clipDoc = await ClipModel.create({
          userId: new mongoose.Types.ObjectId(userId),
          projectId: project._id,
          videoId: video._id,
          title: h.title,
          description: h.description,
          startTime: h.startTime,
          endTime: h.endTime,
          duration: h.duration,
          score: h.score,
          viralityReason: h.viralityReason,
          hook: h.hook,
          topic: h.topic,
          reelsCaption: h.reelsCaption,
          shortsCaption: h.shortsCaption,
          aspectRatio: '9:16',
          framingMode: 'auto',
          cropPosition: 50,
          status: 'ready',
          outputUrl: clipUrl,
          thumbnailUrl: thumbUrl,
          captionSettings: {
            template: 'karaoke',
            enabled: transcriptDoc.segments.length > 0,
            fontSize: 24,
            primaryColor: '#FFFFFF',
            highlightColor: '#F59E0B',
            outlineColor: '#000000',
            outlineWidth: 2,
            shadowColor: 'rgba(0,0,0,0.5)',
            position: 'bottom',
            offsetY: 220,
            maxWordsPerLine: 4,
            hookText: (h.hook || h.title || '').slice(0, 65),
            showHookOverlay: true,
          },
        });

        createdClips.push(clipDoc);
      }

      // Update video and project status
      video.processingStatus = 'ready';
      await video.save();

      project.status = 'ready';
      project.clipsCount = createdClips.length;
      if (createdClips.length > 0 && createdClips[0].thumbnailUrl) {
        project.thumbnailUrl = createdClips[0].thumbnailUrl;
      }
      await project.save();

      // Final complete notification (100%)
      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Complete',
        progress: 100,
        message: `Successfully generated ${createdClips.length} AI short clips!`,
        status: 'completed',
        data: { clips: createdClips },
      });

      emitProjectUpdated(projectId, { project, clips: createdClips });
      console.log(`[Pipeline] Successfully processed video ${videoId} with ${createdClips.length} clips.`);

      // Auto-post to Instagram Reels if enabled in Settings, respecting safe daily limit
      if (InstagramService.isAutoPostEnabled() && createdClips.length > 0) {
        const quota = InstagramService.getDailyQuotaStatus();
        if (quota.remainingToday > 0) {
          const sortedByScore = [...createdClips].sort((a, b) => (b.score || 0) - (a.score || 0));
          const targetIds = sortedByScore.slice(0, quota.remainingToday).map((c) => c._id.toString());
          this.enqueueAutoPost(targetIds, userId);
        }
      }
    } catch (error: any) {
      console.error(`[Pipeline] Processing failed: ${error.message}`);
      video.processingStatus = 'failed';
      await video.save();

      project.status = 'failed';
      await project.save();

      emitJobProgress(projectId, {
        jobId: videoId,
        videoId,
        stage: 'Failed',
        progress: 0,
        message: `Processing error: ${error.message}`,
        status: 'failed',
      });
    }
  }
  private enqueueAutoPost(clipIds: string[], userId: string): void {
    InstagramService.enqueueAutoPost(clipIds, userId);
  }
}

export const pipelineService = new PipelineService();

