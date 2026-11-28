import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';
import { VideoModel, IVideoDocument } from '../models/Video';
import { ProjectModel } from '../models/Project';
import { extractVideoMetadata, generateThumbnail } from '@clipforge/video-engine';
import { getStoragePath, getFileUrl, STORAGE_DIRS } from '../config/storage';
import { pipelineService } from './pipelineService';

export class VideoService {
  public static async handleUploadedVideo(
    userId: string,
    projectId: string,
    file: Express.Multer.File
  ): Promise<IVideoDocument> {
    const project = await ProjectModel.findOne({
      _id: new mongoose.Types.ObjectId(projectId),
      userId: new mongoose.Types.ObjectId(userId),
    });

    if (!project) {
      throw new Error('Project not found');
    }

    const filename = path.basename(file.path);
    const videoUrl = getFileUrl('uploads', filename);

    // Extract technical metadata with FFprobe
    const metadata = await extractVideoMetadata(file.path);

    // Generate thumbnail at 1s (or middle of video)
    const thumbFilename = `thumb_${path.parse(filename).name}.jpg`;
    const thumbPath = getStoragePath('thumbnails', thumbFilename);
    const thumbTimestamp = Math.min(2.0, Math.max(0.5, metadata.duration / 4));
    
    let thumbnailUrl = '';
    try {
      await generateThumbnail(file.path, thumbPath, thumbTimestamp, 640);
      thumbnailUrl = getFileUrl('thumbnails', thumbFilename);
    } catch (err: any) {
      console.warn(`[VideoService] Thumbnail generation warning: ${err.message}`);
    }

    const video = await VideoModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      projectId: project._id,
      originalFileName: file.originalname,
      storageKey: filename,
      url: videoUrl,
      mimeType: file.mimetype || 'video/mp4',
      fileSize: file.size,
      duration: metadata.duration,
      width: metadata.width,
      height: metadata.height,
      frameRate: metadata.frameRate,
      videoCodec: metadata.videoCodec,
      audioCodec: metadata.audioCodec,
      thumbnailUrl,
      processingStatus: 'uploaded',
    });

    // Link video to project
    project.sourceVideoId = video._id as mongoose.Types.ObjectId;
    project.duration = metadata.duration;
    project.thumbnailUrl = thumbnailUrl;
    project.status = 'processing';
    await project.save();

    // Trigger full async AI processing pipeline
    pipelineService.startPipeline(video._id.toString(), project._id.toString(), userId);

    return video;
  }
}

