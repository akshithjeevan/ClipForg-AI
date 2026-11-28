import { Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { AuthenticatedRequest } from '../middleware/auth';
import { VideoService } from '../services/videoService';
import { UrlImportService } from '../services/urlImportService';
import { STORAGE_DIRS, getFileUrl, getStoragePath } from '../config/storage';
import { VideoModel } from '../models/Video';
import { ProjectModel } from '../models/Project';
import { extractVideoMetadata, generateThumbnail } from '@clipforge/video-engine';
import { pipelineService } from '../services/pipelineService';

// Multer disk storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, STORAGE_DIRS.uploads);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `video_${Date.now()}_${uuidv4().slice(0, 8)}${ext}`;
    cb(null, uniqueName);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 1024 * 1024 * 1024 }, // 1GB
  fileFilter: (req, file, cb) => {
    const allowedExts = ['.mp4', '.mov', '.webm', '.mkv', '.avi'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported video format. Allowed formats: ${allowedExts.join(', ')}`));
    }
  },
});

export class VideoController {
  public static async uploadVideo(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, error: 'No video file provided' });
        return;
      }

      const { projectId } = req.params;
      const video = await VideoService.handleUploadedVideo(
        req.user!._id.toString(),
        projectId,
        req.file
      );

      res.status(201).json({ success: true, data: video });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  }

  public static async importUrl(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { url } = req.body;
      let { projectId } = req.params;
      const userId = req.user!._id.toString();

      if (!url) {
        res.status(400).json({ success: false, error: 'Video URL is required' });
        return;
      }

      // Check SSRF protection
      const validation = await UrlImportService.validateUrl(url);
      if (!validation.valid) {
        res.status(400).json({ success: false, error: validation.reason });
        return;
      }

      // Quickly inspect video details (title, duration, thumbnail) in < 2s
      const videoInfo = await UrlImportService.getVideoInfo(url);

      // Locate or create project
      let project = null;
      if (projectId && projectId !== 'temp' && projectId !== 'new') {
        project = await ProjectModel.findOne({
          _id: new mongoose.Types.ObjectId(projectId),
          userId: new mongoose.Types.ObjectId(userId),
        });
      }

      if (!project) {
        project = await ProjectModel.create({
          userId: new mongoose.Types.ObjectId(userId),
          title: videoInfo.title || 'Imported Video Project',
          duration: videoInfo.duration || 0,
          thumbnailUrl: videoInfo.thumbnailUrl || '',
          sourceType: 'url',
          sourceUrl: url,
          status: 'processing',
        });
      } else {
        project.title = videoInfo.title || project.title;
        project.duration = videoInfo.duration || project.duration;
        if (videoInfo.thumbnailUrl) project.thumbnailUrl = videoInfo.thumbnailUrl;
        project.status = 'processing';
        await project.save();
      }

      // Kick off background URL processing pipeline (non-blocking)
      pipelineService.startUrlPipeline(url, project._id.toString(), userId);

      res.status(200).json({
        success: true,
        message: 'Video import initiated. AI processing starting!',
        data: {
          project,
        },
      });
    } catch (error: any) {
      console.error('[VideoController.importUrl] Error:', error);
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to import video from URL',
      });
    }
  }

  public static async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const video = await VideoModel.findById(req.params.id);
      if (!video) {
        res.status(404).json({ success: false, error: 'Video not found' });
        return;
      }
      res.json({ success: true, data: video });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  }
}
