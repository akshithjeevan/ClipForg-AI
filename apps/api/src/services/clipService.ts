import path from 'path';
import mongoose from 'mongoose';
import { ClipModel, IClipDocument } from '../models/Clip';
import { VideoModel } from '../models/Video';
import { TranscriptModel } from '../models/Transcript';
import { renderClip, generateThumbnail } from '@clipforge/video-engine';
import { getStoragePath, getFileUrl } from '../config/storage';
import { UrlImportService } from './urlImportService';
import fs from 'fs';
import { ICaptionSettings, AspectRatio, FramingMode } from '@clipforge/shared-types';

export class ClipService {
  public static async getClipsForProject(projectId: string): Promise<IClipDocument[]> {
    return await ClipModel.find({ projectId: new mongoose.Types.ObjectId(projectId) })
      .sort({ score: -1 })
      .exec();
  }

  public static async getClipById(clipId: string, userId: string): Promise<IClipDocument> {
    const clip = await ClipModel.findOne({
      _id: new mongoose.Types.ObjectId(clipId),
      userId: new mongoose.Types.ObjectId(userId),
    });

    if (!clip) {
      throw new Error('Clip not found or unauthorized');
    }

    return clip;
  }

  public static async updateClipSettings(
    clipId: string,
    userId: string,
    updates: {
      title?: string;
      startTime?: number;
      endTime?: number;
      aspectRatio?: AspectRatio;
      framingMode?: FramingMode;
      cropPosition?: number;
      captionSettings?: Partial<ICaptionSettings>;
    }
  ): Promise<IClipDocument> {
    const clip = await this.getClipById(clipId, userId);

    if (updates.title) clip.title = updates.title.trim();
    if (typeof updates.startTime === 'number') clip.startTime = updates.startTime;
    if (typeof updates.endTime === 'number') clip.endTime = updates.endTime;
    if (clip.endTime > clip.startTime) {
      clip.duration = parseFloat((clip.endTime - clip.startTime).toFixed(2));
    }
    if (updates.aspectRatio) clip.aspectRatio = updates.aspectRatio;
    if (updates.framingMode) clip.framingMode = updates.framingMode;
    if (typeof updates.cropPosition === 'number') clip.cropPosition = updates.cropPosition;

    if (updates.captionSettings) {
      clip.captionSettings = {
        ...clip.captionSettings,
        ...updates.captionSettings,
      };
    }

    await clip.save();
    return clip;
  }

  public static async renderCustomClip(clipId: string, userId: string): Promise<IClipDocument> {
    const clip = await this.getClipById(clipId, userId);
    const video = await VideoModel.findById(clip.videoId);

    if (!video) {
      throw new Error('Source video not found');
    }

    const transcript = await TranscriptModel.findOne({ videoId: video._id });
    const rawVideoPath = getStoragePath('uploads', video.storageKey);

    const outFilename = `export_${clip._id}_${Date.now()}.mp4`;
    const outPath = getStoragePath('clips', outFilename);
    const outputUrl = getFileUrl('clips', outFilename);

    clip.status = 'rendering';
    await clip.save();

    let tempSegmentPath: string | null = null;
    try {
      let renderInputPath = rawVideoPath;
      let renderStartTime = clip.startTime;
      let renderEndTime = clip.endTime;
      let renderSegments = transcript?.segments || [];

      if (!fs.existsSync(rawVideoPath) && UrlImportService.isYouTubeUrl(video.url)) {
        const audioPath = getStoragePath('audio', video.storageKey);
        const videoStreamUrl = await UrlImportService.getYouTubeVideoStreamUrl(video.url);
        tempSegmentPath = getStoragePath('uploads', `reexport_${clip._id}_${Date.now()}.mp4`);
        await UrlImportService.downloadYouTubeSegment(
          videoStreamUrl,
          audioPath,
          clip.startTime,
          clip.endTime,
          tempSegmentPath
        );
        const segDuration = Math.max(0.5, clip.endTime - clip.startTime);
        renderInputPath = tempSegmentPath;
        renderStartTime = 0;
        renderEndTime = segDuration;
        renderSegments = renderSegments
          .filter((s) => s.end > clip.startTime && s.start < clip.endTime)
          .map((s) => ({
            id: s.id,
            text: s.text || '',
            speaker: s.speaker,
            start: Math.max(0, s.start - clip.startTime),
            end: Math.min(segDuration, s.end - clip.startTime),
            words: (s.words || []).map((w) => ({
              word: w.word || '',
              start: Math.max(0, w.start - clip.startTime),
              end: Math.min(segDuration, w.end - clip.startTime),
              confidence: w.confidence,
            })),
          }));
      }

      await renderClip({
        videoPath: renderInputPath,
        outputPath: outPath,
        startTime: renderStartTime,
        endTime: renderEndTime,
        aspectRatio: clip.aspectRatio,
        cropPosition: clip.cropPosition,
        captionSettings: clip.captionSettings,
        transcriptSegments: renderSegments,
      });

      // Update thumbnail
      const thumbFilename = `thumb_${clip._id}_${Date.now()}.jpg`;
      const thumbPath = getStoragePath('thumbnails', thumbFilename);
      await generateThumbnail(outPath, thumbPath, 1.0, 540);

      clip.outputUrl = outputUrl;
      clip.thumbnailUrl = getFileUrl('thumbnails', thumbFilename);
      clip.status = 'rendered';
      await clip.save();

      return clip;
    } catch (error: any) {
      clip.status = 'failed';
      await clip.save();
      throw new Error(`Rendering failed: ${error.message}`);
    } finally {
      if (tempSegmentPath && fs.existsSync(tempSegmentPath)) {
        try { fs.unlinkSync(tempSegmentPath); } catch {}
      }
    }
  }

  public static async deleteClip(clipId: string, userId: string): Promise<void> {
    const clip = await this.getClipById(clipId, userId);
    await ClipModel.deleteOne({ _id: clip._id });
  }
}

