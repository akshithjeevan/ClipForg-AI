import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { ClipService } from '../services/clipService';
import { InstagramService } from '../services/instagramService';

export class ClipController {
  public static async getByProject(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const clips = await ClipService.getClipsForProject(req.params.projectId);
      res.json({ success: true, data: clips });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  }

  public static async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const clip = await ClipService.getClipById(req.params.id, req.user!._id.toString());
      res.json({ success: true, data: clip });
    } catch (error: any) {
      res.status(404).json({ success: false, error: error.message });
    }
  }

  public static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const clip = await ClipService.updateClipSettings(
        req.params.id,
        req.user!._id.toString(),
        req.body
      );
      res.json({ success: true, data: clip });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  }

  public static async render(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const clip = await ClipService.renderCustomClip(req.params.id, req.user!._id.toString());
      res.json({ success: true, data: clip });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  }

  public static async publishInstagram(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const result = await InstagramService.publishReel(
        req.params.id,
        req.user!._id.toString(),
        req.body?.caption
      );
      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  }

  public static async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      await ClipService.deleteClip(req.params.id, req.user!._id.toString());
      res.json({ success: true, message: 'Clip deleted successfully' });
    } catch (error: any) {
      res.status(404).json({ success: false, error: error.message });
    }
  }
}

