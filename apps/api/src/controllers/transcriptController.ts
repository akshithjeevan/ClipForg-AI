import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { TranscriptModel } from '../models/Transcript';

export class TranscriptController {
  public static async getByVideo(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const transcript = await TranscriptModel.findOne({ videoId: req.params.videoId });
      if (!transcript) {
        res.status(404).json({ success: false, error: 'Transcript not found for this video' });
        return;
      }
      res.json({ success: true, data: transcript });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  }

  public static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { segments, fullText } = req.body;
      const transcript = await TranscriptModel.findById(req.params.id);
      if (!transcript) {
        res.status(404).json({ success: false, error: 'Transcript not found' });
        return;
      }

      if (segments) transcript.segments = segments;
      if (fullText) transcript.fullText = fullText;

      await transcript.save();
      res.json({ success: true, data: transcript });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  }
}

