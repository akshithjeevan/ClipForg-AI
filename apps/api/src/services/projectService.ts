import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { getStoragePath } from '../config/storage';
import { InstagramService } from './instagramService';
import { ProjectModel, IProjectDocument } from '../models/Project';
import { VideoModel } from '../models/Video';
import { ClipModel } from '../models/Clip';
import { TranscriptModel } from '../models/Transcript';
import { IProject, ProjectSourceType } from '@clipforge/shared-types';

export class ProjectService {
  public static formatProject(doc: IProjectDocument): IProject {
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      title: doc.title,
      description: doc.description,
      sourceType: doc.sourceType,
      sourceVideoId: doc.sourceVideoId ? doc.sourceVideoId.toString() : undefined,
      status: doc.status,
      clipsCount: doc.clipsCount,
      duration: doc.duration,
      thumbnailUrl: doc.thumbnailUrl,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public static async createProject(
    userId: string,
    title: string,
    sourceType: ProjectSourceType = 'upload',
    description: string = ''
  ): Promise<IProject> {
    const project = await ProjectModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      title: title.trim(),
      description: description.trim(),
      sourceType,
      status: 'created',
    });

    return this.formatProject(project);
  }

  public static async getUserProjects(userId: string): Promise<IProject[]> {
    const projects = await ProjectModel.find({ userId: new mongoose.Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .exec();

    return projects.map(p => this.formatProject(p));
  }

  public static async getProjectDetails(userId: string, projectId: string) {
    const project = await ProjectModel.findOne({
      _id: new mongoose.Types.ObjectId(projectId),
      userId: new mongoose.Types.ObjectId(userId),
    });

    if (!project) {
      throw new Error('Project not found');
    }

    const video = await VideoModel.findOne({ projectId: project._id });
    const clips = await ClipModel.find({ projectId: project._id }).sort({ score: -1 });
    const transcript = video ? await TranscriptModel.findOne({ videoId: video._id }) : null;

    return {
      project: this.formatProject(project),
      video,
      clips,
      transcript,
    };
  }

  public static async deleteProject(userId: string, projectId: string): Promise<void> {
    const project = await ProjectModel.findOne({
      _id: new mongoose.Types.ObjectId(projectId),
      userId: new mongoose.Types.ObjectId(userId),
    });

    if (!project) {
      throw new Error('Project not found');
    }

    // Clean up associated videos, clips, transcripts, scheduled Reels, and local media files
    const clips = await ClipModel.find({ projectId: project._id });
    InstagramService.removeScheduledByClipIds(clips.map((c) => c._id.toString()));
    for (const clip of clips) {
      if (clip.outputUrl) {
        const clipFile = getStoragePath('clips', path.basename(clip.outputUrl));
        if (fs.existsSync(clipFile)) {
          try { fs.unlinkSync(clipFile); } catch {}
        }
      }
      if (clip.thumbnailUrl) {
        const thumbFile = getStoragePath('thumbnails', path.basename(clip.thumbnailUrl));
        if (fs.existsSync(thumbFile)) {
          try { fs.unlinkSync(thumbFile); } catch {}
        }
      }
    }

    const video = await VideoModel.findOne({ projectId: project._id });
    if (video) {
      if (video.storageKey) {
        for (const dir of ['uploads', 'audio'] as const) {
          const mediaFile = getStoragePath(dir, video.storageKey);
          if (fs.existsSync(mediaFile)) {
            try { fs.unlinkSync(mediaFile); } catch {}
          }
        }
        const mp3File = getStoragePath('audio', `${path.parse(video.storageKey).name}_16k.mp3`);
        if (fs.existsSync(mp3File)) {
          try { fs.unlinkSync(mp3File); } catch {}
        }
      }
      await TranscriptModel.deleteMany({ videoId: video._id });
      await VideoModel.deleteOne({ _id: video._id });
    }
    await ClipModel.deleteMany({ projectId: project._id });
    await ProjectModel.deleteOne({ _id: project._id });
  }
}

