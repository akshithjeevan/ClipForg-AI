import { Router, Response } from 'express';
import mongoose from 'mongoose';
import { AuthenticatedRequest, authenticateToken } from '../middleware/auth';
import { AutopilotService } from '../services/autopilotService';
import { InstagramService } from '../services/instagramService';
import { ProjectModel } from '../models/Project';

const router = Router();
router.use(authenticateToken);

router.get('/quota', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ig = await InstagramService.getStatus();
    const daemon = AutopilotService.getDaemonStatus();
    const recentAutopilot = await ProjectModel.find({
      userId: new mongoose.Types.ObjectId(req.user!._id.toString()),
      description: /^Topic Auto-Pilot:/,
    })
      .sort({ createdAt: -1 })
      .limit(8)
      .select('_id title status clipsCount duration createdAt description');

    res.json({
      success: true,
      data: {
        ...ig,
        daemon,
        recentProjects: recentAutopilot.map((p) => ({
          id: p._id.toString(),
          title: p.title,
          status: p.status,
          clipsCount: p.clipsCount || 0,
          description: p.description,
          createdAt: p.createdAt,
        })),
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/search', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { topic, maxVideos = 3, creativeCommonsOnly = false } = req.body || {};
    if (!topic || !String(topic).trim()) {
      res.status(400).json({ success: false, error: 'Topic is required' });
      return;
    }
    const videos = await AutopilotService.searchTopicVideos(
      String(topic),
      req.user!._id.toString(),
      Number(maxVideos),
      Boolean(creativeCommonsOnly)
    );
    res.json({ success: true, data: videos });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/run', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { topic, targetReels = 10, autoPost = true, creativeCommonsOnly = false } = req.body || {};
    if (!topic || !String(topic).trim()) {
      res.status(400).json({ success: false, error: 'Topic is required' });
      return;
    }
    const result = await AutopilotService.launchAutopilot({
      userId: req.user!._id.toString(),
      topic: String(topic),
      targetReels: Number(targetReels),
      autoPost: Boolean(autoPost),
      creativeCommonsOnly: Boolean(creativeCommonsOnly),
    });
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

router.post('/stop', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const daemon = AutopilotService.stopAutopilot();
    res.json({ success: true, data: { daemon } });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export const autopilotRoutes = router;

